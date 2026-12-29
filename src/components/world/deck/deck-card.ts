/**
 * The deck cut from card: the hull that folds down, the wings, and everything
 * that stands on them. All of it is one mesh. `foldDeck` moves its pieces.
 */
import * as THREE from "three"

import { Card, cutHull, type Piece } from "../boat/card"
import { MAST } from "../boat/hull"
import { PALETTE } from "../palette"
import { CANOPY, FLAP, FLOOR, HINGE, pleated, scallop, stages, STATIONS, WING, wingReach, type Vec3 } from "./deck"
import type { Fish } from "./fishing"

const WHITE = PALETTE.white
const up = new THREE.Vector3(0, 1, 0)

/** Things are cut standing at the origin, then put in their place. */
type Put = (g: THREE.BufferGeometry) => THREE.BufferGeometry

function toolbox(card: Card, put: Put) {
  const at = (g: THREE.BufferGeometry, [x, y, z]: Vec3, rot?: Vec3) => {
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)))
    return put(g.translate(x, y, z))
  }
  return {
    box: (size: Vec3, color: string, pos: Vec3, rot?: Vec3) => card.solid(at(new THREE.BoxGeometry(...size), pos, rot), color),
    drum: (top: number, bottom: number, tall: number, sides: number, color: string, pos: Vec3, rot?: Vec3) =>
      card.solid(at(new THREE.CylinderGeometry(top, bottom, tall, sides), pos, rot), color),
    ball: (r: number, color: string, pos: Vec3) => card.solid(at(new THREE.SphereGeometry(r, 12, 9), pos), color),
    rod: (a: Vec3, b: Vec3, r: number, color: string) => {
      const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
      const d = B.clone().sub(A)
      const g = new THREE.CylinderGeometry(r, r, d.length(), 7)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()))
      card.solid(put(g.translate(...A.add(B).multiplyScalar(0.5).toArray())), color)
    },
    /** A flat sheet lying at `y`, its corners given from above as [x, z]. */
    sheet: (corners: readonly (readonly [number, number])[], thick: number, color: string, y: number) => {
      const s = new THREE.Shape(corners.map(([x, z]) => new THREE.Vector2(x, -z)))
      const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2)
      card.solid(put(g.translate(0, y, 0)), color, WHITE)
    },
  }
}

const place = (x: number, y: number, z: number, turn = 0): Put => (g) => g.rotateY(turn).translate(x, y, z)

/* ------------------------------------------------------------------- wings */

/** Bands across a wing as shares of its width. Its folds fall at each quarter, so each is an edge here too. */
const BANDS = [
  { to: 0.25, color: PALETTE.sunDisc },
  { to: 0.5, color: PALETTE.sunDisc },
  { to: 0.56, color: PALETTE.sunDisc },
  { to: 0.66, color: PALETTE.seaShallow },
  { to: 0.75, color: PALETTE.sunDisc },
  { to: 0.93, color: PALETTE.sunDisc },
  { to: 1, color: PALETTE.accent },
] as const
const THICK = 0.055
/** Enough to draw the scallops of the edge round. */
const ALONG = 85

function cutWings(card: Card) {
  const z = (k: number) => WING.fore + ((WING.aft - WING.fore) * k) / (ALONG - 1)
  for (const side of [1, -1] as const) {
    card.piece(side === 1 ? "port" : "starboard")
    // Cut flat, with x as the distance from the hinge. foldDeck does the rest.
    const at = (k: number, share: number, top: boolean): Vec3 => [side * (HINGE + wingReach(z(k)) * share + (share === 1 ? scallop(z(k)) : 0)), FLOOR - 0.06 + (top ? THICK : 0), z(k)]
    let from = 0
    for (const { to, color } of BANDS) {
      card.sheet(2, ALONG, color, (r, k) => at(k, r ? to : from, true), side === 1)
      card.sheet(2, ALONG, PALETTE.accent, (r, k) => at(k, r ? to : from, false), side === -1)
      for (const k of [0, ALONG - 1]) card.sheet(2, 2, WHITE, (r, c) => at(k, c ? to : from, !!r), (side === 1) !== (k === 0))
      from = to
    }
    card.sheet(2, ALONG, WHITE, (r, k) => at(k, 1, !r), side === 1)
  }
}

