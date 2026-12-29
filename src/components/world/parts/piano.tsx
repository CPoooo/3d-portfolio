"use client"

import { useRef, useState } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { paperClimb, strolling } from "@/lib/beats"
import { PALETTE } from "../palette"
import { usePlaceFx, type PartProps } from "./place-fx"
import { box, fuse, paintedPlastic, type Piece, type Vec3 } from "./toy-kit"

const [CASE, IVORY, BRASS, WOOD] = ["#ff9282", "#fffaf0", "#ffd84a", "#c98f58"]
const PAPER = "#fffdf4"
const INKS = ["#2f8ff0", PALETTE.accent, PALETTE.leaf]
const WIDTH = 4.3
/** Two octaves and a note. */
const WHITES = 15
const KEY = { width: 0.262, top: 1.62, front: 1.16, long: 0.92, dip: 0.09 } as const
/** Where the paper leaves the lid, and how much of it waits inside for the climb. */
const SLOT: Vec3 = [0, 3.15, -0.28]
const INSIDE = 1.1
const SHEET = 2.62

const keyX = (i: number) => (i - (WHITES - 1) / 2) * KEY.width
const slab = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
/** A round bar lying from side to side, or with `turn` any other way. */
const bar = (r: number, long: number, color: string, at: Vec3, turn: Vec3 = [0, 0, Math.PI / 2]): Piece => ({ shape: new THREE.CylinderGeometry(r, r, long, 10), color, at, turn })
const knob = (r: number, at: Vec3): Piece => ({ shape: new THREE.SphereGeometry(r, 12, 8), color: BRASS, at })

/** Everything that keeps still: the case, the black keys, the paper in its window, the crank and the stool. */
function bodyPieces(side: string): Piece[] {
  const punched = [[0, 1], [0, 4], [1, 2], [1, 6], [2, 3], [2, 5], [3, 1], [3, 7]]
  return [
    { shape: box(WIDTH + 0.1, 0.28, 1.5, 0.1), color: side, at: [0, 0.14, -0.1] },
    { shape: box(WIDTH, 2.9, 1.15, 0.2), color: CASE, at: [0, 1.62, -0.32] },
    { shape: box(WIDTH, 0.34, 1.25, 0.14), color: CASE, at: [0, 1.38, 0.55] },
    ...[-1, 1].flatMap((q): Piece[] => [
      { shape: box(0.2, 0.5, 1.3, 0.09), color: side, at: [q * (WIDTH / 2 - 0.09), 1.62, 0.55] },
      { shape: box(0.26, 1.2, 0.26, 0.1), color: side, at: [q * (WIDTH / 2 - 0.22), 0.72, 0.95] },
      bar(0.13, 0.1, BRASS, [q * 1.66, 2.48, 0.31], [Math.PI / 2, 0, 0]),
      knob(0.16, [q * 1.6, 3.3, -0.05]),
    ]),
    { shape: box(WIDTH - 0.4, 0.34, 0.12, 0.05), color: side, at: [0, 1.86, 0.24] },
    ...Array.from({ length: WHITES - 1 }, (_, i) => i).filter((i) => ![2, 6].includes(i % 7)).map((i): Piece => ({
      shape: box(KEY.width * 0.52, 0.2, KEY.long * 0.6, 0.04),
      color: PALETTE.visor,
      at: [keyX(i + 0.5), KEY.top + 0.13, KEY.front - KEY.long * 0.66],
    })),
    { shape: slab(2.9, 0.86, 0.06), color: PALETTE.visor, at: [0, 2.48, 0.27] },
    { shape: slab(SHEET, 0.86, 0.06), color: PAPER, at: [0, 2.48, 0.3] },
    ...punched.map(([row, column]): Piece => ({ shape: slab(0.16, 0.1 + 0.05 * (row % 2), 0.02), color: INKS[0], at: [(column - 4) * 0.3, 2.2 + row * 0.19, 0.335] })),
    { shape: box(WIDTH + 0.26, 0.18, 1.36, 0.08), color: side, at: [0, 3.12, -0.32] },
    bar(0.09, 3.1, WOOD, [0, 3.3, -0.05]),
    // The crank, on the right.
    bar(0.07, 0.44, PALETTE.visor, [WIDTH / 2 + 0.2, 2.3, -0.3]),
    bar(0.07, 0.62, PALETTE.visor, [WIDTH / 2 + 0.4, 2.57, -0.18], [0.43, 0, 0]),
    knob(0.17, [WIDTH / 2 + 0.48, 2.88, -0.04]),
    // The stool.
    { shape: new THREE.CylinderGeometry(0.34, 0.42, 0.1, 18), color: PALETTE.visor, at: [0, 0.05, 1.95] },
    { shape: new THREE.CylinderGeometry(0.09, 0.09, 0.8, 8), color: WOOD, at: [0, 0.45, 1.95] },
    { shape: new THREE.CylinderGeometry(0.56, 0.52, 0.2, 22), color: BRASS, at: [0, 0.9, 1.95] },
  ]
}

