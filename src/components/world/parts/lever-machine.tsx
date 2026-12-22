"use client"

import { useLayoutEffect, useRef, useState } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { clamp01 } from "@/lib/beats"
import { FINISH, PALETTE } from "../palette"

export type Vec3 = [number, number, number]

/** A prop that may move every frame: a plain value, or a function read in the frame loop so nothing re-renders. */
export type Live<T> = T | (() => T)
export const read = <T extends number | boolean>(live: Live<T>) => clamp01(Number(typeof live === "function" ? live() : live))

/* ------------------------------------------------------------ one mesh from many shapes */

export type Piece = { shape: THREE.BufferGeometry; color: string; at?: Vec3; turn?: Vec3 }

/** Bakes painted shapes into one geometry, so a detailed model costs one draw call. Uses up the shapes. */
export function fuse(pieces: Piece[]) {
  const baked = pieces.map(({ shape, color, at = [0, 0, 0], turn = [0, 0, 0] }) => {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at))
    const c = new THREE.Color(color)
    const count = g.attributes.position.count
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3))
    g.deleteAttribute("uv")
    g.clearGroups()
    return g
  })
  return mergeGeometries(baked)
}

/** The toy plastic every fused model wears; its colours are in the geometry. */
export const paintedPlastic = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, ...FINISH.plastic })
/** Lamps, screens and signs: their own light, untouched by sun or shade. */
export const paintedGlow = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })

export const box = (w: number, h: number, d: number, radius = 0.06) => new RoundedBoxGeometry(w, h, d, 1, radius)

/* ------------------------------------------------------------ the lever */

/** Lamps along the arc, lit one by one as the lever travels back. */
export const LAMPS = 7
/** Where the arm turns: its height above the ground, and how far it leans to each side, in radians. */
export const PIVOT_Y = 0.98
export const LEAN = 0.78
const ARM = 1.36
/** Depth of the drum the arm sticks out of, and its radius. */
const DEPTH = 0.62
const DRUM = 0.76
const TEETH = 10
const WHEEL_AT = [0.98, 0.72] as const
/** The side wheel turns this many times as far as the arm, the other way, like a real pair of gears. */
const GEARING = 2.5

/** The arm's angle about z: it rests leaning right (today) and is pulled over to the left (the start). */
export const leverAngle = (pull: number) => (pull * 2 - 1) * LEAN
/** How many lamps are lit: none at rest, all of them at the end of the pull. */
export const lampsLit = (pull: number) => Math.round(pull * LAMPS)

/** A point on the drum's face, `angle` from straight up, positive to the left like the arm. */
const onArc = (angle: number, r: number, z: number): Vec3 => [-Math.sin(angle) * r, PIVOT_Y + Math.cos(angle) * r, z]
const lampAt = (i: number) => onArc(leverAngle(i / (LAMPS - 1)), DRUM - 0.13, DEPTH / 2 + 0.06)

/** A disc facing the visitor. */
const disc = (r: number, depth: number, sides = 28) => new THREE.CylinderGeometry(r, r, depth, sides).rotateX(Math.PI / 2)

function basePieces(accent: string): Piece[] {
  const dark = PALETTE.visor
  return [
    { shape: new THREE.CylinderGeometry(1.12, 1.24, 0.16, 28), color: PALETTE.rock, at: [0, 0.08, 0] },
    { shape: new THREE.CylinderGeometry(0.96, 1.02, 0.14, 28), color: PALETTE.path, at: [0, 0.22, 0] },
    { shape: box(1.5, 0.3, 0.8, 0.1), color: accent, at: [0, 0.4, 0] },
    // Two round cheeks with a dark slot between them for the arm.
    ...[-1, 1].flatMap((side): Piece[] => [
      { shape: disc(DRUM, 0.2), color: PALETTE.white, at: [0, PIVOT_Y, (side * (DEPTH - 0.2)) / 2] },
      { shape: new THREE.TorusGeometry(DRUM, 0.05, 6, 28), color: accent, at: [0, PIVOT_Y, (side * DEPTH) / 2] },
    ]),
    { shape: disc(DRUM - 0.08, DEPTH - 0.3), color: dark, at: [0, PIVOT_Y, 0] },
    { shape: disc(0.44, 0.06), color: dark, at: [0, PIVOT_Y, DEPTH / 2 + 0.02] },
    ...Array.from({ length: LAMPS }, (_, i): Piece => ({ shape: new THREE.SphereGeometry(0.054, 6, 5), color: PALETTE.shade, at: lampAt(i) })),
    // The axle the wheel turns on.
    { shape: disc(0.09, 0.9, 12), color: PALETTE.rock, at: [...WHEEL_AT, 0] },
  ]
}

