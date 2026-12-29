"use client"

import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei"
import * as THREE from "three"

import { cameraPose, clampTilt, frameShift, openingPose, openingShot, overGround, PITCH_MIN, restingPitch, shotFor, SHOTS } from "@/lib/camera"
import { declutter, type LabelBox } from "@/lib/declutter"
import { angleDelta, clampZoom, damp, dist, type Vec2 } from "@/lib/walk"
import type { Place } from "@/lib/world"
import { CLOCK, LABEL_HEIGHT, landmarkBlockers } from "./blockers"
import { Character } from "./character"
import { Island } from "./island"
import { labelEls } from "./labels"
import { LensBoundary } from "./lens/lens-boundary"
import { landAt as groundAt, NEEDLE, onNeedle } from "./land"
import { SEA_LEVEL, type Pad } from "./terrain"
import { padsFor } from "./scatter"
import { closeLens, now, tapAllowed, world, worldStore } from "./store"
import { LIGHT } from "./palette"
import { skyLights } from "./sky/live"

/** Lets a test step the world by hand (spec 25). Nobody downloads it without ?probe=1. */
const WorldProbe = lazy(() => import("./probe"))
/** The windmill made of code (spec 40). Nobody downloads it before they press its button. */
const CodeLens = lazy(() => import("./lens/code-lens"))

export default function WorldScene({ places }: { places: Place[] }) {
  const [probing] = useState(() => new URLSearchParams(window.location.search).get("probe") === "1")
  const touch = useMemo(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches, [])
  const maxDpr = touch ? 1.75 : 2
  const [dpr, setDpr] = useState(Math.min(maxDpr, typeof window !== "undefined" ? window.devicePixelRatio : 1))

  return (
    <Canvas
      // three r186 dropped soft PCF and fell back to PCF with a warning on every load; ask for PCF directly.
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={dpr}
      frameloop={probing ? "never" : "always"}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.5, far: 900, position: [0, 30, 30] }}
      onCreated={({ gl }) => {
        // Neutral tone mapping keeps the toy colours saturated instead of washing them toward grey.
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = LIGHT.exposure
      }}
      // A tap on the sky lands on nothing. Taps on anything else go through walkTo or walkToPoint, which close the lens too.
      onPointerMissed={() => void (tapAllowed() && closeLens())}
      style={{ touchAction: "none" }}
    >
      {probing ? (
        // Its own boundary: suspending the canvas's would take the whole world down while this loads.
        <Suspense fallback={null}>
          <WorldProbe places={places} />
        </Suspense>
      ) : (
        <>
          {/* Both of these answer to real time, which a stepped world doesn't have. */}
          <PerformanceMonitor
            onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
            onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
            flipflops={3}
          />
          <PauseWhenHidden />
        </>
      )}
      <Warmup />
      <World places={places} touch={touch} />
      <LensWhenAsked />
    </Canvas>
  )
}

/** Last in the tree, so its frame runs after the camera rig's. It stays once asked for: closing it takes a moment. */
function LensWhenAsked() {
  const on = useSyncExternalStore(worldStore.subscribe, lensOn, lensOn)
  const [asked, setAsked] = useState(false)
  if (on && !asked) setAsked(true)
  return (
    asked && (
      // A download that fails costs the lens, not the island.
      <LensBoundary>
        <Suspense fallback={null}>
          <CodeLens />
        </Suspense>
      </LensBoundary>
    )
  )
}
const lensOn = () => worldStore.get().lens

function World({ places, touch }: { places: Place[]; touch: boolean }) {
  const pads = useMemo(() => padsFor(places), [places])
  return (
    <>
      <Sun touch={touch} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 6, -10]} scale={[14, 6, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={0.9} position={[-10, 3, 4]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} color="#bfe4ff" />
        <Lightformer form="rect" intensity={0.7} position={[10, 3, 4]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} color="#ffe2b8" />
        <Lightformer form="ring" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={6} color="#ffffff" />
      </Environment>

      <Island places={places} pads={pads} />
      <Character places={places} pads={pads} reduced={false} />
      <CameraRig places={places} pads={pads} />
      <WheelZoom />
      <LabelProjector places={places} pads={pads} />
    </>
  )
}

