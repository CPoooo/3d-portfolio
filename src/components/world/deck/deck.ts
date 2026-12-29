/**
 * The deck: at anchor the hull's sides fold down into a floor you can walk on,
 * and what was packed away stands up like a pop-up book. All of it as pure
 * numbers, in the boat's own measures: +z is the bow, +x is port, y = 0 is the
 * waterline. No three.js.
 */
import type { Vec2 } from "@/lib/walk"
import type { Float } from "../boat/boat"
import { DECK, SEAT } from "../boat/hull"

export type Vec3 = [number, number, number]

/** Seconds to fold out, and to pack up again. */
export const FOLD_SECONDS = { out: 1.5, away: 0.8 } as const

/** Top of the floor. */
export const FLOOR = 0.36

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}
/** Past the end and back, the way a pop-up settles. */
const spring = (x: number) => {
  const t = clamp01(x) - 1
  return 1 + 2.4 * t * t * t + 1.4 * t * t
}
const between = (k: number, from: number, to: number) => (k - from) / (to - from)

/* -------------------------------------------------------------------- plan */

/** Where the two wings hinge, and the ends they run between. */
export const HINGE = 1.03
export const WING = { aft: -2.35, fore: 2 } as const
export const FLAP = { hinge: -2.42, long: 1.5 } as const
const SCALLOP = 0.09

const across = (z: number) => clamp01((WING.fore - z) / (WING.fore - WING.aft))

/** How far a wing reaches out from its hinge at a place along the boat. */
export function wingReach(z: number) {
  return 2.2 * Math.pow(Math.sin(Math.PI * (0.16 + 0.72 * across(z))), 0.55)
}
/** Its cut edge, in waves, is a little further in or out. */
export const scallop = (z: number) => SCALLOP * Math.cos(across(z) * Math.PI * 2 * 7)

/** Room kept between the explorer's middle and the edge. */
const EDGE = 0.32

/** Half the width there is to stand on. Negative where there is no floor. */
export function room(z: number) {
  if (z > WING.fore) return 1 - Math.max(0, z - 1.9) * 0.62 - EDGE
  if (z >= WING.aft) return HINGE + wingReach(z) - EDGE - SCALLOP
  if (z >= FLAP.hinge - FLAP.long + EDGE) return 0.95 - (FLAP.hinge - z) * 0.1 - EDGE
  return -1
}

export const onFloor = ([x, z]: Vec2) => Math.abs(x) <= room(z)

type Thing = { at: Vec2; radius: number }

/** A step across the deck: round whatever stands on it, along the edge and never over it. */
export function stepOnDeck(from: Vec2, step: Vec2, things: readonly Thing[]): Vec2 {
  const [x, z] = [from[0] + step[0], from[1] + step[1]]
  let to: Vec2 = [x, z]
  for (const { at, radius } of things) {
    const [dx, dz] = [to[0] - at[0], to[1] - at[1]]
    const d = Math.hypot(dx, dz)
    if (d >= radius) continue
    to = d > 1e-6 ? [at[0] + (dx / d) * radius, at[1] + (dz / d) * radius] : [at[0], at[1] + radius]
  }
  if (onFloor(to)) return to
  // Slide along the edge, or stay.
  const inward: Vec2 = [Math.sign(to[0]) * Math.max(0, room(to[1])), to[1]]
  const reach = Math.hypot(...step) * 1.5
  for (const p of [inward, [to[0], from[1]], [from[0], to[1]]] as Vec2[]) {
    if (onFloor(p) && Math.hypot(p[0] - from[0], p[1] - from[1]) <= reach && things.every((t) => Math.hypot(p[0] - t.at[0], p[1] - t.at[1]) >= t.radius - 1e-6)) return p
  }
  return from
}

/* ---------------------------------------------------------------- stations */

export type StationId = "spyglass" | "table" | "rod" | "music" | "chair"
export type Station = Thing & {
  id: StationId
  turn: number
  /** Where to stand to use it. */
  stand: Vec2
}

const BODY = 0.4
export const STATIONS: readonly Station[] = [
  { id: "spyglass", at: [0, 2.3], turn: 0, radius: 0.3 + BODY, stand: [0, 1.55] },
  { id: "table", at: [2.05, 0.5], turn: 0.25, radius: 0.6 + BODY, stand: [0.98, 0.55] },
  { id: "rod", at: [2.35, -1.35], turn: 0.35, radius: 0.25 + BODY, stand: [1.65, -1.35] },
  { id: "music", at: [-2.3, 0.75], turn: 0.9, radius: 0.42 + BODY, stand: [-1.4, 0.65] },
  { id: "chair", at: [-1.95, -1.1], turn: 0.5, radius: 0.55 + BODY, stand: [-0.92, -1.15] },
]

/** The things you walk round: the stations and the mast. */
export const THINGS: readonly Thing[] = [...STATIONS, { at: [0, 0.95], radius: 0.1 + BODY }]

/** Close enough to use, measured from where you'd stand. */
const NEAR = 0.72

