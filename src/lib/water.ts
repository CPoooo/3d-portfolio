/**
 * The explorer in the sea (spec 41), as pure functions. The ground runs on under the water: the
 * explorer wades until it is out of their depth, and floats from there. Nothing here imports three.js.
 */
import { inland, keepNear } from "./coast"
import type { Vec2 } from "./walk"

/** How far under the surface the feet hang when the explorer floats: the water is up to their chest. */
export const FLOAT_DEPTH = 1.15
/** From this share of the way to floating, a walk turns into a swim. */
export const SWIM_FROM = 0.85
/** How much of their pace the explorer loses out of their depth. */
const WATER_DRAG = 0.28

/** The sea has no wall. This far from the shore a current builds up against whoever swims out... */
export const OPEN_SEA = 9
/** ...and here it is as strong as they are. */
export const SWIM_OUT = 17

/** The height the feet are at: on the ground, or hanging from the surface where the ground is too deep. */
export const feetAt = (ground: number, sea: number) => Math.max(ground, sea - FLOAT_DEPTH)

/** How deep in the water the explorer is: 0 dry, 1 floating. */
export const wetness = (ground: number, sea: number) => Math.min(1, Math.max(0, (sea - ground) / FLOAT_DEPTH))

/** Share of the usual pace left at this depth. The first ankle-deep steps cost nothing worth noticing. */
export const waterPace = (wet: number) => 1 - WATER_DRAG * wet

/** One step through the open sea: any part of it that leads away from the island shrinks to nothing at SWIM_OUT. */
export function againstCurrent(from: Vec2, to: Vec2): Vec2 {
  const is = -inland(to)
  if (is <= OPEN_SEA) return to
  const was = Math.max(-inland(from), OPEN_SEA)
  if (is <= was) return keepNear(to, SWIM_OUT)
  return keepNear(to, Math.min(SWIM_OUT, was + (is - was) * Math.max(0, (SWIM_OUT - is) / (SWIM_OUT - OPEN_SEA))))
}