const armPieces = (): Piece[] => [
  { shape: new THREE.CylinderGeometry(0.09, 0.13, ARM, 12), color: PALETTE.rock, at: [0, ARM / 2, 0] },
  { shape: new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14), color: PALETTE.white, at: [0, ARM - 0.28, 0] },
  { shape: new THREE.SphereGeometry(0.3, 20, 14), color: PALETTE.accent, at: [0, ARM, 0] },
]

/** One toothed outline, so the wheel is a single soft-edged shape. Each tooth is four corners. */
function gear() {
  const corners = Array.from({ length: TEETH * 4 }, (_, i) => {
    const a = ((Math.floor(i / 4) + [-0.3, -0.18, 0.18, 0.3][i % 4]) / TEETH) * Math.PI * 2
    const r = i % 4 === 1 || i % 4 === 2 ? 0.43 : 0.31
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  })
  return new THREE.ExtrudeGeometry(new THREE.Shape(corners), { depth: 0.1, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1 }).translate(0, 0, -0.05)
}

const wheelPieces = (): Piece[] => [
  { shape: gear(), color: PALETTE.mesaLight },
  { shape: disc(0.15, 0.2, 16), color: PALETTE.white },
]

/** Two arrowheads pointing left: rewind. */
const rewindPieces = (): Piece[] =>
  [-0.13, 0.15].map((x) => ({ shape: new THREE.CircleGeometry(0.2, 3), color: PALETTE.sunDisc, at: [x, PIVOT_Y, DEPTH / 2 + 0.056], turn: [0, 0, Math.PI] }))

const litPieces = (): Piece[] =>
  Array.from({ length: LAMPS }, (_, i) => ({ shape: new THREE.SphereGeometry(0.074, 8, 6), color: PALETTE.accent, at: lampAt(i) }))

/** Everything the machine draws, built once: four geometries, four draw calls and two more for shadows. */
export function leverShapes(accent: string) {
  const arrows = fuse(rewindPieces()).attributes.position.count
  const glow = fuse([...rewindPieces(), ...litPieces()])
  return {
    base: fuse(basePieces(accent)),
    arm: fuse(armPieces()),
    wheel: fuse(wheelPieces()),
    glow,
    /** Vertices to draw for this many lit lamps. The arrows come first in the geometry and are always lit. */
    glowUpTo: (lamps: number) => arrows + (lamps * (glow.attributes.position.count - arrows)) / LAMPS,
  }
}

/**
 * The rewind lever (spec 26 part C): as tall as the explorer. Faces +z, stands on y = 0, keeps no state.
 * `pull` is 0 at rest (today) and 1 pulled all the way back.
 */
export function LeverMachine({ accent, pull }: { accent: string; pull: Live<number> }) {
  const arm = useRef<THREE.Mesh>(null)
  const wheel = useRef<THREE.Mesh>(null)
  const [m] = useState(() => ({ painted: paintedPlastic(), glow: paintedGlow() }))
  const [g] = useState(() => leverShapes(accent))

  const pose = () => {
    const p = read(pull)
    if (arm.current) arm.current.rotation.z = leverAngle(p)
    if (wheel.current) wheel.current.rotation.z = -leverAngle(p) * GEARING
    g.glow.setDrawRange(0, g.glowUpTo(lampsLit(p)))
  }
  useLayoutEffect(pose)
  useFrame(pose)

  return (
    <group>
      <mesh geometry={g.base} material={m.painted} castShadow receiveShadow />
      <mesh ref={arm} geometry={g.arm} material={m.painted} position-y={PIVOT_Y} castShadow />
      <mesh ref={wheel} geometry={g.wheel} material={m.painted} position={[...WHEEL_AT, 0.36]} />
      <mesh geometry={g.glow} material={m.glow} />
    </group>
  )
}