/** The key light, sun or moon (sky/live.ts). It follows the character so its shadow map stays sharp where it matters. */
function Sun({ touch }: { touch: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  const { scene } = useThree()
  useEffect(() => {
    scene.add(target)
    return () => void scene.remove(target)
  }, [scene, target])
  useFrame(() => {
    const l = light.current
    if (!l) return
    const [x, z] = world.pos
    const { color, intensity, offset } = skyLights.key
    l.color.copy(color)
    l.intensity = intensity
    // Up with the explorer, once they are higher than a hop over the plaza.
    const y = Math.max(0, world.base - LEVEL)
    l.position.set(x + offset.x, y + offset.y, z + offset.z)
    target.position.set(x, y, z)
    l.target = target
  })
  const size = touch ? 1024 : 2048
  return (
    <directionalLight
      ref={light}
      castShadow
      shadow-mapSize={[size, size]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
      shadow-camera-left={-22}
      shadow-camera-right={22}
      shadow-camera-top={22}
      shadow-camera-bottom={-22}
      // Behind the light too: the Needle is taller than the light stands.
      shadow-camera-near={-40}
      shadow-camera-far={80}
    />
  )
}

/** Longest step the opening shot takes in one frame, so the stall while shaders compile can't skip it. */
const OPENING_MAX_STEP = 1 / 4
/** How much closer the camera leans while a card is open or about to open. */
const CARD_LEAN = 0.8
/** And beside the clock in the square, so a thumb can take hold of its face. */
const CLOCK_LEAN = 0.55
/** Whether the explorer is on the way to the clock in the square, or has stopped in front of it. */
const visitingClock = () =>
  world.target ? world.target === CLOCK.stand : !world.goal && world.speed < 0.5 && dist(world.pos, CLOCK.stand) < 0.5
/** Easing rates (per second) for the deliberate moves. The follow itself has none: see camera.ts. */
const EASE = { zoom: 14, lean: 6, frame: 4, base: 9, rise: 7, round: 1.8 } as const
/** A jump this high leaves the camera where it is. Higher than that, it comes along. */
const HOP = 1.7
/** On the Needle the view comes round to look at the wall from outside, unless a hand turned it this many ms ago. */
const HANDS_OFF_MS = 2500
/** Tall things further from the explorer than this are never in the lens's way. */
const LENS_REACH = 30
/** Up to this height above the plaza, tall things are as tall as they look from there. */
const LEVEL = 1.2
/** Longest step the easing takes in one frame, so a slow frame can't jump. */
const MAX_STEP = 1 / 20

/**
 * Spec 07: puts the camera where cameraPose says, every frame, from where the
 * explorer is right now. It runs after Character in the tree, so it always
 * sees this frame's position. Only zoom, lean, place framing and the height of the ground ease.
 */
function CameraRig({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const landmarks = useMemo(() => landmarkBlockers(places), [places])
  const eased = useRef({ zoom: 1, lean: 1, frame: [0, 0] as Vec2, opening: 0, rise: 0 })

  useFrame((state, delta) => {
    const dt = Math.min(delta, MAX_STEP)
    const e = eased.current
    const cam = state.camera as THREE.PerspectiveCamera
    const shot = shotFor(state.size.width, state.size.height)
    const { view } = world
    // Turning the phone changes the resting pitch, and with it how far the view can tilt.
    view.tilt = clampTilt(view.tilt, shot)

    // Its own time, not the scene clock's: that one goes back to 0 whenever rendering pauses.
    // It waits for the arrival screen to clear, so nobody misses the first sight of the island.
    if (worldStore.get().stage === "ready") e.opening += Math.min(delta, OPENING_MAX_STEP)

    const { open } = worldStore.get()
    const card = open ?? world.pendingOpen?.id ?? null
    const atClock = visitingClock()
    const focus = places.find((p) => p.id === (world.goal ?? card))?.position ?? (atClock ? CLOCK.position : null)
    const shift = frameShift(world.pos, focus, view.yaw, shot)
    e.zoom += (clampZoom(world.zoom) - e.zoom) * damp(EASE.zoom, dt)
    e.lean += ((card ? CARD_LEAN : atClock ? CLOCK_LEAN : 1) - e.lean) * damp(EASE.lean, dt)
    const k = damp(EASE.frame, dt)
    e.frame = [e.frame[0] + (shift[0] - e.frame[0]) * k, e.frame[1] + (shift[1] - e.frame[1]) * k]

    // Up and down with the ground, but not with a jump, and never under the sea.
    const up = worldStore.get().landed ? Math.max(0, world.height - HOP) : 0
    world.base += (Math.max(world.feet, SEA_LEVEL) + up - world.base) * damp(EASE.base, dt)

    // Climbing the Needle, "up" stays on the screen and the tower never comes between.
    const climb = world.height < HOP ? onNeedle(...world.pos) : null
    if (climb && climb < 1 && now() - world.dragAt > HANDS_OFF_MS) {
      const outward = Math.atan2(world.pos[0] - NEEDLE.at[0], world.pos[1] - NEEDLE.at[1])
      view.yaw += angleDelta(view.yaw, outward) * damp(EASE.round, dt)
    }
    // Over whatever hill or cliff is behind the explorer.
    const wanted = Math.max(PITCH_MIN, restingPitch(shot) + view.tilt)
    const over = overGround(world.pos, view.yaw, wanted, SHOTS[shot].distance * e.zoom * e.lean, world.base, (x, z) => groundAt(x, z, pads))
    e.rise += (over - wanted - e.rise) * damp(EASE.rise, dt)
    const above = Math.max(0, world.base - LEVEL)
    const blockers = landmarks
      .concat(world.tall)
      .filter((b) => Math.abs(b.position[0] - world.pos[0]) < LENS_REACH && Math.abs(b.position[1] - world.pos[1]) < LENS_REACH)
      .map((b) => (above ? { ...b, height: Math.max(0, b.height - above) } : b))

    const intro = openingShot(e.opening)
    const pose = openingPose(cameraPose({
      pos: world.pos,
      yaw: view.yaw,
      tilt: view.tilt,
      zoom: e.zoom,
      lean: e.lean,
      intro,
      shot,
      frame: e.frame,
      blockers,
      base: world.base,
      rise: e.rise < 1e-4 ? 0 : e.rise,
    }), intro)
    if (cam.fov !== pose.fov) {
      cam.fov = pose.fov
      cam.updateProjectionMatrix()
    }
    cam.position.set(...pose.position)
    cam.lookAt(...pose.aim)
    cam.updateMatrixWorld()
  })
  return null
}

/** Zoom per wheel pixel. */
const WHEEL_ZOOM = 0.0012

/** The wheel zooms on desktop; touch zoom is a pinch (touch-controls.tsx). */
function WheelZoom() {
  const el = useThree((s) => s.gl.domElement)
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      world.zoom = clampZoom(world.zoom * Math.exp(e.deltaY * WHEEL_ZOOM))
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [el])
  return null
}

/**
 * Spec 11: tell the arrival screen how far we are. The engine has arrived once
 * this mounts; then compile every shader up front (behind the arrival screen,
 * not on the explorer's first steps) and call it ready after a real frame.
 */
function Warmup() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    worldStore.setStage("engine")
    let frame = 0
    // Let the browser paint the progress bar before the compile blocks the thread.
    const start = requestAnimationFrame(() => {
      gl.compile(scene, camera)
      frame = requestAnimationFrame(() => worldStore.setStage("ready"))
    })
    return () => {
      cancelAnimationFrame(start)
      cancelAnimationFrame(frame)
    }
  }, [gl, scene, camera])
  return null
}

