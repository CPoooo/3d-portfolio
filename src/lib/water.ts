/**
 * The explorer in the sea (spec 41), as pure functions. The ground runs on under the water: the
 * explorer wades until it is out of their depth, and floats from there. Nothing here imports three.js.
 */
import { clampToIsland, len, type Vec2 } from "./walk"

/** How far under the surface the feet hang when the explorer floats: the water is up to their chest. */
export const FLOAT_DEPTH = 1.15
/** From this share of the way to floating, a walk turns into a swim. */
export const SWIM_FROM = 0.85
/** How much of their pace the explorer loses out of their depth. */
const WATER_DRAG = 0.28

/** The sea has no wall, and swimming is for its pale edge. Past here a current sets in that brings a swimmer back... */
export const OPEN_SEA = 27
/** ...and nobody gets further out than this. */
export const SWIM_RADIUS = 32
/** Speed of that current at SWIM_RADIUS. */
const TIDE = 2.4

/** The height the feet are at: on the ground, or hanging from the surface where the ground is too deep. */
export const feetAt = (ground: number, sea: number) => Math.max(ground, sea - FLOAT_DEPTH)

/** How deep in the water the explorer is: 0 dry, 1 floating. */
export const wetness = (ground: number, sea: number) => Math.min(1, Math.max(0, (sea - ground) / FLOAT_DEPTH))

/** Share of the usual pace left at this depth. The first ankle-deep steps cost nothing worth noticing. */
export const waterPace = (wet: number) => 1 - WATER_DRAG * wet

/** One step through the open sea: any part of it that leads away from the island shrinks to nothing at SWIM_RADIUS. */
export function againstCurrent(from: Vec2, to: Vec2): Vec2 {
  const [was, is] = [len(from), len(to)]
  if (is <= OPEN_SEA || is <= was) return clampToIsland(to, SWIM_RADIUS)
  const held = Math.max(was, OPEN_SEA) + (is - Math.max(was, OPEN_SEA)) * Math.max(0, (SWIM_RADIUS - is) / (SWIM_RADIUS - OPEN_SEA))
  return clampToIsland(to, Math.min(SWIM_RADIUS, held))
}

/** The current at a point, toward the land. Null in the shallows, where there is none. */
export function tide(at: Vec2): Vec2 | null {
  const r = len(at)
  const far = (r - OPEN_SEA) / (SWIM_RADIUS - OPEN_SEA)
  if (far <= 0) return null
  const pull = (TIDE * far * far) / r
  return [-at[0] * pull, -at[1] * pull]
}

/**
 * Where a hand is in the water, from the middle of the body: out to the side, up it and in front of it.
 * Treading water it sculls beside the chest. At full pace it reaches ahead over the water and pulls back under it.
 */
export function swimHand(phase: number, speed: number): [out: number, up: number, ahead: number] {
  const still = [0.58, 0.98 + Math.sin(phase * 0.9) * 0.05, 0.26 + Math.cos(phase * 0.9) * 0.1]
  const crawl = [0.36, 1.2 + Math.cos(phase) * 0.55, -0.12 + Math.sin(phase) * 0.36]
  const mix = (i: number) => still[i] + (crawl[i] - still[i]) * speed
  return [mix(0), mix(1), mix(2)]
}
