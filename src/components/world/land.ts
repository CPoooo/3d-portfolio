/**
 * The big land (spec 42): one height for every spot on the ground, and what kind of ground it is.
 * Within 20 of the plaza it is the island the places were planted on, to the last bit. Pure, and three.js-free.
 */
import { inland, LAND_MIDDLE } from "@/lib/coast"
import type { Vec2 } from "@/lib/walk"
import type { Biome } from "@/lib/world"
import { biomeWeights, innerHeight, shoreOff, smooth, type Pad } from "./terrain"

/** Up to here the ground is the old island's. From WILD_FULL on it is all new. */
export const HOME_RADIUS = 20
const WILD_FULL = 32

type Line = readonly Vec2[]

/** A curve through points, as short straight pieces. */
function curve(points: Line, pieces = 6): Line {
  const out: Vec2[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]]
    for (let j = 0; j < pieces; j++) {
      const t = j / pieces
      const at = (q: 0 | 1) =>
        0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)
      out.push([at(0), at(1)])
    }
  }
  out.push(points[points.length - 1])
  return out
}

/** From the edge of the plaza's clearing to the foot of the Needle, and the long way round to the cove. */
export const PATH = curve([[-8, -19.5], [-9, -27], [-4, -38], [0, -46.5]])
export const LOOP = curve([[-9, -27], [-20, -25], [-34, -30], [-46, -46], [-50, -66], [-40, -88], [-22, -106], [-13, -119]])
/** The way through the red plateau, from the meadow to the far beach. */
export const CANYON = curve([[22, -16], [34, -26], [36, -40], [50, -46], [52, -62], [42, -72], [46, -90], [60, -104]])
/** The stream, from its spring at the Needle's foot down to the west bay. */
export const STREAM = curve([[-15, -58], [-26, -50], [-36, -40], [-52, -38], [-66, -42], [-84, -40]])

/** How far a point is from a line, how far along it that is (0 to 1), and which way the line runs there. */
export function along(x: number, z: number, line: Line) {
  let best = Infinity
  let at = 0
  let way: Vec2 = [0, 1]
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]
    const [dx, dz] = [line[i][0] - ax, line[i][1] - az]
    const l2 = dx * dx + dz * dz
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2))
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t)
    if (d < best) {
      best = d
      at = (i - 1 + t) / (line.length - 1)
      way = [dx / Math.sqrt(l2), dz / Math.sqrt(l2)]
    }
  }
  return { gap: best, at, way }
}

/* ------------------------------------------------------------- the Needle */

/**
 * The tower in the middle of the land. A walkway winds up its outside, and every turn of it stands inside
 * the one below, so the ground there still has one height for each spot.
 */
export const NEEDLE = {
  at: [0, -64] as Vec2,
  /** Height of the ground it stands on, and of its top. */
  foot: 9.5,
  top: 39,
  turns: 2.75,
  /** Distance from the middle to the middle of the walkway, at the bottom and at the top. */
  wide: 14,
  narrow: 7,
  /** Half the walkway's width. */
  half: 1.27,
} as const

export const NEEDLE_REACH = NEEDLE.wide + NEEDLE.half
const TURN = Math.PI * 2

/** The walkway `t` of the way up: its angle (0 faces the plaza), its distance from the middle, and its height. */
export const walkway = (t: number) => ({
  angle: t * NEEDLE.turns * TURN,
  radius: NEEDLE.wide + (NEEDLE.narrow - NEEDLE.wide) * t,
  height: NEEDLE.foot + (NEEDLE.top - NEEDLE.foot) * t,
})

/** Where on the Needle a point is: how far up the walkway, or 1 for its flat top. Null beside it. */
export function onNeedle(x: number, z: number): number | null {
  const [dx, dz] = [x - NEEDLE.at[0], z - NEEDLE.at[1]]
  const d = Math.hypot(dx, dz)
  if (d > NEEDLE_REACH) return null
  const share = (Math.atan2(dx, dz) / TURN + 1) % 1
  // The highest turn on this side comes first: further in than that is the top.
  for (let k = Math.floor(NEEDLE.turns - share); k >= 0; k--) {
    const t = (k + share) / NEEDLE.turns
    const gap = d - walkway(t).radius
    if (gap < -NEEDLE.half) return 1
    if (gap <= NEEDLE.half) return t
  }
  return null
}

