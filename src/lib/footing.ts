/**
 * Walking on ground that goes up and down (spec 42): what is a slope, what is a wall, and what is a drop.
 * Pure numbers. Nothing here imports three.js.
 */
import type { Vec2 } from "./walk"

/** Height of whatever the feet would stand on at a point. */
export type Floor = (x: number, z: number) => number

/** Ground that climbs faster than this for each step along it is a wall. */
export const TOO_STEEP = 1.7
/** Ground that falls away faster than this leaves the feet in the air. */
const DROPS_AWAY = 1.7
/** A lip this high never stops anyone, however short the step. */
const LIP = 0.03
/** Feet in the air that are this far below a ledge still catch it. */
export const CATCH = 0.45
/** How far apart the ground is felt for which way a wall runs. */
const FEEL = 0.25

export type Footing = { pos: Vec2; /** Height of the feet above the ground there. */ y: number; walled: boolean }

/**
 * One step from `from` to `to`, with the feet `y` above the ground. A wall turns it along itself, or stops
 * it. A ledge leaves the feet where they were, in the air.
 */
export function footing(from: Vec2, to: Vec2, y: number, floor: Floor): Footing {
  const feet = floor(...from) + y
  const lands = (at: Vec2) => {
    const run = Math.hypot(at[0] - from[0], at[1] - from[1])
    const above = feet - floor(...at)
    if (y > 0) return above >= 0 ? above : -above <= CATCH ? 0 : null
    if (-above > run * TOO_STEEP + Math.min(LIP, run * 0.2)) return null
    return above > run * DROPS_AWAY + LIP ? above : 0
  }
  const straight = lands(to)
  if (straight !== null) return { pos: to, y: straight, walled: false }

  // Along the wall: the part of the step that doesn't climb.
  const [x, z] = to
  const gx = floor(x + FEEL, z) - floor(x - FEEL, z)
  const gz = floor(x, z + FEEL) - floor(x, z - FEEL)
  const steep = Math.hypot(gx, gz)
  if (steep > 1e-6) {
    const [ax, az] = [-gz / steep, gx / steep]
    const share = (to[0] - from[0]) * ax + (to[1] - from[1]) * az
    const beside: Vec2 = [from[0] + ax * share, from[1] + az * share]
    const slid = lands(beside)
    if (slid !== null) return { pos: beside, y: slid, walled: true }
  }
  return { pos: from, y, walled: true }
}
