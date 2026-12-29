/**
 * The minimap's geometry, as pure functions (spec 18).
 *
 * The map is north-up and matches the game camera, which always looks toward
 * -z: world +x is map right, world +z is map down. A map point is [px, py] in
 * a square SVG viewBox of side `size`. Nothing here imports three.js or React.
 */
import { LAND_EXTENT, LAND_MIDDLE } from "./coast"
import { ISLAND_RADIUS } from "./world"
import type { Vec2 } from "./walk"

/** World units from the map's centre to its edge: the island plus a strip of sea. */
export const MAP_EXTENT = ISLAND_RADIUS + 3

/** Default viewBox side. The SVG scales it to whatever size it is drawn at. */
export const MAP_SIZE = 100

/** Coastline samples: enough for a smooth outline, few enough to draw cheaply. */
export const COAST_SAMPLES = 96

/** World ground point to map point. */
export function toMap([x, z]: Vec2, size = MAP_SIZE, extent = MAP_EXTENT): Vec2 {
  const scale = size / (2 * extent)
  return [size / 2 + x * scale, size / 2 + z * scale]
}

/** How far from the map's edge its arrow stays. */
const ARROW_ROOM = 6

/** A map point, held on the round map: out at sea the arrow waits at its edge, still pointing the right way. */
export function onMap([px, py]: Vec2, size = MAP_SIZE): Vec2 {
  const [x, y] = [px - size / 2, py - size / 2]
  const k = Math.min(1, (size / 2 - ARROW_ROOM) / (Math.hypot(x, y) || 1))
  return [size / 2 + x * k, size / 2 + y * k]
}

/** Map point to world ground point (the inverse of toMap). */
export function fromMap([px, py]: Vec2, size = MAP_SIZE, extent = MAP_EXTENT): Vec2 {
  const scale = (2 * extent) / size
  return [(px - size / 2) * scale, (py - size / 2) * scale]
}

/**
 * SVG rotation, in degrees clockwise, that turns an up-pointing arrow to face
 * the explorer's heading. Heading follows the character: it faces
 * [sin(heading), cos(heading)] on the ground.
 */
export function headingToDegrees(heading: number) {
  const deg = 180 - (heading * 180) / Math.PI
  return ((deg % 360) + 360) % 360
}

/**
 * Shore points around the island, one per sample angle. `shoreRadius` is the
 * terrain's own waterline finder, so the map's coastline is the island's real
 * one rather than a circle.
 */
export function coastline(shoreRadius: (angle: number) => number, samples = COAST_SAMPLES): Vec2[] {
  return Array.from({ length: samples }, (_, i) => {
    const a = (i / samples) * Math.PI * 2
    const r = shoreRadius(a)
    return [Math.sin(a) * r, -Math.cos(a) * r] as Vec2
  })
}

/** A closed SVG path through map points, with values rounded so the markup stays small. */
export function pathFrom(points: Vec2[]) {
  if (!points.length) return ""
  const f = (n: number) => Math.round(n * 10) / 10
  return points.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + "Z"
}

/** How close, in world units, a tap on the big map must land to a place to count as picking it. */
export const PICK_RADIUS = 3.2

/** The place nearest a tapped ground point, if one is within `radius`; otherwise null (walk to the spot). */
export function pickAt<T extends { position: Vec2 }>(point: Vec2, places: T[], radius = PICK_RADIUS): T | null {
  let best: T | null = null
  let bestD = radius
  for (const p of places) {
    const d = Math.hypot(p.position[0] - point[0], p.position[1] - point[1])
    if (d <= bestD) {
      best = p
      bestD = d
    }
  }
  return best
}

/** Side of the ground image, in cells. The browser smooths it when scaling up, so it stays soft. */
export const GROUND_CELLS = 64

/** Mix "#rrggbb" colours by weight (weights need not sum to 1). Returns [r, g, b] in 0..255. */
export function mixColours(stops: { colour: string; weight: number }[]): [number, number, number] {
  let r = 0
  let g = 0
  let b = 0
  let sum = 0
  for (const { colour, weight } of stops) {
    if (weight <= 0) continue
    const n = parseInt(colour.slice(1), 16)
    r += ((n >> 16) & 255) * weight
    g += ((n >> 8) & 255) * weight
    b += (n & 255) * weight
    sum += weight
  }
  if (!sum) return [0, 0, 0]
  return [Math.round(r / sum), Math.round(g / sum), Math.round(b / sum)]
}

/**
 * The island's ground colours as RGBA pixels, `cells` across, north-up like
 * the map. `colourAt` gives the colour for a world point, or null for sea
 * (left transparent).
 */
export function groundPixels(colourAt: (x: number, z: number) => [number, number, number] | null, cells = GROUND_CELLS) {
  const px = new Uint8ClampedArray(cells * cells * 4)
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const [x, z] = fromMap([((i + 0.5) / cells) * MAP_SIZE, ((j + 0.5) / cells) * MAP_SIZE])
      const c = colourAt(x, z)
      if (!c) continue
      const k = (j * cells + i) * 4
      px[k] = c[0]
      px[k + 1] = c[1]
      px[k + 2] = c[2]
      px[k + 3] = 255
    }
  return px
}

/* ------------------------------------------------------------- two maps (spec 42) */

/** A square of the world to draw: its middle, and how far it reaches from there. */
export type MapFrame = { middle: Vec2; reach: number }

/** The plaza and the places round it, as the map has always shown them, and the whole of the big land. */
export const PLAZA_MAP: MapFrame = { middle: [0, 0], reach: MAP_EXTENT }
export const LAND_MAP: MapFrame = { middle: LAND_MIDDLE, reach: LAND_EXTENT }

/** The corner map changes over once the explorer is this far from the plaza, and back a little nearer, so it never flickers. */
const LEAVES = 27
const RETURNS = 22
export const farOut = (pos: Vec2, was: boolean) => Math.hypot(...pos) > (was ? RETURNS : LEAVES)

export const toFrame = ([x, z]: Vec2, { middle, reach }: MapFrame) => toMap([x - middle[0], z - middle[1]], MAP_SIZE, reach)
export function fromFrame(p: Vec2, { middle, reach }: MapFrame): Vec2 {
  const [x, z] = fromMap(p, MAP_SIZE, reach)
  return [x + middle[0], z + middle[1]]
}
