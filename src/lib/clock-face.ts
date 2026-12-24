/**
 * The clock's face as flat sheets of paper, back to front. One drawing for both
 * clocks: the corner one draws it as SVG (components/play/day-clock.tsx), the one
 * in the square cuts it out of real sheets (components/world/parts/clock.tsx).
 *
 * The rim's radius is 1, x goes right and y goes up. Angles are turns of the
 * wheel, clockwise from the top, so whatever is drawn at -t stands under the
 * pointer at time t (sky-time.ts).
 */
export type Point = readonly [x: number, y: number]
export type Sheet = { points: readonly Point[]; color: string }

const at = (turn: number, r: number, [cx, cy]: Point = [0, 0]): Point => [cx + Math.sin(turn * 2 * Math.PI) * r, cy + Math.cos(turn * 2 * Math.PI) * r]
const ring = (n: number, r: (i: number) => number, centre?: Point) => Array.from({ length: n }, (_, i) => at(i / n, r(i), centre))
const disc = (r: number, centre?: Point, n = 40) => ring(n, () => r, centre)

const EDGE = "#ffffff"
const INK = "#1b2a44"
const GOLD = "#ffd873"
const BRASS = "#e8b64c"

/** The sky's radius, inside the rim. */
export const SKY = 0.77
/** Where the sea starts, below the middle. */
const HORIZON = -0.12

/* ------------------------------------------------------------------- the rim */

const TEETH = 24
const cog = (r: number) =>
  Array.from({ length: TEETH }, (_, i) => ([[-0.3, 0.93], [-0.2, 1], [0.2, 1], [0.3, 0.93]] as const).map(([off, k]) => at((i + off) / TEETH, r * k))).flat()

/** A toothed wheel to take hold of, with a dot at each quarter. It turns with the sky. */
export const RIM: readonly Sheet[] = [
  { points: cog(1.035), color: EDGE },
  { points: cog(1), color: BRASS },
  { points: disc(0.86), color: GOLD },
  ...[0, 0.25, 0.5, 0.75].map((turn) => ({ points: disc(0.042, at(turn, 0.895), 12), color: INK })),
]

/* ------------------------------------------------------------- the turning sky */

/** Each stretch of sky, by when it stands under the pointer. */
const SKIES: readonly [from: number, to: number, color: string][] = [
  [-0.145, 0.145, "#79c3fb"],
  [0.145, 0.205, "#ffd08a"],
  [0.205, 0.295, "#ff9a5c"],
  [0.295, 0.36, "#6b4a9a"],
  [0.36, 0.64, "#1a2f63"],
  [0.64, 0.705, "#5b5fae"],
  [0.705, 0.795, "#f0a9c4"],
  [0.795, 0.855, "#ffd3c2"],
]

function wedge(from: number, to: number): Point[] {
  const steps = Math.ceil((to - from) * 40)
  return [[0, 0], ...Array.from({ length: steps + 1 }, (_, i) => at(-(from + ((to - from) * i) / steps), SKY))]
}

const SUN = at(0, SKY * 0.62)
const MOON = at(0.5, SKY * 0.62)
const rays = (r: number) => ring(24, (i) => r * (i % 2 ? 1.42 : 1.12), SUN)

/** How far aside the bite out of the moon stands, and how big it is, as shares of the moon. */
const BITE = { aside: 0.5, size: 0.82 }

/** A moon with a round bite out of its side: along the moon's edge from horn to horn, then back along the bite. */
function crescent(r: number, [cx, cy]: Point): Point[] {
  const { aside, size } = BITE
  // Where the two circles cross, as seen from each centre.
  const x = (aside ** 2 + 1 - size ** 2) / (2 * aside)
  const [outer, inner] = [Math.acos(x), Math.acos((x - aside) / size)]
  const arc = (centre: number, radius: number, from: number, to: number) =>
    Array.from({ length: 17 }, (_, i): Point => {
      const angle = from + ((to - from) * i) / 16
      return [cx + (centre + Math.cos(angle) * radius) * r, cy + Math.sin(angle) * radius * r]
    })
  return [...arc(0, 1, outer, 2 * Math.PI - outer), ...arc(aside, size, 2 * Math.PI - inner, inner)]
}

const star = (turn: number, r: number, size: number) => ({ points: ring(10, (i) => size * (i % 2 ? 0.42 : 1), at(turn, r * SKY)), color: "#fff3c4" })