/* -------------------------------------------------------------- everything */

const LAMPS = ["#ff8a3d", "#ffd35c", "#59c7c9", "#ff8fab"] as const
const WOOD = { light: "#b9845a", mid: "#a9713f", dark: PALETTE.bark } as const

/** The two strings of lanterns, from the masthead to a post on each wing. */
function strings() {
  return [1, -1].map((side) => {
    const [a, b]: [Vec3, Vec3] = [
      [0, MAST.top - 0.2, MAST.z],
      [side * 2.95, 1.32, 1.35],
    ]
    return (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t]
  })
}
const LANTERNS = 6

/** Pieces that stand up out of the floor, in the order they do. Each turns about its own foot. */
const POPS: Record<string, readonly [x: number, z: number]> = {
  posts: [0, 0],
  spyglass: STATIONS[0].at,
  table: STATIONS[1].at,
  music: STATIONS[3].at,
  chair: STATIONS[4].at,
  bucket: STATIONS[2].at,
  strings: [0, MAST.z],
}

export function deckGeometry() {
  const card = new Card()
  card.piece("hull")
  cutHull(card)

  card.piece("floor")
  const floor = toolbox(card, (g) => g)
  floor.sheet([[-1.04, -2.44], [1.04, -2.44], [1.04, 1.92], [0.74, 2.52], [0, 3.32], [-0.74, 2.52], [-1.04, 1.92]], 0.09, PALETTE.path, FLOOR - 0.09)

  cutWings(card)

  card.piece("flap")
  floor.sheet([[-0.95, -2.42], [-0.8, -3.92], [0.8, -3.92], [0.95, -2.42]], 0.05, PALETTE.accent, FLOOR - 0.08)
  floor.sheet([[-0.82, -2.5], [-0.69, -3.8], [0.69, -3.8], [0.82, -2.5]], 0.03, PALETTE.sunDisc, FLOOR - 0.03)

  card.piece("posts")
  for (const s of [1, -1]) {
    floor.rod([s * 2.95, FLOOR - 0.02, 1.35], [s * 2.95, 1.4, 1.35], 0.045, WOOD.dark)
    floor.rod([s, FLOOR - 0.04, -1.55], [s * 1.55, CANOPY.up - 0.3, -1.6], 0.035, WOOD.dark)
  }

  card.piece("spyglass")
  const [glass, table, , music, chair] = STATIONS
  {
    const { drum, rod } = toolbox(card, place(glass.at[0], FLOOR, glass.at[1], glass.turn))
    for (const a of [0, 2.1, 4.2]) rod([0, 1.05, 0], [Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42], 0.035, WOOD.dark)
    const tilt = -0.18
    const tube = (top: number, bottom: number, long: number, color: string, z: number) =>
      drum(top, bottom, long, 16, color, [0, 1.15 - Math.sin(tilt) * z, Math.cos(tilt) * z], [Math.PI / 2 + tilt, 0, 0])
    tube(0.13, 0.13, 0.55, PALETTE.accent, -0.05)
    tube(0.17, 0.15, 0.6, PALETTE.sunDisc, 0.42)
    tube(0.19, 0.19, 0.09, PALETTE.accent, 0.74)
    tube(0.15, 0.15, 0.02, "#9fe3f5", 0.79)
  }

  card.piece("table")
  {
    const { box, drum, sheet } = toolbox(card, place(table.at[0], FLOOR, table.at[1], table.turn))
    box([1.15, 0.07, 0.85], WOOD.light, [0, 0.75, 0])
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box([0.09, 0.75, 0.09], WOOD.dark, [x * 0.48, 0.37, z * 0.34])
    // The chart with its islands, one corner curling off the table.
    sheet([[-0.52, -0.37], [0.5, -0.39], [0.54, 0.34], [-0.48, 0.4]], 0.025, PALETTE.seaShallow, 0.785)
    drum(0.2, 0.2, 0.04, 16, PALETTE.sand, [-0.18, 0.83, 0.05])
    drum(0.15, 0.15, 0.05, 16, PALETTE.grass, [-0.18, 0.85, 0.05])
    drum(0.11, 0.11, 0.04, 6, PALETTE.mesa, [0.28, 0.83, -0.18])
    drum(0.09, 0.09, 0.04, 14, "#b79cf0", [0.3, 0.83, 0.2])
    drum(0.05, 0.05, 0.26, 8, WOOD.mid, [-0.42, 0.85, -0.3], [0, 0.4, Math.PI / 2])
  }

  card.piece("music")
  {
    const { box, drum, rod } = toolbox(card, place(music.at[0], FLOOR, music.at[1], music.turn))
    box([0.7, 0.42, 0.7], WOOD.mid, [0, 0.21, 0])
    box([0.6, 0.05, 0.6], PALETTE.sunDisc, [0, 0.44, 0])
    rod([0.24, 0.46, -0.24], [0.27, 0.95, -0.28], 0.04, "#e0b04a")
    // The horn: open end up and out, lined pale so that it never shows black inside.
    drum(0.46, 0.05, 0.62, 10, PALETTE.accent, [0.24, 1.18, -0.08], [0.95, 0, -0.2])
    drum(0.4, 0.4, 0.015, 10, PALETTE.mesaDark, [0.3, 1.365, 0.175], [0.95, 0, -0.2])
    // The key that winds it.
    rod([0.34, 0.22, 0], [0.5, 0.22, 0], 0.025, "#e0b04a")
    box([0.03, 0.2, 0.09], "#e0b04a", [0.5, 0.22, 0])
  }

  card.piece("chair")
  {
    const { box, rod } = toolbox(card, place(chair.at[0], FLOOR, chair.at[1], chair.turn))
    for (const [wide, thick, color] of [[0.78, 0.05, PALETTE.seaShallow], [0.26, 0.058, WHITE]] as const) {
      box([wide, thick, 0.95], color, [0, 0.34, 0.1], [0.12, 0, 0])
      box([wide, thick, 1.05], color, [0, 0.72, -0.72], [1.05, 0, 0])
    }
    for (const x of [-0.38, 0.38]) {
      rod([x, 0, 0.5], [x, 1.1, -0.95], 0.03, WOOD.dark)
      rod([x, 0, -0.7], [x, 0.4, 0.5], 0.03, WOOD.dark)
    }
  }

  card.piece("bucket")
  {
    const rod = STATIONS[2]
    const { drum } = toolbox(card, place(rod.at[0], FLOOR, rod.at[1], rod.turn))
    drum(0.24, 0.19, 0.42, 16, "#6fb7e8", [0, 0.21, 0])
    drum(0.255, 0.255, 0.05, 16, WHITE, [0, 0.4, 0])
    drum(0.21, 0.21, 0.02, 16, PALETTE.seaDeep, [0, 0.42, 0])
  }

  card.piece("strings")
  for (const at of strings()) for (let i = 0; i < 12; i++) floor.rod(at(i / 12), at((i + 1) / 12), 0.012, "#5b4633")
  return card.build()
}

