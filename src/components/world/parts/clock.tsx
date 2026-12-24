"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { holdDial, type DialAt } from "@/components/play/use-dial"
import { POINTER, RIM, SEA, TURNING_SKY, type Sheet } from "@/lib/clock-face"
import { timeOfDay } from "@/lib/time-of-day"
import { CLOCK } from "../blockers"
import { now, walkToPoint, world } from "../store"
import { heightAt, type Pad } from "../terrain"
import { fuse, paintedGlow, paintedPlastic, type Piece } from "./toy-kit"

/** The face's radius, and where its middle stands above the ground. It leans back to look at the camera. */
const FACE = { radius: 0.78, height: 2.35, lean: -0.42 }
/** How thick a sheet of its paper is, in face radii. */
const PAPER = 0.012

/** Stack flat sheets into one mesh, each a hair in front of the last. */
function stack(sheets: readonly Sheet[], from = 0): Piece[] {
  return sheets.map(({ points, color }, i) => ({
    shape: new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))),
    color,
    at: [0, 0, from + i * PAPER],
  }))
}

function shapes() {
  const rimDepth = 0.16
  const [edge, cog, ...rest] = RIM
  const wheel = new THREE.ExtrudeGeometry(new THREE.Shape(cog.points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: rimDepth, bevelEnabled: false })
  const sky = rimDepth + RIM.length * PAPER
  const sea = sky + TURNING_SKY.length * PAPER
  return {
    stand: fuse([
      { shape: new THREE.CylinderGeometry(0.42, 0.58, 0.22, 28), color: "#c98f2c", at: [0, 0.11, 0] },
      { shape: new THREE.CylinderGeometry(0.11, 0.15, 1.5, 16), color: "#8a5a3b", at: [0, 0.9, 0] },
      { shape: new THREE.CylinderGeometry(0.3, 0.16, 0.2, 20), color: "#c98f2c", at: [0, 1.62, 0] },
    ]),
    // The toothed wheel is solid toy plastic; the paper on it is lit like a lamp, so the clock can be read at night.
    wheel: fuse([{ shape: wheel, color: cog.color }]),
    turning: fuse([...stack([{ points: edge.points, color: edge.color }], -0.004), ...stack(rest, rimDepth + 0.004), ...stack(TURNING_SKY, sky)]),
    still: fuse([...stack(SEA, sea), ...stack(POINTER, sea)]),
  }
}

/** Go and stand by the clock in the square. */
function visitClock() {
  walkToPoint(CLOCK.stand)
  world.atClock = world.target === CLOCK.stand
}

const [middle, edge] = [new THREE.Vector3(), new THREE.Vector3()]

/** Where the face is on the page right now, in pixels. */
export function screenDial(face: THREE.Object3D, camera: THREE.Camera, canvas: Element): DialAt {
  const { left, top, width, height } = canvas.getBoundingClientRect()
  const [a, b] = ([[middle, 0], [edge, 1]] as const).map(([v, x]) => {
    v.set(x, 0, 0).applyMatrix4(face.matrixWorld).project(camera)
    return { x: left + (v.x * 0.5 + 0.5) * width, y: top + (0.5 - v.y * 0.5) * height }
  })
  return { ...a, radius: Math.hypot(b.x - a.x, b.y - a.y) }
}

/**
 * The clock in the square: the corner clock (components/play/day-clock.tsx) as a
 * real thing on the island. Turn its face with a finger and the day turns; tap it
 * and the explorer walks up, which brings it close enough for a thumb.
 */
export function Clock({ pads }: { pads: Pad[] }) {
  const [x, z] = CLOCK.position
  const g = useMemo(() => shapes(), [])
  const m = useMemo(() => ({ painted: paintedPlastic(), glow: paintedGlow() }), [])
  const face = useRef<THREE.Group>(null)
  const wheel = useRef<THREE.Group>(null)
  useEffect(() => () => void (document.body.style.cursor = ""), [])

  useFrame(() => {
    if (wheel.current) wheel.current.rotation.z = -timeOfDay.get() * 2 * Math.PI
  })

  const hold = (e: ThreeEvent<PointerEvent>) => {
    if (!face.current || e.button) return
    e.stopPropagation()
    const canvas = e.nativeEvent.target as HTMLElement
    const where = () => screenDial(face.current!, e.camera, canvas)
    world.dialFinger = e.pointerId
    holdDial(e.nativeEvent, where, (turned) => {
      world.dialFinger = null
      if (!turned) return visitClock()
      // Wherever the finger lifts, it was turning the clock and not tapping what is there.
      world.dragAt = now()
    })
  }

  return (
    <group position={[x, heightAt(x, z, pads), z]}>
      <mesh geometry={g.stand} material={m.painted} castShadow receiveShadow onClick={(e) => (e.stopPropagation(), visitClock())} />
      <group
        ref={face}
        name="clock-face"
        position-y={FACE.height}
        rotation-x={FACE.lean}
        scale={FACE.radius}
        onPointerDown={hold}
        // The tap that started here is already answered. Without this it would also walk to the ground behind.
        onClick={(e) => e.stopPropagation()}
        onPointerOver={() => (document.body.style.cursor = "grab")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <group ref={wheel}>
          <mesh geometry={g.wheel} material={m.painted} castShadow />
          <mesh geometry={g.turning} material={m.glow} />
        </group>
        <mesh geometry={g.still} material={m.glow} />
      </group>
    </group>
  )
}
