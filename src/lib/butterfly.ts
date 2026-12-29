/**
 * The butterfly that lands on whoever stands still. It comes from the nearest flower, in that flower's
 * colour, and is gone the moment they move. Pure numbers; toys/butterfly.tsx draws them.
 */
import type { Vec3 } from "./camera"
import { angleDelta, damp, type Vec2 } from "./walk"

export type Flower = { p: Vec3; color?: string }

/** Seconds of standing still before it sets off, and of peace before the next one. */
export const STILL_FOR = 10
export const COOLDOWN = 45
/** How far away a flower can be for one to come from it. */
export const FLOWER_WITHIN = 12
/** Its pace on the way, in units a second, and the least and most time the way takes. */
const PACE = 1.5
const [QUICKEST, SLOWEST] = [3, 8]
/** Seconds from the helmet back to its flower. */
const HOME_IN = 2.6
const BEATS_PER_SECOND = 9
/** On the helmet its wings open and close this often, twice, and then rest half open. */
const BREATH = 1.6
const HALF_OPEN = 0.4
/** Seconds it takes to appear at its flower, and to vanish there. */
const FADE = 0.3

export type Butterfly = {
  phase: "away" | "coming" | "resting" | "leaving"
  /** Seconds in this phase, and how long it lasts. */
  t: number
  lasts: number
  /** How long the explorer has stood still, and how long until one may come again. */
  still: number
  cooldown: number
  /** Its flower, and where it took off from. */
  flower: Vec3
  from: Vec3
  color: string
  pos: Vec3
  heading: number
  /** How far its wings are raised: 0 flat, a quarter turn is closed. */
  wings: number
  size: number
}

export const noButterfly = (): Butterfly => ({
  phase: "away",
  t: 0,
  lasts: 0,
  still: 0,
  cooldown: 0,
  flower: [0, 0, 0],
  from: [0, 0, 0],
  color: "#ffffff",
  pos: [0, 0, 0],
  heading: 0,
  wings: 0,
  size: 0,
})

export function nearestFlower(flowers: readonly Flower[], [x, z]: Vec2, within = FLOWER_WITHIN): Flower | null {
  let best: Flower | null = null
  let nearest = within
  for (const f of flowers) {
    const d = Math.hypot(f.p[0] - x, f.p[2] - z)
    if (d > nearest) continue
    best = f
    nearest = d
  }
  return best
}

export type Host = {
  /** Standing still on dry land, with nothing open. */
  still: boolean
  /** The top of the helmet, and the way the head faces. */
  perch: Vec3
  facing: number
}

/** One frame. `findFlower` is only asked when one may come. */
export function butterflyFrame(b: Butterfly, { still, perch, facing }: Host, findFlower: () => Flower | null, dt: number): Butterfly {
  const n: Butterfly = { ...b, t: b.t + dt, still: still ? b.still + dt : 0, cooldown: Math.max(0, b.cooldown - dt) }
  const begin = (phase: Butterfly["phase"], lasts = 0) => Object.assign(n, { phase, t: 0, lasts, from: n.pos })

  if (n.phase === "away") {
    if (n.still < STILL_FOR || n.cooldown > 0) return n
    const flower = findFlower()
    // None near: look again when they have stood as long somewhere else.
    if (!flower) return { ...n, still: 0 }
    const far = Math.hypot(...flower.p.map((v, i) => v - perch[i]))
    Object.assign(n, { flower: flower.p, pos: flower.p, color: flower.color ?? "#ffffff" })
    begin("coming", Math.min(SLOWEST, Math.max(QUICKEST, far / PACE)))
  }
  if (!still && (n.phase === "coming" || n.phase === "resting")) {
    n.cooldown = COOLDOWN
    begin("leaving", HOME_IN)
  }
  if (n.phase === "coming" && n.t >= n.lasts) begin("resting")
  if (n.phase === "leaving" && n.t >= n.lasts) return { ...n, phase: "away", size: 0 }

  if (n.phase === "resting") {
    const breath = n.t % (BREATH * 3)
    return { ...n, pos: perch, size: 1, wings: HALF_OPEN + (breath < BREATH * 2 ? 0.4 * Math.sin((breath / BREATH) * 2 * Math.PI) : 0), heading: n.heading + angleDelta(n.heading, facing) * damp(8, dt) }
  }

  const coming = n.phase === "coming"
  const u = n.t / n.lasts
  const arch = Math.sin(u * Math.PI)
  // In gently. Out steeply: up first, then away.
  const along = coming ? u * u * (3 - 2 * u) : u ** 1.8
  const [from, to] = [n.from, coming ? perch : n.flower]
  const waver = (a: number, b: number) => arch * (0.5 * Math.sin(n.t * a) + 0.28 * Math.sin(n.t * b + 2))
  const pos: Vec3 = [
    from[0] + (to[0] - from[0]) * along + waver(2.3, 5.1),
    from[1] + (to[1] - from[1]) * along + arch * (coming ? 1 : 1.9) + waver(6.7, 9.1) * 0.35,
    from[2] + (to[2] - from[2]) * along + waver(2.9, 4.3),
  ]
  const way = coming && u > 0.88 ? facing : Math.atan2(pos[0] - n.pos[0], pos[2] - n.pos[2])
  return {
    ...n,
    pos,
    heading: n.heading + angleDelta(n.heading, way) * damp(7, dt),
    wings: 0.5 + 0.85 * Math.sin(n.t * BEATS_PER_SECOND * 2 * Math.PI),
    size: Math.min(1, coming ? n.t / FADE : (n.lasts - n.t) / FADE),
  }
}