/** The lanterns alone, because they light up at dusk. */
export function lanternGeometry() {
  const card = new Card()
  const { drum } = toolbox(card, (g) => g)
  strings().forEach((at) => {
    for (let i = 0; i < LANTERNS; i++) {
      const [x, y, z] = at((i + 1) / (LANTERNS + 1))
      drum(0.12, 0.12, 0.24, 8, LAMPS[i % LAMPS.length], [x, y - 0.18, z])
    }
  })
  return card.build()
}

/** The sail pulled out flat: one arched, striped sheet with a wavy hem. `x` in card is across, `z` along the boat. */
export function canopyGeometry() {
  const card = new Card()
  const stripes = 7
  const cols = 5
  const rows = 9
  const { half, aft, fore } = CANOPY
  const hem = (x: number) => 0.13 * Math.abs(Math.sin(((x + half) / (2 * half)) * stripes * Math.PI))
  for (let i = 0; i < stripes; i++) {
    const at = (r: number, c: number, thick: number): Vec3 => {
      const x = -half + ((i + c / (cols - 1)) / stripes) * 2 * half
      const t = r / (rows - 1)
      const z = aft - hem(x) + (fore + hem(x) - aft + hem(x)) * t
      return [x, 0.12 - 0.34 * (x / half) ** 2 - 0.1 * Math.sin(t * Math.PI) + 0.05 * t + thick, z]
    }
    const color = i % 2 ? WHITE : PALETTE.accent
    card.sheet(rows, cols, color, (r, c) => at(r, c, 0.03), true)
    card.sheet(rows, cols, color, (r, c) => at(r, c, 0))
    for (const r of [0, rows - 1]) card.sheet(2, cols, WHITE, (k, c) => at(r, c, k ? 0.03 : 0), r === 0)
  }
  return card.build()
}

