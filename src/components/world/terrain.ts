/**
 * Ground shape and colour for the island. Pure functions, shared by the mesh
 * builder and the character so feet always land on the grass.
 */
import { BIOMES, ISLAND_RADIUS, type Biome } from "@/lib/world"

export { PALETTE } from "./palette"
/** The scenery is the same on every visit. */
export { seeded as rng } from "@/lib/random"

export const smooth = (e0: number, e1: number, x: number) => {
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

/** The ground round the plaza, before any shore: 0 is its general level. */
export function innerHeight(x: number, z: number, pads: Pad[] = []): number {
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
  return h
}

/** Round over an edge and drop under the water: 0 is inland, 1 is where the sea floor starts. */
export const shoreOff = (h: number, edge: number) => h * (1 - edge) - edge * edge * 1.6 + (1 - edge) * 0.05

/**
 * Height of the small island the places were planted on, with sea all round it. The scenery round them and
 * the paper map still go by it. The ground the world draws and walks on is `landAt`, in land.ts.
 */
export function heightAt(x: number, z: number, pads: Pad[] = []): number {
  return shoreOff(innerHeight(x, z, pads), smooth(ISLAND_RADIUS - 4, ISLAND_RADIUS + 1.5, Math.hypot(x, z)))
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
