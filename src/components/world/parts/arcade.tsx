"use client"

import { useRef, useState } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { arcadeDoor } from "@/lib/beats"
import { damp } from "@/lib/walk"
import { BigScreen } from "../big-screen/big-screen"
import { PALETTE } from "../palette"
import { skyLights } from "../sky/live"
import { usePlaceFx, type PartProps } from "./place-fx"
import { box, fuse, paintedGlow, paintedPlastic, type Piece, type Vec3 } from "./toy-kit"

/* ------------------------------------------------------------ pixel art */

/** Pixel rows to flat tiles facing +z, centred on `at`. Neighbours of one colour share a tile. "." is empty. */
function pixels(rows: string[], ink: Record<string, string>, size: number, [x, y, z]: Vec3): Piece[] {
  return rows.flatMap((row, j) =>
    [...row.matchAll(/([^.])\1*/g)].map((run) => ({
      shape: new THREE.PlaneGeometry(run[0].length * size, size),
      color: ink[run[1]],
      at: [x + (run.index + run[0].length / 2 - row.length / 2) * size, y + (rows.length / 2 - j - 0.5) * size, z] as Vec3,
    }))
  )
}

const CROSS = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"]
const NOUGHT = [".###.", "#...#", "#...#", "#...#", ".###."]
const HEART = [".#.#.", "#####", "#####", ".###.", "..#.."]

/** The game on the big screen is this island at dusk, explorer and all. */
const ISLAND_GAME = [
  "..w.............w.......",
  "..................oooo..",
  "...gg.gg..www....oooooo.",
  "..ggggggg.wvv..w.oooooo.",
  ".g..gbg..gwww....oooooo.",
  ".....b....w.w.....oooo..",
  "....b..................w",
  "....b.....ggg...........",
  "..ggggggggggggggggggg...",
  ".ssssssssssssssssssssss.",
  "cccccccccccccccccccccccc",
  "dd.dddd.ddddd.dddd.ddddd",
]
const GAME_INK = {
  w: PALETTE.white,
  o: PALETTE.accent,
  g: PALETTE.leafLight,
  b: PALETTE.mesaLight,
  v: PALETTE.seaDeep,
  s: PALETTE.sand,
  c: PALETTE.seaShallow,
  d: PALETTE.seaDeep,
}

/* ------------------------------------------------------------ the building */

/** Seen from the side it is a giant arcade cabinet: [depth, height] from the back foot, clockwise from the front. */
const SIDE: [number, number][] = [
  [-1.5, 0.2], [1.4, 0.2], [1.4, 2.5], [1.95, 2.62], [1.95, 2.86], [1.12, 3.3],
  [0.68, 4.75], [1.25, 4.95], [1.25, 5.75], [-1.0, 5.75], [-1.5, 5.2],
]
/** The same outline above the door, pulled in from the side panels' edge. */
const TOP: [number, number][] = [
  [-1.4, 2.4], [1.32, 2.4], [1.84, 2.68], [1.84, 2.8], [1.02, 3.24],
  [0.57, 4.78], [1.13, 5.0], [1.13, 5.65], [-0.95, 5.65], [-1.4, 5.15],
]
const INNER_WIDTH = 3
export const DOOR = { width: 1.6, height: 2.1 } as const
/** Each leaf slides this far, until it is behind the wall. */
export const LEAF_TRAVEL = 0.76
const FLOOR = 0.25
/** The screen leans back with the outline between its two corners. */
const SCREEN_LEAN = -Math.atan2(1.02 - 0.57, 4.78 - 3.24)

/** Extrudes an outline drawn as [depth, height] across the building, centred on x. */
function slab(outline: [number, number][], width: number, round: number) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y))), {
    depth: width - round * 2,
    bevelSize: round,
    bevelThickness: round,
    bevelSegments: 1,
  })
  return g.translate(0, 0, round - width / 2).rotateY(-Math.PI / 2)
}

function bodyPieces(accent: string): Piece[] {
  const dark = PALETTE.visor
  const wall = (INNER_WIDTH - DOOR.width) / 2
  const lintel = 2.45 - FLOOR - DOOR.height
  return [
    { shape: box(4, 0.25, 3.7, 0.1), color: PALETTE.rock, at: [0, 0.12, 0.1] },
    { shape: slab(TOP, INNER_WIDTH, 0.03), color: dark },
    { shape: box(INNER_WIDTH, 2.3, 0.15), color: dark, at: [0, 1.35, -1.35] },
    ...[-1, 1].flatMap((side): Piece[] => [
      // A pale edge strip runs round each coloured side panel, like the trim on a real cabinet.
      { shape: slab(SIDE, 0.1, 0.05), color: PALETTE.white, at: [side * 1.6, 0, 0] },
      { shape: slab(SIDE.map(([z, y]) => [z * 0.97, 0.05 + y * 0.985]), 0.24, 0.02), color: accent, at: [side * 1.6, 0, 0] },
      { shape: box(wall, 2.25, 0.16), color: PALETTE.white, at: [(side * (DOOR.width + wall)) / 2, 1.33, 1.25] },
      ...pixels(side > 0 ? CROSS : NOUGHT, { "#": PALETTE.white }, 0.3, [0, 1.75, 0]).map(({ shape, color, at }): Piece => ({
        shape: shape.translate(...at!).rotateY((side * Math.PI) / 2),
        color,
        at: [side * 1.725, 0, -0.1],
      })),
    ]),
    { shape: box(DOOR.width, lintel, 0.16, 0.02), color: PALETTE.white, at: [0, 2.45 - lintel / 2, 1.25] },
    { shape: box(DOOR.width + 0.2, 0.06, 0.6, 0.03), color: accent, at: [0, 0.27, 1.63] },
    // The control deck is the porch over the door: a ball-top stick and four buttons.
    ...deck([
      { shape: new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), color: PALETTE.rock, at: [-0.85, 0.25, 0] },
      { shape: new THREE.SphereGeometry(0.21, 16, 10), color: PALETTE.accent, at: [-0.85, 0.56, 0] },
      ...[PALETTE.seaShallow, PALETTE.sunDisc, PALETTE.leafLight, PALETTE.mesa].map((color, i): Piece => ({
        shape: new THREE.CylinderGeometry(0.13, 0.15, 0.13, 14),
        color,
        at: [0.35 + (i % 2) * 0.42 + (i > 1 ? 0.14 : 0), 0.05, i > 1 ? -0.2 : 0.2],
      })),
    ]),
    // Two cabinets wait in the dark of the room, seen when the door slides open.
    ...[-0.62, 0.62].map((x): Piece => ({ shape: box(0.62, 1.4, 0.5), color: x < 0 ? accent : PALETTE.seaDeep, at: [x, FLOOR + 0.7, -0.8] })),
  ]
}

