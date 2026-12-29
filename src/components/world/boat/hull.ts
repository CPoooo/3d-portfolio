/**
 * The boat's measurements, shared by the picture, the floating and the
 * steering, so what you see is what touches the water. The bow points along
 * +z, port (left) is +x, and y = 0 is the waterline. No three.js.
 */

export const STERN = -2.4
export const BOW = 2.7
/** Half the width at the widest point. */
export const HALF_BEAM = 0.98
/** How far the hull reaches under the waterline. */
export const DRAFT = 0.34
/** The floor you stand on. High enough that no wave ever shows inside the boat. */
export const DECK = 0.28
/** Where the explorer stands, at the tiller. */
export const SEAT = { z: -1.25 } as const
export const MAST = { z: 0.95, top: 4.3 } as const

/** Half the hull's width from the stern (u = 0) to the bow (u = 1): a square stern, a full middle, a sharp nose. */
export function halfWidth(u: number) {
  const fill = 0.7 + 0.3 * Math.sin(Math.min(1, u / 0.42) * (Math.PI / 2))
  return HALF_BEAM * fill * Math.pow(Math.max(0, 1 - Math.pow(u, 3)), 0.8)
}

/** Height of the top edge: a dip amidships, a small lift at the stern and a proud bow. */
export function sheer(u: number) {
  const aft = Math.max(0, 0.4 - u) / 0.4
  const fore = Math.max(0, u - 0.4) / 0.6
  return 0.62 + 0.14 * aft * aft + 0.62 * fore * fore
}

/** Distance along the boat for u. */
export function along(u: number) {
  return STERN + (BOW - STERN) * u
}

/** The hull as two circles, for keeping off the beach: distance from the middle along the boat, and radius. */
export const BUMPERS = [
  { at: 1.5, radius: 0.9 },
  { at: -1.5, radius: 0.95 },
] as const

/** The hull as a sheet waiting to fold (see travel/flight.ts): `u` runs from stern to bow, `v` from the keel up and over the side. */
export function hullShape(u: number, v: number): [number, number, number] {
  const w = halfWidth(Math.min(u, 0.995))
  // The inner part is the floor, the rest climbs the side.
  if (v < 0.3) return [(v / 0.3) * w * 0.8, DECK - 0.02, along(u)]
  const t = (v - 0.3) / 0.7
  return [w * (0.8 + 0.28 * Math.sqrt(t)), DECK - 0.02 + (sheer(u) - DECK) * t, along(u)]
}