/** A cloud as one flat cut, its feet toward the middle of the wheel. */
function cloud(turn: number, r: number, size: number): Sheet {
  const [cx, cy] = at(turn, r * SKY)
  const shape: Point[] = [[-1.4, -0.4], [-1.45, 0.15], [-1.0, 0.45], [-0.75, 0.42], [-0.5, 0.95], [0, 1.05], [0.35, 0.65], [0.75, 0.7], [1.05, 0.3], [1.4, 0.1], [1.35, -0.4]]
  const [s, c] = [Math.sin(turn * 2 * Math.PI), Math.cos(turn * 2 * Math.PI)]
  return { points: shape.map(([x, y]) => [cx + (x * c + y * s) * size, cy + (y * c - x * s) * size]), color: EDGE }
}

/** Day at the top at noon, night under it, and the sun and the moon opposite each other. */
export const TURNING_SKY: readonly Sheet[] = [
  { points: disc(SKY * 1.035), color: EDGE },
  // A sheet of night behind it all, so no gap can show between two stretches.
  { points: disc(SKY), color: "#1a2f63" },
  ...SKIES.map(([from, to, color]) => ({ points: wedge(from, to), color })),
  cloud(-0.08, 0.8, 0.095),
  cloud(0.085, 0.72, 0.08),
  star(0.42, 0.82, 0.04),
  star(0.455, 0.55, 0.028),
  star(0.48, 0.88, 0.028),
  star(0.545, 0.88, 0.04),
  star(0.575, 0.6, 0.028),
  star(0.6, 0.8, 0.036),
  star(0.39, 0.62, 0.024),
  { points: rays(0.135), color: EDGE },
  { points: rays(0.115), color: GOLD },
  { points: disc(0.113, SUN, 24), color: "#ffc23d" },
  { points: crescent(0.15, MOON), color: EDGE },
  { points: crescent(0.13, MOON), color: "#fff3c4" },
]

/* --------------------------------------------------- the sea that stays level */

/** Everything below a wavy line, kept inside the window. */
function sea(level: number, phase: number): Point[] {
  const half = Math.sqrt(SKY ** 2 - level ** 2)
  const top = Array.from({ length: 21 }, (_, i): Point => {
    const x = -half + (2 * half * i) / 20
    return [x, level + (i === 0 || i === 20 ? 0 : Math.sin(i * 0.95 + phase) * 0.018)]
  })
  const edge = Math.atan2(half, level) / (2 * Math.PI)
  const bottom = Array.from({ length: 25 }, (_, i) => at(edge + ((1 - 2 * edge) * (i + 1)) / 26, SKY))
  return [...top, ...bottom]
}

const hill: readonly Point[] = [[-0.48, -0.32], [-0.44, -0.24], [-0.36, -0.2], [-0.2, -0.15], [0.02, -0.11], [0.24, -0.12], [0.38, -0.17], [0.46, -0.24], [0.5, -0.32]]
const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

/** The sea, with a little island on it, in front of the turning sky: this is what the sun sets behind. */
export const SEA: readonly Sheet[] = [
  { points: sea(HORIZON + 0.02, 0), color: EDGE },
  { points: sea(HORIZON, 0), color: "#2f97e2" },
  { points: hill.map(([x, y]) => [x * 1.06, y + 0.025]), color: EDGE },
  { points: hill, color: "#76cf45" },
  // Tree and house, each on a white edge.
  { points: box(-0.255, -0.17, -0.175, 0.02), color: EDGE },
  { points: disc(0.14, [-0.215, 0.09], 24), color: EDGE },
  { points: box(-0.235, -0.17, -0.195, 0.02), color: "#8a5a3b" },
  { points: disc(0.118, [-0.215, 0.09], 24), color: "#4cb53d" },
  { points: [[0.065, -0.17], [0.32, -0.17], [0.32, -0.02], [0.375, -0.02], [0.1925, 0.165], [0.01, -0.02], [0.065, -0.02]], color: EDGE },
  { points: box(0.09, -0.17, 0.295, 0), color: "#fbfbf8" },
  { points: [[0.05, -0.02], [0.335, -0.02], [0.1925, 0.125]], color: "#ff8a3d" },
  { points: box(0.155, -0.17, 0.23, -0.07), color: GOLD },
  { points: sea(HORIZON - 0.21, 2), color: EDGE },
  { points: sea(HORIZON - 0.23, 2), color: "#1683d8" },
]

/** What stands still over the rim and says "now". */
export const POINTER: readonly Sheet[] = [
  { points: [[-0.17, 1.2], [0.17, 1.2], [0, 0.8]], color: EDGE },
  { points: [[-0.125, 1.165], [0.125, 1.165], [0, 0.87]], color: "#ff8a3d" },
]

/** Sheets as SVG paths. SVG's y goes down. */
export const svgPath = (points: readonly Point[]) => `M${points.map(([x, y]) => `${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`).join("L")}Z`