/** Rolled up against the mast at 0, spread for shade at 1. */
export function spreadCanopy(g: THREE.BufferGeometry, rest: Float32Array, spread: number) {
  const p = g.attributes.position as THREE.BufferAttribute
  const s = 0.07 + 0.93 * spread
  for (let i = 0; i < p.count; i++) {
    const [y, z] = [rest[i * 3 + 1], rest[i * 3 + 2]]
    // Loose cloth hangs in folds.
    p.setY(i, y + Math.sin(z * 9) * 0.1 * (1 - spread))
    p.setZ(i, MAST.z + (z - MAST.z) * s)
  }
  p.needsUpdate = true
  g.computeVertexNormals()
}

/* -------------------------------------------------------------------- fold */

/** Move every piece to where it is `k` of the way from boat to deck. `rest` is the open deck. */
export function foldDeck(g: THREE.BufferGeometry, rest: Float32Array, k: number) {
  const p = g.attributes.position as THREE.BufferAttribute
  const sides = stages.sides(k)
  const flap = (1 - stages.flap(k)) * (Math.PI / 2 + 0.15) - 0.1 * stages.flap(k)
  const [fs, fc] = [Math.sin(flap), Math.cos(flap)]
  const order = Object.keys(POPS)
  /** Everything above the floor comes down to it. */
  const brim = FLOOR - 0.12
  for (const { name, from, to } of g.userData.pieces as Piece[]) {
    const pop = POPS[name]
    const stand = pop ? stages.popUp(k, order.indexOf(name)) : 1
    // They lie flat along the floor, then swing up.
    const lying = (1 - stand) * (Math.PI / 2)
    const [ls, lc] = [Math.sin(lying), Math.cos(lying)]
    const size = stand <= 0 ? 0 : Math.min(1, 0.35 + stand * 0.65)
    for (let i = from; i < to; i++) {
      let [x, y, z] = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]]
      if (name === "hull") {
        if (y > brim) y = brim + (y - brim) * (1 - sides)
      } else if (name === "floor") {
        const s = 0.8 + 0.2 * sides
        x *= s
        z = z > 0 ? z * (0.7 + 0.3 * sides) : z * s
        y -= (1 - sides) * 0.06
      } else if (name === "port" || name === "starboard") {
        const side = x > 0 ? 1 : -1
        ;[x, y] = pleated(Math.abs(x) - HINGE, wingReach(z), y - (FLOOR - 0.06), k)
        x *= side
      } else if (name === "flap") {
        const [dy, dz] = [y - (FLOOR - 0.08), z - FLAP.hinge]
        y = FLOOR - 0.08 + dy * fc - dz * fs
        z = FLAP.hinge + dy * fs + dz * fc
      } else if (pop) {
        const [dx, dy, dz] = [x - pop[0], y - FLOOR, z - pop[1]]
        if (name === "posts" || name === "strings") {
          y = FLOOR + dy * stand
          p.setXYZ(i, x, y, z)
          continue
        }
        // Falling away from the middle, so nothing swings through the mast.
        const way = pop[0] < 0 ? 1 : -1
        x = pop[0] + (dx * lc - way * dy * ls) * size
        y = FLOOR + Math.max(0, way * dx * ls + dy * lc) * size
        z = pop[1] + dz * size
      }
      p.setXYZ(i, x, y, z)
    }
  }
  p.needsUpdate = true
  g.computeVertexNormals()
}

