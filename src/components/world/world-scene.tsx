"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei"
import * as THREE from "three"

import { damp } from "@/lib/walk"
import { BIOMES, type Place } from "@/lib/world"
import { Character } from "./character"
import { LABEL_HEIGHT, Places, Signpost } from "./landmarks"
import { labelEls } from "./labels"
import { heightAt as groundAt } from "./terrain"
import { Clouds, FarIslands, Island, padsFor, Scatter, Sea, Sky } from "./scenery"
import { world, worldStore } from "./store"
import { PALETTE } from "./terrain"

export default function WorldScene({ places }: { places: Place[] }) {
  const touch = useMemo(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches, [])
  const maxDpr = touch ? 1.75 : 2
  const [dpr, setDpr] = useState(Math.min(maxDpr, typeof window !== "undefined" ? window.devicePixelRatio : 1))

  return (
    <Canvas
      shadows="soft"
      dpr={dpr}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.5, far: 900, position: [0, 30, 30] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
      }}
      style={{ touchAction: "none" }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
        flipflops={3}
      />
      <PauseWhenHidden />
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
      <hemisphereLight args={["#cfeaff", "#8fcf5e", 1.1]} />
      <Sun touch={touch} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.6} position={[0, 6, -10]} scale={[14, 6, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={0.9} position={[-10, 3, 4]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} color="#bfe4ff" />
        <Lightformer form="rect" intensity={0.7} position={[10, 3, 4]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} color="#ffe2b8" />
        <Lightformer form="ring" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={6} color="#ffffff" />
      </Environment>

      <Sky />
      <Clouds />
      <FarIslands />
      <Sea />
      <Island pads={pads} />
      <Scatter places={places} pads={pads} />
      <Signpost arms={arms} />
      <Places places={places} pads={pads} />
      <Character places={places} pads={pads} reduced={false} />
      <CameraRig />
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
    l.position.set(x + 14, 22, z + 9)
    target.position.set(x, 0, z)
    l.target = target
  })
  const size = touch ? 1024 : 2048
  return (
    <directionalLight
      ref={light}
      color="#fff0d8"
      intensity={2.4}
      castShadow
      shadow-mapSize={[size, size]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
      shadow-camera-left={-22}
      shadow-camera-right={22}
      shadow-camera-top={22}
      shadow-camera-bottom={-22}
      shadow-camera-near={1}
      shadow-camera-far={70}
    />
  )
}

/** Three-quarter follow camera. Portrait screens pull back so more of the island fits. */
function CameraRig() {
  const look = useRef(new THREE.Vector3(0, 0, 0))
  const desired = useMemo(() => new THREE.Vector3(), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  const t0 = useRef<number | null>(null)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const cam = state.camera as THREE.PerspectiveCamera
    const portrait = state.size.width / state.size.height < 0.9
    const fov = portrait ? 50 : 40
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    if (t0.current === null) t0.current = state.clock.elapsedTime
    // Open with a wide establishing shot that settles in as the explorer lands.
    const intro = Math.min(1, (state.clock.elapsedTime - t0.current) / 2.2)
    const ease = 1 - Math.pow(1 - intro, 3)
    const open = worldStore.get().open ? 0.82 : 1
    const back = (portrait ? 15.5 : 12.5) * open * (1 + (1 - ease) * 0.9)
    const up = (portrait ? 19 : 13) * open * (1 + (1 - ease) * 1.1)
    const [x, z] = world.pos
    desired.set(x, up, z + back)
    // Look past the explorer so most of the screen shows where you can go.
    aim.set(x, 0.6, z - (portrait ? 6 : 4.2))
    const k = damp(intro < 1 ? 6 : 3.2, dt)
    cam.position.lerp(desired, k)
    look.current.lerp(aim, k)
    cam.lookAt(look.current)
  })
  return null
}

/** Stop rendering while the tab is hidden, so a background tab costs nothing. */
function PauseWhenHidden() {
  const setFrameloop = useThree((s) => s.setFrameloop)
  useEffect(() => {
    const on = () => setFrameloop(document.hidden ? "never" : "always")
    document.addEventListener("visibilitychange", on)
    return () => document.removeEventListener("visibilitychange", on)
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
      const visible = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15
      const x = (v.x * 0.5 + 0.5) * size.width
      const y = (-v.y * 0.5 + 0.5) * size.height
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
      el.style.opacity = visible ? "1" : "0"
      el.style.pointerEvents = visible ? "auto" : "none"
    }
  })
  return null
}