/** Corners of the way up the walkway to a point on the Needle, from its foot or from further down it. Null for a point beside it. */
export function wayUp(from: Vec2, to: Vec2): Vec2[] | null {
  const goal = onNeedle(...to)
  if (goal === null) return null
  const now = onNeedle(...from)
  const start = now ?? 0
  const spot = (t: number, out = 0): Vec2 => {
    const { angle, radius } = walkway(t)
    return [NEEDLE.at[0] + Math.sin(angle) * (radius + out), NEEDLE.at[1] + Math.cos(angle) * (radius + out)]
  }
  // In at its foot from outside, so as not to walk into the side of it. Then close to the wall, past anyone who is slower.
  const way: Vec2[] = now === null ? [spot(0.004, 3.4)] : []
  const step = goal < start ? -0.012 : 0.012
  for (let t = start + step; (goal - t) * step > 0; t += step) way.push(spot(t, -0.75))
  return [...way, to]
}

/* ------------------------------------------------------------- the ground */

/** The pool in the north. Its water reaches the sea between two arms of land, and it has an islet in the middle. */
export const COVE: Vec2 = [0, -128]

const hill = (x: number, z: number, cx: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r))

/** How much of the red plateau is under a point. */
export function plateau(x: number, z: number) {
  const e = Math.hypot((x - 50) / 30, (z + 54) / 46)
  return 1 - smooth(0.86, 1.06, e + 0.05 * Math.sin(x * 0.3) + 0.05 * Math.cos(z * 0.22))
}

/** Hills, plateau, canyon and stream bed, as if there were no sea and no plaza. */
function wild(x: number, z: number) {
  const toNeedle = Math.hypot(x - NEEDLE.at[0], z - NEEDLE.at[1])
  let h = NEEDLE.foot * smooth(39, 16.5, toNeedle)
  h += 7.5 * hill(x, z, -46, -14, 13) + 9.5 * hill(x, z, -60, -62, 14) + 8 * hill(x, z, -36, -88, 13)
  h += 4.6 * hill(x, z, -28, -36, 9) + 5 * hill(x, z, -16, -108, 9) + 6.5 * hill(x, z, 22, -112, 11)
  if (toNeedle > 16.5) h += 0.35 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.18 - 0.7) * smooth(16.5, 22, toNeedle)

  const red = plateau(x, z)
  if (red > 0) {
    const top = 8.6 * red + 0.5 * Math.sin(x * 0.4) * Math.sin(z * 0.31)
    h = h * (1 - red) + Math.max(h * 0.6, top) * red
    h += (0.8 - h) * (1 - smooth(2.6, 4.6, along(x, z, CANYON).gap)) * smooth(0, 0.3, red)
  }
  if (x < -8 && z < -26 && z > -70) {
    const { gap, at } = along(x, z, STREAM)
    if (gap < 9) {
      const bed = streamBed(at)
      const bank = smooth(1.6, 8, gap)
      h = h * bank + (bed + 0.25 - 0.9 * (1 - smooth(0.6, 1.7, gap))) * (1 - bank)
    }
  }
  return h
}

/** Height of the stream's water, from its spring to the sea. */
export const streamBed = (at: number) => 9.2 * (1 - at) ** 1.15 - 0.6 * at
/** Half the stream's width. */
export const STREAM_HALF = 1.5