/* ------------------------------------------------------------------ others */

/** The record on the music box, with a label you can see turning. */
export function recordGeometry() {
  const card = new Card()
  const { drum, box } = toolbox(card, (g) => g)
  drum(0.24, 0.24, 0.025, 24, PALETTE.visor, [0, 0, 0])
  drum(0.09, 0.09, 0.03, 16, PALETTE.accent, [0, 0.002, 0])
  box([0.035, 0.012, 0.09], WHITE, [0, 0.02, 0.13])
  return card.build()
}

/** A folded paper note, for the music to give off. */
export function noteGeometry() {
  const card = new Card()
  const { ball, box } = toolbox(card, (g) => g)
  ball(0.075, PALETTE.visor, [0, 0, 0])
  box([0.03, 0.3, 0.03], PALETTE.visor, [0.065, 0.15, 0])
  box([0.12, 0.05, 0.03], PALETTE.visor, [0.12, 0.28, 0], [0, 0, -0.5])
  return card.build()
}

/** From the reel at the origin to the tip, bending forward as it goes. `x` is out over the water. */
export function rodGeometry() {
  const card = new Card()
  const { rod, drum } = toolbox(card, (g) => g)
  const at = (t: number): Vec3 => [0.12 + 1.35 * t + 0.25 * t * t, 0.5 + 1.75 * t - 0.45 * t * t, 0]
  for (let i = 0; i < 6; i++) rod(at(i / 6), at((i + 1) / 6), 0.036 - i * 0.004, i ? WOOD.dark : PALETTE.accent)
  drum(0.09, 0.09, 0.07, 12, "#e0b04a", [0.12, 0.44, 0.06], [Math.PI / 2, 0, 0])
  return card.build()
}
export const ROD_TIP: Vec3 = [1.72, 1.8, 0]

export function floatGeometry() {
  const card = new Card()
  const { ball, drum } = toolbox(card, (g) => g)
  ball(0.13, "#e84d4d", [0, 0.02, 0])
  drum(0.125, 0.14, 0.06, 12, WHITE, [0, 0.03, 0])
  drum(0.022, 0.022, 0.22, 6, WHITE, [0, 0.2, 0])
  return card.build()
}

