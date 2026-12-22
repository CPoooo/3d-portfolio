"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei"
import * as THREE from "three"

import { clampZoom, damp, frameAim } from "@/lib/walk"
import { BIOMES, type Place } from "@/lib/world"
import { Character } from "./character"
import { LABEL_HEIGHT, Places, Signpost } from "./landmarks"
import { labelEls } from "./labels"
import { heightAt as groundAt } from "./terrain"
import { Clouds, FarIslands, Island, padsFor, Scatter, Sea, Sky } from "./scenery"
import { world, worldStore } from "./store"
import { PALETTE } from "./terrain"
import { LIGHT } from "./palette"

export default function WorldScene({ places }: { places: Place[] }) {
  const touch = useMemo(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches, [])
  const maxDpr = touch ? 1.75 : 2
  const [dpr, setDpr] = useState(Math.min(maxDpr, typeof window !== "undefined" ? window.devicePixelRatio : 1))

  return (
    <Canvas
      // three r186 dropped soft PCF and fell back to PCF with a warning on every load; ask for PCF directly.
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={dpr}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.5, far: 900, position: [0, 30, 30] }}
      onCreated={({ gl }) => {
        // Neutral tone mapping keeps the toy colours saturated instead of washing them toward grey.
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = LIGHT.exposure
      }}
      style={{ touchAction: "none" }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
        flipflops={3}
      />
      <PauseWhenHidden />
      <Warmup />
      <World places={places} touch={touch} />
    </Canvas>
  )
}

function World({ places, touch }: { places: Place[]; touch: boolean }) {
  const pads = useMemo(() => padsFor(places), [places])
  const arms = useMemo(
    () => [
      { color: PALETTE.grass, angle: BIOMES.meadow.center },
      { color: PALETTE.mesa, angle: BIOMES.mesa.center },
      { color: PALETTE.seaShallow, angle: BIOMES.coast.center },
    ],
    []
  )
  return (
    <>
      <fog attach="fog" args={[PALETTE.skyHorizon, 70, 240]} />
      <hemisphereLight args={[LIGHT.skyColor, LIGHT.groundColor, LIGHT.hemiIntensity]} />
      <Sun touch={touch} />
      {/* Cool rim from behind the island: lifts edges off the background, like studio lighting. */}
      <directionalLight color={LIGHT.rimColor} intensity={LIGHT.rimIntensity} position={[-18, 14, -26]} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 6, -10]} scale={[14, 6, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={0.9} position={[-10, 3, 4]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} color="#bfe4ff" />
        <Lightformer form="rect" intensity={0.7} position={[10, 3, 4]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} color="#ffe2b8" />
        <Lightformer form="ring" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={6} color="#ffffff" />
      </Environment>

      <Sky />
      <Clouds />
      <FarIslands />
      <Sea pads={pads} />
      <Island pads={pads} />
      <Scatter places={places} pads={pads} />
      <Signpost arms={arms} />
      <Places places={places} pads={pads} />
      <Character places={places} pads={pads} reduced={false} />
      <CameraRig places={places} />
      <ZoomInput />
      <LabelProjector places={places} pads={pads} />
    </>
  )
}

/** Warm key light that follows the character so its shadow map stays sharp where it matters. */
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
    l.position.set(x + LIGHT.sunOffset[0], LIGHT.sunOffset[1], z + LIGHT.sunOffset[2])
    target.position.set(x, 0, z)
    l.target = target
  })
  const size = touch ? 1024 : 2048
  return (
    <directionalLight
      ref={light}
      color={LIGHT.sunColor}
      intensity={LIGHT.sunIntensity}
      castShadow
      shadow-mapSize={[size, size]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
      shadow-camera-left={-22}
      shadow-camera-right={22}
      shadow-camera-top={22}
      shadow-camera-bottom={-22}
      shadow-camera-near={1}
      shadow-camera-far={80}
    />
  )
}

/**
 * Game camera: low behind the explorer so the horizon and sky stay in shot,
 * like a third-person game rather than a map. Portrait screens sit a little
 * higher and further back so more of the island fits. The framing eases toward
 * the place you're walking to (frameAim), leans in when a card opens, and
 * follows pinch or wheel zoom.
 */
