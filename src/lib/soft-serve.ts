/**
 * Soft serve that coils by itself. Nothing here says "loop": a thick rope that falls far enough buckles
 * where it lands, the way honey does, and the bend at its foot follows the published rule for such ropes
 * (P.-T. Brun, B. Audoly, N. Ribe, T. Eaves and J. Lister, "Liquid ropes", Physical Review Letters 114, 2015).
 * The farther it falls, the wider it swings. As the pile grows the fall gets shorter, so the swirl narrows
 * to a point without being told to. Pure numbers; toys/swirl.ts draws them.
 */

/** The rope as it is laid, how far apart its points are, and how much of it fills a cone. */
export const ROPE = { radius: 0.09, step: 0.055, length: 5.6 }
/** The cone: how wide its mouth is and how deep it goes. */
export const CONE = { mouth: 0.34, depth: 0.86 }
/** How high the nozzle can be above the mouth, and where it waits. */
export const NOZZLE = { low: 0.42, rest: 1.25, high: 1.6 }
/** How far the cone slides either way. */
export const SLIDE = 0.24

/** How fast the rope comes, and how fast the lever moves things, in units a second. */
const FLOW = 1.6
const PACE = { cone: 0.9, nozzle: 1.8 }
/** A rope that falls less than this lands without buckling. */
const BUCKLES = 0.42
/** How wide it swings for each unit it falls beyond that. */
const SWING = 0.2
/** From the paper: how strongly the rope's foot is pulled back under the nozzle. */
const PULL = 0.715
/** With no swing to spread it, the rope swells into a lump this thick. */
const LUMP = 0.18
/** Rope still in the air when the lever is let go: it lands thinner and thinner, and makes the tip. */
const TAIL = 0.42
/** How closely soft ropes nestle, as a share of their two radii. */
const NESTLE = 0.86
const FALL = { start: 1.5, gravity: 9 }
/** The pile never gets nearer to the nozzle than this. */
const CLOSEST = 0.2
const SUBSTEP = 1 / 240

/** A point of rope on the cone, from the middle of the cone's mouth, with its thickness. */
export type Laid = { x: number; y: number; z: number; r: number }

export type Lever = { held: boolean; /** Where the cone should be, -1 to 1. */ x: number; /** And the nozzle, above the mouth. */ height: number }

export type Swirl = {
  laid: Laid[]
  cone: number
  nozzle: number
  /** Where the rope touches down, from under the nozzle, and the way it is heading there. */
  foot: [x: number, z: number]
  way: number
  top: number
  /** How much has come out since the last point was laid, and in all. */
  since: number
  used: number
  /** none: nothing in the air. falling: on its way to the cone. pouring: landing. ending: the lever is up and the rest is landing. */
  rope: "none" | "falling" | "pouring" | "ending"
  /** How far its front end has fallen, or how much of the tail is still to land. */
  left: number
  speed: number
}

export const emptyCone = (): Swirl => ({ laid: [], cone: 0, nozzle: NOZZLE.rest, foot: [0, 0], way: 0, top: 0, since: 0, used: 0, rope: "none", left: 0, speed: 0 })

export const isFull = (s: Swirl) => s.used >= ROPE.length

const toward = (from: number, to: number, most: number) => from + Math.max(-most, Math.min(most, to - from))
const ramp = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)))

/** It never lands dead centre. From exactly there, a perfect rope would have no reason to turn one way or the other. */
const NUDGE = 0.02

/** The height a rope of radius `r` comes to rest at: on the cone, over its edge, or on the rope already there. */
export function restsAt(laid: readonly Laid[], x: number, z: number, r: number) {
  const out = Math.hypot(x, z) - CONE.mouth
  let y = r + (out > 0 ? out * -1.4 : 0)
  // The last few points are the rope's own bend, not something it lies on.
  const older = laid.length - Math.ceil((r * 2.2) / ROPE.step)
  for (let i = 0; i < older; i++) {
    const p = laid[i]
    const near = (r + p.r) * NESTLE
    const gap = near * near - (p.x - x) ** 2 - (p.z - z) ** 2
    if (gap > 0) y = Math.max(y, p.y + Math.sqrt(gap))
  }
  return y
}

/** Move everything on by `dt` seconds. Changes `s`. */
export function pour(s: Swirl, lever: Lever, dt: number) {
  for (let left = dt; left > 1e-6; left -= SUBSTEP) substep(s, lever, Math.min(SUBSTEP, left))
}

function substep(s: Swirl, lever: Lever, dt: number) {
  const before = s.cone
  s.cone = toward(s.cone, lever.x * SLIDE, PACE.cone * dt)
  s.nozzle = toward(s.nozzle, lever.height, PACE.nozzle * dt)
  const slid = s.cone - before
  const flowing = lever.held && !isFull(s)

  if (s.rope === "none") {
    if (!flowing) return
    Object.assign(s, { rope: "falling", left: 0, speed: FALL.start, foot: [NUDGE, 0], way: Math.PI / 2, since: 0, top: restsAt(s.laid, -s.cone, 0, ROPE.radius) })
  }
  if (s.rope === "falling") {
    s.speed += FALL.gravity * dt
    s.left += s.speed * dt
    s.top = restsAt(s.laid, -s.cone, 0, ROPE.radius)
    if (s.left < s.nozzle - s.top) return
    s.rope = "pouring"
    // A strand starts and ends as thin as a hair, so each is a shape of its own.
    s.laid.push({ x: -s.cone, y: s.top, z: 0, r: 0 })
  }
  if (s.rope === "pouring" && !flowing) Object.assign(s, { rope: "ending", left: TAIL })

  const fall = s.nozzle - s.top
  // The pile has reached the nozzle: nothing more fits until it is raised.
  if (fall < CLOSEST && s.rope === "pouring") return

  const ending = s.rope === "ending" ? s.left / TAIL : 1
  const swing = Math.max(0, SWING * (fall - BUCKLES)) * ending
  const spread = ramp(0.01, 0.08, swing)
  const thick = LUMP + (ROPE.radius - LUMP) * spread
  // The same amount comes out however thick it lands.
  const laying = FLOW * (ROPE.radius / thick) ** 2 * dt
  s.used += FLOW * dt

  let [x, z] = s.foot
  if (swing > 0.01) {
    const out = Math.hypot(x, z)
    const reach = Math.min(3, out / swing)
    const lean = s.way - Math.atan2(z, x)
    const c = PULL * Math.cos(lean)
    s.way += (Math.sqrt(reach) / swing) * (1 + ((PULL * c) / (1 - c)) * reach) * Math.sin(lean) * laying * spread
  } else {
    x *= 1 - 10 * dt
    z *= 1 - 10 * dt
  }
  const across = laying * spread
  x += Math.cos(s.way) * across + slid
  z += Math.sin(s.way) * across
  s.foot = [x, z]

  // What doesn't go sideways goes up.
  const rise = laying * (1 - spread)
  const moved = across + Math.abs(slid)
  const radius = Math.max(0.012, thick * Math.sqrt(ending))
  const rest = restsAt(s.laid, x - s.cone, z, radius)
  s.top += rest > s.top ? Math.min(rest - s.top, moved * 1.3 + rise) : rise - Math.min(s.top - rest, moved * 0.6)

  if (s.rope === "ending") s.left -= FLOW * dt
  s.since += laying
  const over = s.rope === "ending" && s.left <= 0
  if (s.since < ROPE.step && !over) return
  s.since = 0
  s.laid.push({ x: x - s.cone, y: s.top, z, r: over ? 0 : radius })
  if (over) s.rope = "none"
}
