/**
 * Ground shape and colour for the island. Pure functions, shared by the mesh
 * builder and the character so feet always land on the grass.
 */
import { BIOMES, ISLAND_RADIUS, type Biome } from "@/lib/world"

export { PALETTE } from "./palette"

/** Small deterministic RNG so the scenery is the same on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** Weight of each biome at a point, summing to 1, blended softly across sector edges. */
export function biomeWeights(x: number, z: number): Record<Biome, number> {
  const a = Math.atan2(x, -z)
  const r = Math.hypot(x, z)
  const raw = {} as Record<Biome, number>
  let sum = 0
  for (const [b, { center, spread }] of Object.entries(BIOMES) as [Biome, (typeof BIOMES)[Biome]][]) {
    const d = Math.abs(Math.atan2(Math.sin(a - center), Math.cos(a - center)))
    const w = Math.pow(Math.max(0, 1 - d / (spread * 0.95)), 2) + 1e-4
    raw[b] = w
    sum += w
  }
  // The landing spot is a meadow clearing.
  const centre = 1 - smooth(3, 7, r)
  for (const b of Object.keys(raw) as Biome[]) raw[b] = (raw[b] / sum) * (1 - centre) + (b === "meadow" ? centre : 0)
  return raw
}

/** Flat pads under places and the landing spot, so props sit level. */
export type Pad = { x: number; z: number; r: number }

/** Island height at a point. 0 is the general ground level; it falls into the sea past the shore. */
export function heightAt(x: number, z: number, pads: Pad[] = []): number {
  const r = Math.hypot(x, z)
  const w = biomeWeights(x, z)
  // Gentle meadow hills, dune ripples on the mesa, flat beach on the coast.
  const hills = (Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.18 - 0.7) + Math.sin((x + z) * 0.11)) * 0.32
  const dunes = Math.sin(x * 0.42 + Math.sin(z * 0.25) * 1.6) * 0.28 + Math.sin(z * 0.17 + 2) * 0.22
  // Inland ground never dips under the sea (no accidental ponds on the paths).
  let h = Math.max(-0.12, hills * w.meadow + dunes * w.mesa + hills * 0.25 * w.coast)
  // Flatten near the middle and under every place.
  h *= smooth(2.5, 6, r)
  for (const p of pads) h *= smooth(p.r, p.r + 2.2, Math.hypot(x - p.x, z - p.z))
  // Shore: the island edge rounds over and drops under the water.
  const edge = smooth(ISLAND_RADIUS - 4, ISLAND_RADIUS + 1.5, r)
  return h * (1 - edge) - edge * edge * 1.6 + (1 - edge) * 0.05
}

/** The sea's surface height. The ground is under water wherever heightAt is below it. */
export const SEA_LEVEL = -0.35

/** Bisection steps for shoreRadius: 22 halvings of a 10-unit bracket is far below a pixel. */
const SHORE_STEPS = 22

/**
 * Distance from the centre to the waterline along a direction (angle 0 is -z,
 * clockwise seen from above). Shared by the surf and the minimap, so both
 * follow the island's real coastline.
 */
export function shoreRadius(angle: number, pads: Pad[] = []) {
  const sx = Math.sin(angle)
  const sz = -Math.cos(angle)
  let lo = ISLAND_RADIUS - 6
  let hi = ISLAND_RADIUS + 4
  for (let k = 0; k < SHORE_STEPS; k++) {
    const mid = (lo + hi) / 2
    if (heightAt(sx * mid, sz * mid, pads) > SEA_LEVEL) lo = mid
    else hi = mid
  }
  return lo
}

/** How sandy the ground is near the shore (0 inland, 1 on the beach). */
export function beachAt(x: number, z: number) {
  return smooth(ISLAND_RADIUS - 4.5, ISLAND_RADIUS - 2, Math.hypot(x, z))
}