/** Stop rendering while the tab is hidden or something covers the world, so neither costs a frame. */
function PauseWhenHidden() {
  const setFrameloop = useThree((s) => s.setFrameloop)
  useEffect(() => {
    let paused = false // how the canvas starts
    const on = () => {
      const next = document.hidden || worldStore.get().covered
      // Only on a real change: every call also sets the scene clock back to 0, which jolts whatever reads it.
      if (next === paused) return
      paused = next
      setFrameloop(next ? "never" : "always")
    }
    on()
    document.addEventListener("visibilitychange", on)
    const unsubscribe = worldStore.subscribe(on)
    return () => {
      document.removeEventListener("visibilitychange", on)
      unsubscribe()
    }
  }, [setFrameloop])
  return null
}

/** Out on the big land, the names stay with the places. */
const NAMES_REACH = 55
/** Screen edges the names keep clear of: the top bar (taller on phones, with the map) and the places rail. */
const LABEL_EDGE = { topPhone: 132, top: 104, bottom: 96, phoneBelow: 640 } as const

/**
 * Moves the DOM labels to sit above their landmarks. Hidden when behind the
 * camera, under the bars, or overlapping the name of a place nearer the
 * explorer (which happens zoomed far out).
 */
function LabelProjector({ places, pads }: { places: Place[]; pads: ReturnType<typeof padsFor> }) {
  const anchors = useMemo(
    () =>
      places.map((p) => ({
        id: p.id,
        at: p.position,
        v: new THREE.Vector3(p.position[0], groundAt(p.position[0], p.position[1], pads) + LABEL_HEIGHT[p.landmark], p.position[1]),
      })),
    [places, pads]
  )
  const v = useMemo(() => new THREE.Vector3(), [])
  const shown = useRef(new Set<string>())
  useFrame(({ camera, size }) => {
    const top = size.width < LABEL_EDGE.phoneBelow ? LABEL_EDGE.topPhone : LABEL_EDGE.top
    const boxes: (LabelBox & { away: number })[] = []
    for (const a of anchors) {
      const el = labelEls.get(a.id)
      if (!el) continue
      v.copy(a.v).project(camera)
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      const height = el.offsetHeight
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
      const away = dist(world.pos, a.at)
      if (away < NAMES_REACH && v.z < 1 && Math.abs(v.x) < 1.1 && y - height > top && y < size.height - LABEL_EDGE.bottom)
        boxes.push({ id: a.id, x, y, width: el.offsetWidth, height, shown: shown.current.has(a.id), away })
    }
    shown.current = declutter(boxes.sort((a, b) => a.away - b.away))
    for (const a of anchors) {
      const el = labelEls.get(a.id)
      if (!el) continue
      const visible = shown.current.has(a.id)
      el.style.opacity = visible ? "1" : "0"
      el.style.pointerEvents = visible ? "auto" : "none"
    }
  })
  return null
}