/** The ground as it was drawn up, the Needle left out. The world stands on `landAt`, which is this in facets. */
export function shapeAt(x: number, z: number, pads: Pad[] = []): number {
  const r = Math.hypot(x, z)
  const d = inland([x, z])
  if (d < -20) return -4.4
  if (r <= HOME_RADIUS && d >= 3) return shoreOff(innerHeight(x, z, pads), 0)
  const far = smooth(HOME_RADIUS, WILD_FULL, r)
  const h = far < 1 ? innerHeight(x, z, pads) * (1 - far) + wild(x, z) * far : wild(x, z)
  let y = shoreOff(h, 1 - smooth(-2.5, 3, d))
  if (z < -100) {
    const [qx, qz] = [x - COVE[0], z - COVE[1]]
    const q = Math.hypot(qx, qz)
    const mouth = qz < 0 ? Math.max(0, 1 - Math.abs(qx - 1.5 * Math.sin(z * 0.2)) / 4.2) : 0
    const pool = Math.max(1 - smooth(9, 15, q), smooth(0, 0.5, mouth))
    y = Math.max(y * (1 - pool) - 1.9 * pool, 0.55 - Math.max(0, q - 2.6) * 0.75)
  }
  // The sea floor goes on down, out of sight.
  return d < -2.5 ? y - (-2.5 - d) * 0.16 : y
}

/* ------------------------------------------------------------- the ground, in facets */

/** Side of one square of the grid, squares along each side, and its corner in the north-west. */
export const FACET = 1.5
export const FACETS = 134
export const CORNER: Vec2 = [LAND_MIDDLE[0] - (FACET * FACETS) / 2, LAND_MIDDLE[1] - (FACET * FACETS) / 2]
const ROW = FACETS + 1

let grid: { pads: Pad[]; heights: Float32Array } | null = null

/** Heights at the corners of every square, row by row. Worked out once: the mesh, the feet, the map and the surf share them. */
export function heights(pads: Pad[] = []) {
  if (grid && (grid.pads === pads || !pads.length)) return grid.heights
  const at = new Float32Array(ROW * ROW)
  for (let j = 0; j < ROW; j++) for (let i = 0; i < ROW; i++) at[j * ROW + i] = shapeAt(CORNER[0] + i * FACET, CORNER[1] + j * FACET, pads)
  // A map drawn before the island exists knows no pads. The next asker, who does, replaces it.
  grid = { pads, heights: at }
  return at
}

/**
 * The height of the ground anywhere, just as it is drawn: feet stand on the facets, not on the curve they
 * were cut from. Within HOME_RADIUS it is the curve itself.
 */
export function landAt(x: number, z: number, pads: Pad[] = []): number {
  if (x * x + z * z <= HOME_RADIUS * HOME_RADIUS) return shapeAt(x, z, pads)
  const t = onNeedle(x, z)
  if (t !== null) return walkway(t).height
  const at = heights(pads)
  const [u, v] = [(x - CORNER[0]) / FACET, (z - CORNER[1]) / FACET]
  if (!(u >= 0 && v >= 0 && u < FACETS && v < FACETS)) return -4.4
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const [fx, fz] = [u - i, v - j]
  const k = j * ROW + i
  const [a, b, c, d] = [at[k], at[k + 1], at[k + ROW], at[k + ROW + 1]]
  // Every square is two triangles, cut from its b corner to its c corner.
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz)
}

/** Weight of each biome at a point, summing to 1. */
export function landWeights(x: number, z: number): Record<Biome, number> {
  const far = smooth(16, 27, Math.hypot(x, z))
  if (far === 0) return biomeWeights(x, z)
  const red = plateau(x, z)
  const home = biomeWeights(x, z)
  return { meadow: home.meadow * (1 - far) + (1 - red) * far, mesa: home.mesa * (1 - far) + red * far, coast: home.coast * (1 - far) }
}

/** How sandy the ground is: 1 on a beach, 0 inland. */
export function sandAt(x: number, z: number) {
  const far = smooth(16, 27, Math.hypot(x, z))
  const cove = Math.hypot(x - COVE[0], z - COVE[1]) - 10
  const d = Math.min(inland([x, z]), cove) + far * Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.8
  return 1 - smooth(1 + 2.5 * far, 3.5 + 4 * far, d)
}

/** The stream under a point's feet: which way it runs there. Null on dry ground, and on the Needle. */
export function streamAt(x: number, z: number): Vec2 | null {
  if (x > -14 || x < -80 || z < -62 || z > -30) return null
  const { gap, way } = along(x, z, STREAM)
  return gap < STREAM_HALF ? way : null
}