function CameraRig({ places }: { places: Place[] }) {
  const look = useRef(new THREE.Vector3(0, 0, 0))
  const desired = useMemo(() => new THREE.Vector3(), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  const t0 = useRef<number | null>(null)
  const zoom = useRef(1)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const cam = state.camera as THREE.PerspectiveCamera
    const portrait = state.size.width / state.size.height < 0.9
    const fov = portrait ? 52 : 42
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    if (t0.current === null) t0.current = state.clock.elapsedTime
    // Open with a wide establishing shot that settles in as the explorer lands.
    const intro = Math.min(1, (state.clock.elapsedTime - t0.current) / 2.6)
    const ease = 1 - Math.pow(1 - intro, 3)
    const { open, near } = worldStore.get()
    zoom.current += (clampZoom(world.zoom) - zoom.current) * damp(8, dt)
    const lean = (open || world.pendingOpen ? 0.8 : 1) * zoom.current
    const back = (portrait ? 15 : 13.5) * lean * (1 + (1 - ease) * 1.1)
    const up = (portrait ? 11.5 : 8) * lean * (1 + (1 - ease) * 1.6)
    const [x, z] = world.pos
    desired.set(x, up, z + back)
    // Frame the place you're heading to (or standing at), so it slides into view.
    const focusId = world.goal ?? open ?? near
    const focus = focusId ? places.find((p) => p.id === focusId)?.position ?? null : null
    const [ax, az] = frameAim(world.pos, focus, portrait ? 6 : 5.5)
    aim.set(ax, 1.5, az)
    const k = damp(intro < 1 ? 6 : 3, dt)
    cam.position.lerp(desired, k)
    look.current.lerp(aim, damp(intro < 1 ? 6 : 2.6, dt))
    cam.lookAt(look.current)
  })
  return null
}

/** Pinch on phones and the wheel on desktop change world.zoom (clamped in the camera). */
function ZoomInput() {
  const el = useThree((s) => s.gl.domElement)
  useEffect(() => {
    const pts = new Map<number, { x: number; y: number }>()
    let start = 0
    let startZoom = 1
    const spread = () => {
      const [a, b] = [...pts.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const down = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size === 2) {
        start = spread()
        startZoom = world.zoom
      }
    }
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size === 2 && start > 0) {
        world.zoom = clampZoom(startZoom * (start / Math.max(1, spread())))
        world.pinchAt = performance.now()
      }
    }
    const up = (e: PointerEvent) => {
      if (pts.size === 2) world.pinchAt = performance.now()
      pts.delete(e.pointerId)
      if (pts.size < 2) start = 0
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      world.zoom = clampZoom(world.zoom * Math.exp(e.deltaY * 0.0012))
    }
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
    el.addEventListener("wheel", wheel, { passive: false })
    return () => {
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      el.removeEventListener("wheel", wheel)
    }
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

/** Stop rendering while the tab is hidden or the big map covers the world, so neither costs a frame. */
function PauseWhenHidden() {
  const setFrameloop = useThree((s) => s.setFrameloop)
  useEffect(() => {
    const on = () => setFrameloop(document.hidden || worldStore.get().mapOpen ? "never" : "always")
    document.addEventListener("visibilitychange", on)
    const unsubscribe = worldStore.subscribe(on)
    return () => {
      document.removeEventListener("visibilitychange", on)
      unsubscribe()
    }
  }, [setFrameloop])
  return null
}

/** Moves the DOM labels to sit above their landmarks. Hidden when behind the camera or far off screen. */
function LabelProjector({ places, pads }: { places: Place[]; pads: ReturnType<typeof padsFor> }) {
  const anchors = useMemo(
    () => places.map((p) => ({ id: p.id, v: new THREE.Vector3(p.position[0], groundAt(p.position[0], p.position[1], pads) + LABEL_HEIGHT[p.landmark], p.position[1]) })),
    [places, pads]
  )
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => {
    for (const a of anchors) {
      const el = labelEls.get(a.id)
      if (!el) continue
      v.copy(a.v).project(camera)
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      // Keep labels clear of the top bar and the places rail, so they never sit under them.
      const top = size.width < 640 ? 132 : 104
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && y - 34 > top && y < size.height - 96
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
      el.style.opacity = visible ? "1" : "0"
      el.style.pointerEvents = visible ? "auto" : "none"
    }
  })
  return null
}