/** The paper, from inside the case up through the lid and over, with what it has been told so far. Its slot is the origin. */
function paperPieces(): Piece[] {
  const links = 26
  const link = (INSIDE + 4.5) / links
  const pieces: Piece[] = []
  let [y, z, lean] = [-INSIDE, 0, 0]
  for (let i = 0; i < links; i++) {
    const climbed = i * link - INSIDE
    if (climbed > 0) lean -= climbed < 1.4 ? 0.012 : 0.24
    const mid: Vec3 = [0, y + (Math.cos(lean) * link) / 2, z + (Math.sin(lean) * link) / 2]
    pieces.push({ shape: slab(SHEET, link * 1.12, 0.05), color: PAPER, at: mid, turn: [lean, 0, 0] })
    // One or two holes in every other link, never in the same place twice running.
    if (i % 2 === 0) for (const column of [(i * 3) % 8, (i * 3 + 5) % 8].slice(0, 1 + (i % 4) / 2))
      pieces.push({ shape: slab(0.17, link * (i % 3 ? 0.62 : 1), 0.08), color: INKS[(i / 2 + column) % INKS.length], at: [(column - 3.5) * 0.3, mid[1], mid[2]], turn: [lean, 0, 0] })
    y += Math.cos(lean) * link
    z += Math.sin(lean) * link
  }
  return pieces
}

/** Three geometries and as many draw calls, and two more for the shadows. */
export const pianoShapes = (side: string) => ({
  body: fuse(bodyPieces(side)),
  paper: fuse(paperPieces()),
  key: fuse([{ shape: box(KEY.width * 0.9, 0.2, KEY.long, 0.04), color: IVORY }]),
})

/**
 * The piano (spec 42): an upright that writes what it hears on a roll of paper. Come near and the
 * paper climbs, and the keys stroll about by themselves.
 */
export function Piano({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "piano")
  const paper = useRef<THREE.Mesh>(null)
  const keys = useRef<THREE.InstancedMesh>(null)
  const [matrix] = useState(() => new THREE.Matrix4())
  const [painted] = useState(paintedPlastic)
  const [g] = useState(() => pianoShapes(accent))

  useFrame(() => {
    const fx = fxr.current
    if (paper.current) {
      paper.current.position.y = SLOT[1] + paperClimb(fx.a, fx.t)
      paper.current.rotation.x = Math.sin(fx.time * 1.7) * (0.008 + fx.a * 0.012)
    }
    if (!keys.current) return
    const { key, down } = strolling(fx.time, fx.a)
    for (let i = 0; i < WHITES; i++) keys.current.setMatrixAt(i, matrix.makeTranslation(keyX(i), KEY.top - (i === key ? down * KEY.dip : 0), KEY.front - KEY.long / 2))
    keys.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <mesh geometry={g.body} material={painted} castShadow receiveShadow />
      <mesh ref={paper} geometry={g.paper} material={painted} position={SLOT} castShadow />
      <instancedMesh ref={keys} args={[g.key, painted, WHITES]} receiveShadow />
    </group>
  )
}