export function stationNear([x, z]: Vec2): Station | null {
  let best: Station | null = null
  let least: number = NEAR
  for (const s of STATIONS) {
    const d = Math.hypot(x - s.stand[0], z - s.stand[1])
    if (d < least) [best, least] = [s, d]
  }
  return best
}

/** Where you lie back in the chair. */
export const SEATED = { at: [-1.93, -1.18] as Vec2, up: FLOOR + 0.12, lean: -0.5 } as const

/* -------------------------------------------------------------------- fold */

/** Folds in each wing, like an accordion. */
export const PLEATS = 4
const FOLDED = (Math.PI / 180) * 86

/**
 * A place on a wing part way through folding out: `out` from the hinge along
 * the paper, `reach` the wing's width there, `up` off its underside. Packed, it
 * stands in pleats against the hull. They open from the hull outward.
 */
export function pleated(out: number, reach: number, up: number, k: number): Vec2 {
  const size = reach / PLEATS
  let [x, y] = [HINGE, FLOOR - 0.06]
  let left = out
  for (let i = 0; ; i++) {
    // In pairs, up and down again, so no fold ever dips into the sea.
    const later = Math.floor(i / 2) * 0.14
    const open = smooth(between(k, 0.12 + later, 0.45 + later))
    const a = (i % 2 ? -1 : 1) * FOLDED * (1 - open)
    const run = i === PLEATS - 1 ? left : Math.min(left, size)
    x += Math.cos(a) * run
    y += Math.sin(a) * run
    left -= run
    if (left <= 1e-9 || i === PLEATS - 1) return [x - Math.sin(a) * up, y + Math.cos(a) * up]
  }
}

/** How far each piece has got, for the picture. */
export const stages = {
  /** The hull's sides coming down to the floor. */
  sides: (k: number) => smooth(between(k, 0.02, 0.24)),
  /** The step at the stern, hinged at the water. */
  flap: (k: number) => smooth(between(k, 0.18, 0.5)),
  /** The sail pulled out flat for shade. */
  canopy: (k: number) => smooth(between(k, 0.4, 0.8)),
  /** Things standing up, one after the other. */
  popUp: (k: number, i: number) => {
    const t = between(k, 0.48 + i * 0.045, 0.72 + i * 0.045)
    return t <= 0 ? 0 : spring(t)
  },
}

/** The deck as one sheet, for the paper plane to fold up (see travel/flight.ts). */
export function deckShape(u: number, v: number): Vec3 {
  const z = WING.aft + (WING.fore + 1.2 - WING.aft) * u
  const reach = z > WING.fore ? Math.max(0.05, 1 - (z - WING.fore) * 0.8) : HINGE + wingReach(z)
  return [v * reach, FLOOR - 0.03, z]
}

/* -------------------------------------------------------------------- place */

/** From the deck to the world, and back, for a boat lying at `x`, `z`. */
export function toWorld([px, pz]: Vec2, boat: { x: number; z: number; heading: number }): Vec2 {
  const [s, c] = [Math.sin(boat.heading), Math.cos(boat.heading)]
  return [boat.x + px * c + pz * s, boat.z - px * s + pz * c]
}
export function toDeck([x, z]: Vec2, boat: { x: number; z: number; heading: number }): Vec2 {
  const [s, c] = [Math.sin(boat.heading), Math.cos(boat.heading)]
  const [dx, dz] = [x - boat.x, z - boat.z]
  return [dx * c - dz * s, dx * s + dz * c]
}

/** The tiller, where you stand while sailing. */
export const TILLER: Vec2 = [0, SEAT.z]

/** Where the figure is and how high, `k` of the way from the tiller to walking about. */
export function footing(pos: Vec2, k: number): Vec3 {
  const t = smooth(k * 1.4)
  return [TILLER[0] + (pos[0] - TILLER[0]) * t, DECK + (FLOOR - DECK) * t, TILLER[1] + (pos[1] - TILLER[1]) * t]
}

/** Open wide the deck lies almost still, whatever the sea does further out. */
export function steady({ y, pitch, roll }: Float, t: number, k: number): Float {
  const mix = (a: number, b: number) => a + (b - a) * smooth(k)
  return { y: mix(y, Math.sin(t * 1.3) * 0.03), pitch: mix(pitch, Math.sin(t * 0.7) * 0.007), roll: mix(roll, Math.sin(t * 0.9) * 0.01) }
}

/* ------------------------------------------------------------------ canopy */

export const CANOPY = { up: 2.95, half: 1.75, aft: -1.85, fore: 1.65 } as const
/** Top of the explorer's head above the floor. */
const HEAD = 1.9

/** Does the shade hide the explorer from a camera at `eye`? All in the deck's measures. */
export function shadeHides([x, z]: Vec2, eye: Vec3) {
  const rise = eye[1] - FLOOR - HEAD * 0.6
  const t = (CANOPY.up - FLOOR - HEAD * 0.6) / rise
  if (rise <= 0 || t >= 1) return false
  const [cx, cz] = [x + (eye[0] - x) * t, z + (eye[2] - z) * t]
  const slack = 0.35
  return Math.abs(cx) < CANOPY.half + slack && cz > CANOPY.aft - slack && cz < CANOPY.fore + slack
}
