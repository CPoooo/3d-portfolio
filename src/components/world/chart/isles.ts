/**
 * The islands on the chart: where each one lies, the shape of its coast and
 * where a boat ties up. The places are chosen around Sundial Island (about 160
 * across, its middle at 0, -58), so nothing moves when it lands. No three.js.
 */
import type { Vec2 } from "@/lib/walk"

export type IsleId = "phone" | "arcade" | "commits"

export type Isle = {
  id: IsleId
  name: string
  x: number
  z: number
  /** Distance from its middle to the waterline, in the world's angles (0 is -z, clockwise). */
  shore: (angle: number) => number
  /** The side a boat ties up on. */
  moor: number
}

/** How far from the main island's plaza the boat may sail. */
export const CHART_EDGE = 340

/* ------------------------------------------------------------------ shapes */

const len = Math.hypot
/** Distance outside a line with round ends. */
const capsule = (x: number, z: number, ax: number, az: number, bx: number, bz: number, r: number) => {
  const [dx, dz] = [bx - ax, bz - az]
  const h = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return len(x - ax - dx * h, z - az - dz * h) - r
}
/** Joins two shapes with a soft inside corner. */
const join = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

type Shape = (x: number, z: number) => number

/** A tall rounded rectangle. */
const phone: Shape = (x, z) => {
  const qx = Math.abs(x) - 12 + 5
  const qz = Math.abs(z) - 22 + 5
  return len(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 5
}
/** Two grips with a dip between. */
const arcade: Shape = (x, z) =>
  join(join(capsule(x, z, -11, -2, 11, -2, 9.5), capsule(x, z, -13, 3, -14.5, 7, 7), 7), capsule(x, z, 13, 3, 14.5, 7, 7), 7)
/** A star, one arm for each project. */
export const ARMS = [
  { turn: -40, length: 16 },
  { turn: 48, length: 14 },
  { turn: 140, length: 11 },
  { turn: -138, length: 11 },
].map(({ turn, length }) => ({ x: Math.sin((turn * Math.PI) / 180) * length, z: -Math.cos((turn * Math.PI) / 180) * length }))
const commits: Shape = (x, z) => ARMS.reduce((d, p) => join(d, capsule(x, z, p.x * 0.4, p.z * 0.4, p.x, p.z, 4.6), 5), len(x, z) - 6.5)

/** Where a line from the middle meets the coast. All three shapes meet it once in every direction. */
export function shoreOf(shape: Shape, angle: number) {
  const [s, c] = [Math.sin(angle), -Math.cos(angle)]
  let [lo, hi] = [0, 34]
  for (let k = 0; k < 24; k++) {
    const m = (lo + hi) / 2
    if (shape(s * m, c * m) < 0) lo = m
    else hi = m
  }
  return lo
}

const isle = (id: IsleId, name: string, x: number, z: number, shape: Shape, moor: number): Isle => ({ id, name, x, z, shore: (a) => shoreOf(shape, a), moor })

export const ISLES: readonly Isle[] = [
  isle("phone", "Phone Island", -186, -190, phone, 2.2),
  isle("arcade", "Arcade Island", 184, -196, arcade, 3.6),
  isle("commits", "Commit Island", 140, 112, commits, 5.2),
]

/** The coast as points on the ground, `out` units off the waterline. */
export function outline(isle: Pick<Isle, "x" | "z" | "shore">, out = 0, steps = 96): Vec2[] {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    const r = isle.shore(a) + out
    return [isle.x + Math.sin(a) * r, isle.z - Math.cos(a) * r]
  })
}
