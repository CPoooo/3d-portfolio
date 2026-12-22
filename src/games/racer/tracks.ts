import { type Vec, wrap } from "./math"

/**
 * The three tracks. Pure: no drawing and no browser.
 *
 * World units are roughly metres. x goes right and y goes down the page, so a
 * growing angle turns right. Every track is driven in the order of its points.
 */

export type Biome = "meadow" | "mesa" | "coast"
export type Medal = "gold" | "silver" | "bronze"

export type TrackSpec = {
  id: string
  name: string
  line: string
  biome: Biome
  points: readonly Vec[]
  /** Lap times in seconds. bot.test.ts proves that a careful driver can beat each one. */
  medals: Record<Medal, number>
  /** How far round the lap a paper ramp stands, as a share of the lap. */
  ramp?: number
  /** Makes the scenery repeatable. */
  seed: number
}

export type Track = TrackSpec & {
  /** Evenly spaced points on the centre line. */
  line2d: readonly Vec[]
  /** Direction of travel at each point. */
  angle: readonly number[]
  /** Signed turn per unit of length at each point. Positive turns right. */
  bend: readonly number[]
  /** Lap length. */
  length: number
  /** Distance between two neighbouring points. */
  step: number
  /** Where the ramp stands, as a distance round the lap, or -1. */
  rampAt: number
}

/** Half the width of the paper road. */
export const ROAD = 4
/** Half the width a kart can use: the road, plus slow ground on both sides, up to the fold. */
export const EDGE = 6.4
/** Water starts and ends this far past the ramp. */
export const GAP = [2, 9.5] as const

export const SPECS: readonly TrackSpec[] = [
  {
    id: "clover",
    name: "Clover Loop",
    line: "Wide bends through the meadow",
    biome: "meadow",
    points: [[-10, 26], [-28, 25], [-41, 14], [-39, -4], [-25, -13], [-9, -8], [4, -9], [14, -21], [31, -24], [43, -12], [41, 6], [27, 13], [16, 22], [4, 26]],
    medals: { gold: 11.4, silver: 13.5, bronze: 16 },
    seed: 11,
  },
  {
    id: "terracotta",
    name: "Terracotta Twist",
    line: "Tight hairpins in the red rock",
    biome: "mesa",
    points: [[-14, 32], [-32, 31], [-43, 21], [-42, 6], [-29, 1], [-14, 5], [-3, 2], [-3, -9], [-15, -14], [-30, -15], [-35, -25], [-26, -34], [-6, -34], [12, -31], [18, -19], [17, -4], [24, 6], [37, 8], [43, 19], [34, 30], [14, 32]],
    medals: { gold: 15.2, silver: 17.5, bronze: 22.5 },
    seed: 23,
  },
  {
    id: "driftwood",
    name: "Driftwood Bay",
    line: "One big jump over the water",
    biome: "coast",
    points: [[0, 30], [-22, 30], [-38, 24], [-42, 9], [-32, -1], [-18, -3], [-13, -13], [-20, -25], [-12, -35], [4, -34], [11, -22], [9, -8], [17, 1], [30, -4], [41, 3], [44, 17], [36, 28], [20, 30]],
    medals: { gold: 13, silver: 15, bronze: 19.5 },
    ramp: 0.02,
    seed: 37,
  },
]

/** A smooth closed curve through the points, cut into many short pieces. */
function curve(points: readonly Vec[], pieces: number): Vec[] {
  const n = points.length
  const out: Vec[] = []
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [points[(i + n - 1) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]]
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces
      const at = (j: 0 | 1) =>
        0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)
      out.push([at(0), at(1)])
    }
  }
  return out
}

/** The same closed line with its points evenly spaced, about `spacing` apart. */
function even(points: readonly Vec[], spacing: number): { line: Vec[]; length: number } {
  const n = points.length
  const reach = [0]
  for (let i = 0; i < n; i++) {
    const [p, q] = [points[i], points[(i + 1) % n]]
    reach.push(reach[i] + Math.hypot(q[0] - p[0], q[1] - p[1]))
  }
  const length = reach[n]
  const count = Math.round(length / spacing)
  const line: Vec[] = []
  let i = 0
  for (let k = 0; k < count; k++) {
    const want = (k / count) * length
    while (reach[i + 1] < want) i++
    const t = (want - reach[i]) / (reach[i + 1] - reach[i])
    const [p, q] = [points[i], points[(i + 1) % n]]
    line.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
  }
  return { line, length }
}

export function buildTrack(spec: TrackSpec): Track {
  const { line, length } = even(curve(spec.points, 24), 1)
  const n = line.length
  const step = length / n
  const angle = line.map((_, i) => {
    const [p, q] = [line[(i + n - 1) % n], line[(i + 1) % n]]
    return Math.atan2(q[1] - p[1], q[0] - p[0])
  })
  // Averaged over a few points, so one sharp sample doesn't read as a corner.
  const bend = angle.map((_, i) => wrap(angle[(i + 3) % n] - angle[(i + n - 3) % n]) / (6 * step))
  return { ...spec, line2d: line, angle, bend, length, step, rampAt: spec.ramp === undefined ? -1 : spec.ramp * length }
}

export const at = <T,>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length]

/** A point beside the centre line. Positive `side` is to the right of travel. */
export function beside(track: Track, i: number, side: number): Vec {
  const [x, y] = at(track.line2d, i)
  const a = at(track.angle, i)
  return [x - Math.sin(a) * side, y + Math.cos(a) * side]
}

export type Spot = {
  /** Index of the nearest centre point. */
  i: number
  /** Distance round the lap, 0 to length. */
  along: number
  /** Distance from the centre line. Positive is to the right of travel. */
  side: number
  angle: number
}

/**
 * Where a point is on the track. `near` limits the search to points close to
 * the last known one, so a kart can't hop to a neighbouring piece of road.
 */
export function locate(track: Track, x: number, y: number, near?: number): Spot {
  const n = track.line2d.length
  let best = 0
  let bestD = Infinity
  const [from, count] = near === undefined ? [0, n] : [near - 8, 17]
  for (let k = 0; k < count; k++) {
    const i = (((from + k) % n) + n) % n
    const p = track.line2d[i]
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2
    if (d < bestD) [best, bestD] = [i, d]
  }
  const p = track.line2d[best]
  const a = track.angle[best]
  const [dx, dy] = [x - p[0], y - p[1]]
  const along = best * track.step + dx * Math.cos(a) + dy * Math.sin(a)
  return { i: best, along: (along + track.length) % track.length, side: dy * Math.cos(a) - dx * Math.sin(a), angle: a }
}