/** Lays pieces on the sloping deck, whose middle is the origin. */
function deck(pieces: Piece[]): Piece[] {
  const slope = Math.atan2(3.24 - 2.8, 1.84 - 1.02)
  return pieces.map(({ shape, color, at }) => ({ shape: shape.translate(...at!), color, at: [0, 3.02, 1.43], turn: [slope, 0, 0] }))
}

const leafPieces = (): Piece[] => [
  { shape: box(DOOR.width / 2, DOOR.height, 0.08, 0.03), color: PALETTE.skyMid },
  { shape: box(DOOR.width / 2 - 0.2, 0.7, 0.1, 0.03), color: PALETTE.skyHorizon, at: [0, 0.45, 0] },
]

/** What lights up: the pixel sign, the bulbs round it, and the little screens in the room. */
function signPieces(): Piece[] {
  const inks = [PALETTE.seaShallow, PALETTE.accent, PALETTE.sunDisc, PALETTE.accent, PALETTE.seaShallow]
  return [
    ...[CROSS, NOUGHT, HEART, NOUGHT, CROSS].flatMap((icon, i) => pixels(icon, { "#": inks[i] }, 0.1, [(i - 2) * 0.58, 5.32, 1.17])),
    ...Array.from({ length: 12 }, (_, i): Piece => ({ shape: new THREE.SphereGeometry(0.085, 7, 5), color: i % 2 ? PALETTE.accent : PALETTE.seaShallow, at: [(i - 5.5) * 0.255, 5.7, 1.08] })),
    ...[-0.62, 0.62].map((x): Piece => ({ shape: new THREE.PlaneGeometry(0.46, 0.4), color: x < 0 ? PALETTE.seaShallow : PALETTE.accent, at: [x, 1.35, -0.54] })),
    { shape: new THREE.PlaneGeometry(2.7, 0.14), color: PALETTE.sunDisc, at: [0, 2.05, -1.26] },
  ]
}

/** Everything the building draws, built once: four geometries, four draw calls and one more for the shadow. */
export const arcadeShapes = (accent: string) => ({
  body: fuse(bodyPieces(accent)),
  leaf: fuse(leafPieces()),
  sign: fuse(signPieces()),
  screen: fuse(pixels(ISLAND_GAME, GAME_INK, 0.108, [0, 0, 0])),
})

/** How bright the sign is before you come near, as a share of fully lit. After dark it is fully lit all the time. */
const SIGN_REST = 0.45

/** How fast the door slides, per second: open well before the card covers it. */
const DOOR_RATE = 7

/**
 * The arcade (spec 21): a games cabinet as big as a house. The sign lights as you come near, the
 * door slides ajar, and it opens wide when you go in.
 */
export function Arcade({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "arcade")
  const leaves = useRef<THREE.InstancedMesh>(null)
  const sign = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(null)
  const door = useRef({ at: 0, drawn: -1, matrix: new THREE.Matrix4() })
  const [m] = useState(() => ({ painted: paintedPlastic(), screen: paintedGlow(), sign: paintedGlow() }))
  const [g] = useState(() => arcadeShapes(accent))

  useFrame(() => {
    const fx = fxr.current
    const d = door.current
    sign.current?.material.color.setScalar(SIGN_REST + (1 - SIGN_REST) * Math.max(fx.a, skyLights.lamps))
    d.at += (arcadeDoor(fx.a, fx.beating || fx.open) - d.at) * damp(DOOR_RATE, fx.dt)
    if (!leaves.current || Math.abs(d.at - d.drawn) < 0.001) return
    d.drawn = d.at
    for (const [i, side] of [-1, 1].entries())
      leaves.current.setMatrixAt(i, d.matrix.makeTranslation(side * (DOOR.width / 4 + d.at * LEAF_TRAVEL), FLOOR + DOOR.height / 2, 1.1))
    leaves.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <mesh geometry={g.body} material={m.painted} castShadow receiveShadow />
      <instancedMesh ref={leaves} args={[g.leaf, m.painted, 2]} receiveShadow />
      <group position={[0, 4.01, 0.83]} rotation-x={SCREEN_LEAN}>
        <BigScreen still={<mesh geometry={g.screen} material={m.screen} />} />
      </group>
      <mesh ref={sign} geometry={g.sign} material={m.sign} />
    </group>
  )
}