/** A fish cut from card, facing +x, its middle at the origin. */
export function fishGeometry({ id, cut: [long, tall, tail], paint }: Fish) {
  const card = new Card()
  const flat = (s: THREE.Shape, thick: number, color: string) => {
    const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 14 })
    card.solid(g.translate(0, 0, -thick / 2), color, WHITE)
  }
  const [l, h] = [long / 2, tall / 2]
  if (id === "boot") {
    const s = new THREE.Shape()
    s.moveTo(-0.2, 0.28)
    s.lineTo(0.02, 0.28)
    s.lineTo(0.04, 0)
    s.quadraticCurveTo(0.3, 0, 0.3, -0.24)
    s.lineTo(-0.22, -0.24)
    s.closePath()
    flat(s, 0.16, paint.body)
    const sole = new THREE.Shape([[-0.24, -0.24], [0.33, -0.24], [0.33, -0.3], [-0.24, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)))
    flat(sole, 0.2, paint.fin)
    return card.build()
  }
  const body = new THREE.Shape()
  body.moveTo(l, 0)
  body.quadraticCurveTo(l * 0.45, h * 1.5, -l * 0.2, h * 0.9)
  body.quadraticCurveTo(-l * 0.7, h * 0.5, -l, 0)
  body.quadraticCurveTo(-l * 0.7, -h * 0.5, -l * 0.2, -h * 0.9)
  body.quadraticCurveTo(l * 0.45, -h * 1.5, l, 0)
  flat(body, 0.09, paint.body)
  const belly = new THREE.Shape()
  belly.moveTo(l * 0.86, -h * 0.12)
  belly.quadraticCurveTo(l * 0.2, -h * 0.35, -l * 0.7, -h * 0.12)
  belly.quadraticCurveTo(-l * 0.45, -h * 0.72, l * 0.1, -h * 0.86)
  belly.quadraticCurveTo(l * 0.6, -h * 0.8, l * 0.86, -h * 0.12)
  flat(belly, 0.12, paint.belly)
  const fins = new THREE.Shape()
  fins.moveTo(-l * 0.9, 0)
  fins.lineTo(-l - tail, h * 0.85)
  fins.lineTo(-l - tail * 0.62, 0)
  fins.lineTo(-l - tail, -h * 0.85)
  fins.closePath()
  flat(fins, 0.06, paint.fin)
  const back = new THREE.Shape()
  back.moveTo(l * 0.3, h * 0.85)
  back.quadraticCurveTo(-l * 0.1, h * 1.75, -l * 0.5, h * 1.35)
  back.lineTo(-l * 0.45, h * 0.6)
  back.closePath()
  flat(back, 0.05, paint.fin)
  const { drum } = toolbox(card, (g) => g)
  const eye = Math.min(0.06, h * 0.45)
  for (const [r, thick, color] of [[eye, 0.15, WHITE], [eye * 0.55, 0.17, PALETTE.visor]] as const) drum(r, r, thick, 12, color, [l * 0.62, h * 0.24, 0], [Math.PI / 2, 0, 0])
  return card.build()
}

/** The paper whale, side on, for whoever finds it through the spyglass. */
export function whaleGeometry() {
  const card = new Card()
  const flat = (points: (s: THREE.Shape) => void, thick: number, color: string) => {
    const s = new THREE.Shape()
    points(s)
    card.solid(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -thick / 2), color, WHITE)
  }
  flat((s) => {
    s.moveTo(3.2, 0)
    s.bezierCurveTo(3.2, 2.2, 0.6, 2.5, -1.2, 1.5)
    s.quadraticCurveTo(-2.6, 0.7, -3.1, 1.9)
    s.quadraticCurveTo(-3.9, 2.1, -4.4, 2.9)
    s.quadraticCurveTo(-3.5, 2.9, -3, 2.3)
    s.quadraticCurveTo(-2.4, 2.9, -1.7, 2.7)
    s.quadraticCurveTo(-2.4, 2, -2.6, 1.3)
    s.lineTo(-2.6, -1)
    s.lineTo(3, -1)
  }, 1, "#3f6fb5")
  flat((s) => {
    s.moveTo(3.1, 0.25)
    s.quadraticCurveTo(1, 0.6, -1.6, 0)
    s.lineTo(-1.6, -1)
    s.lineTo(3, -1)
  }, 1.2, "#dff0fb")
  flat((s) => s.absarc(2, 0.95, 0.17, 0, Math.PI * 2), 1.3, PALETTE.visor)
  // The spout: three curls of card.
  for (const [lean, tall] of [[-0.8, 1.2], [0, 1.6], [0.8, 1.2]])
    flat((s) => {
      s.moveTo(0.85, 2)
      s.quadraticCurveTo(0.9 + lean * 0.3, 2 + tall, 0.9 + lean, 2 + tall)
      s.quadraticCurveTo(1 + lean * 1.4, 2 + tall * 0.8, 1 + lean * 1.2, 2 + tall * 0.6)
      s.quadraticCurveTo(1 + lean * 0.6, 2 + tall * 0.8, 1.05, 2)
    }, 0.12, "#bfe9f7")
  return card.build()
}
