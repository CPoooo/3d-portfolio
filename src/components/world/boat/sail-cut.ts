/**
 * Cutting a sail with one finger, as pure numbers. The card is a square one unit
 * each way: x runs aft from the mast, y up from the boom. Whatever line is drawn
 * is tied to the mast at both ends, so it is always a sail.
 */
export type Point = [x: number, y: number]
/** The outline from the mast, round, and back to the mast. The mast itself closes it. */
export type Cut = Point[]

/** Corners a sail is kept with. */
const MOST = 44
/** The least it can be, as shares of the card: its area, and how much mast it holds. */
const LEAST = { area: 0.09, mast: 0.28 } as const

export type Trouble = "small" | "crossed"

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** The same line in `n` even steps. */
function even(line: Point[], n: number): Point[] {
  const long = line.reduce((sum, p, i) => sum + (i ? dist(line[i - 1], p) : 0), 0)
  const out: Point[] = [line[0]]
  let along = 0
  let i = 1
  for (let k = 1; k < n - 1; k++) {
    const want = (long * k) / (n - 1)
    while (i < line.length - 1 && along + dist(line[i - 1], line[i]) < want) {
      along += dist(line[i - 1], line[i])
      i++
    }
    const step = dist(line[i - 1], line[i]) || 1
    const t = Math.min(1, (want - along) / step)
    out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t])
  }
  out.push(line[line.length - 1])
  return out
}

/** Takes the shake out of a thumb without rounding off a corner that was meant. */
function steadyHand(line: Point[]): Point[] {
  return line.map((p, i) => {
    const [a, b] = [line[i - 1], line[i + 1]]
    if (!a || !b) return p
    const [ux, uy, vx, vy] = [p[0] - a[0], p[1] - a[1], b[0] - p[0], b[1] - p[1]]
    const straight = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1)
    if (straight < 0.6) return p
    return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]
  })
}

const side = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
const crosses = (a: Point, b: Point, c: Point, d: Point) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

function crossed(line: Point[]) {
  for (let i = 1; i < line.length; i++) for (let j = i + 2; j < line.length; j++) if (crosses(line[i - 1], line[i], line[j - 1], line[j])) return true
  return false
}

export function area(line: readonly Point[]) {
  let sum = 0
  line.forEach(([x, y], i) => {
    const [nx, ny] = line[(i + 1) % line.length]
    sum += x * ny - nx * y
  })
  return sum / 2
}

/** Turn a finger's line into a sail, or say what is wrong with it. */
export function cutFrom(drawn: readonly Point[]): Cut | Trouble {
  const inside = drawn.map(([x, y]): Point => [clamp01(x), clamp01(y)]).filter((p, i, all) => !i || dist(p, all[i - 1]) > 1e-4)
  if (inside.length < 3) return "small"
  // Tied to the mast, straight across from where the finger went down and came up.
  const [first, last] = [inside[0], inside[inside.length - 1]]
  const tied: Point[] = [[0, first[1]], ...inside, [0, last[1]]]
  let line = even(tied.filter((p, i, all) => !i || dist(p, all[i - 1]) > 1e-4), MOST)
  line = steadyHand(line).map(([x, y], i, all): Point => [i && i < all.length - 1 ? Math.max(0.004, x) : 0, y])
  // Always from the foot of the mast round to its head.
  if (line[0][1] > line[line.length - 1][1]) line.reverse()
  if (crossed(line)) return "crossed"
  if (Math.abs(area(line)) < LEAST.area || line[line.length - 1][1] - line[0][1] < LEAST.mast) return "small"
  return line.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000])
}

/** A sail read back from the visitor's own device: it has to pass the same tests. */
export function readCut(kept: unknown): Cut | null {
  if (!Array.isArray(kept) || kept.length < 3 || kept.length > MOST) return null
  if (!kept.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && n >= 0 && n <= 1))) return null
  const line = kept as Cut
  const [a, b] = [line[0], line[line.length - 1]]
  if (a[0] !== 0 || b[0] !== 0 || b[1] - a[1] < LEAST.mast || crossed(line) || Math.abs(area(line)) < LEAST.area) return null
  return line.map(([x, y]) => [x, y])
}

/** The part of a sail above or below a height, for its two colours. */
export function part(line: readonly Point[], y: number, above: boolean): Point[] {
  const keep = (p: Point) => (above ? p[1] >= y : p[1] <= y)
  const out: Point[] = []
  line.forEach((p, i) => {
    const q = line[(i + 1) % line.length]
    if (keep(p)) out.push([...p])
    if (keep(p) !== keep(q)) out.push([p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]), y])
  })
  return out
}

/** Is a round hole here all inside the sail? */
export function holds(line: readonly Point[], [x, y]: Point, radius: number) {
  let inside = false
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [a, b] = [line[i], line[j]]
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
    const long = dist(a, b) || 1
    const t = clamp01(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (long * long))
    if (Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - y) < radius) return false
  }
  return inside
}

const curve = (n: number, at: (t: number) => Point): Cut => Array.from({ length: n }, (_, i) => at(i / (n - 1)))

/** Ready-made ones, for whoever would rather not draw. Each goes through the same scissors. */
export const SAILS: readonly { name: string; line: Cut }[] = [
  { name: "Tall", line: [[0, 0], [0.86, 0.06], [0.72, 0.36], [0.42, 0.72], [0, 1]] },
  { name: "Square", line: [[0, 0.06], [0.95, 0.02], [0.99, 0.82], [0, 0.98]] },
  { name: "Moon", line: [[0, 0], ...curve(18, (t) => [0.96 * Math.sin(Math.PI * (0.04 + 0.92 * t)), 0.5 - 0.5 * Math.cos(Math.PI * (0.04 + 0.92 * t))] as Point), [0, 1]] },
  { name: "Leaf", line: [[0, 0.1], ...curve(9, (t) => [0.98 * t, 0.1 + 0.62 * t ** 2.2] as Point).slice(1), ...curve(9, (t) => [0.98 * (1 - t), 0.72 + 0.26 * Math.sqrt(t)] as Point).slice(1, -1), [0, 1]] },
  { name: "Lightning", line: [[0, 0], [0.9, 0.08], [0.5, 0.34], [0.98, 0.42], [0.46, 0.66], [0.72, 0.74], [0, 1]] },
]
