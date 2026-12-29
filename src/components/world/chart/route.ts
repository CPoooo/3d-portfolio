/**
 * The way there by water: around every island, then smoothed into one line a
 * boat can follow. Pure numbers in, points out.
 */
import type { Vec2 } from "@/lib/walk"
import { shoreAt, type Coast } from "../boat/sea"

/** Water kept between the route and any beach. */
const CLEAR = 8
/** Size of a square of sea when searching. */
const CELL = 8
/** Distance between the points of a finished route. */
export const SPACING = 1.5

export type Route = {
  points: Vec2[]
  /** Distance along the route at each point. */
  at: number[]
  length: number
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Is this point of water too close to land? */
function shut(x: number, z: number, coasts: readonly Coast[], clear: number) {
  return coasts.some((c) => {
    const [dx, dz] = [x - c.x, z - c.z]
    const d = Math.hypot(dx, dz)
    return d < c.reach + clear && d < shoreAt(c, Math.atan2(dx, -dz)) + clear
  })
}

/** Can a boat go straight from one to the other? */
export function open(a: Vec2, b: Vec2, coasts: readonly Coast[], clear = CLEAR - 1) {
  const steps = Math.ceil(dist(a, b) / 2)
  for (let i = 1; i < steps; i++) if (shut(a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps, coasts, clear)) return false
  return true
}

/** The nearest point with open water around it: straight out from whichever beach is too close. */
function putOut(p: Vec2, coasts: readonly Coast[]): Vec2 {
  let [x, z] = p
  for (let i = 0; i < 4; i++)
    for (const c of coasts) {
      const [dx, dz] = [x - c.x, z - c.z]
      const d = Math.hypot(dx, dz) || 1
      const short = shoreAt(c, Math.atan2(dx, -dz)) + CLEAR + 1 - d
      if (d < c.reach + CLEAR + 1 && short > 0) [x, z] = [x + (dx / d) * short, z + (dz / d) * short]
    }
  return [x, z]
}

/** Shortest way over a grid of sea squares (A*), as the middles of those squares. */
function search(from: Vec2, to: Vec2, coasts: readonly Coast[], edge: number): Vec2[] {
  const n = Math.ceil((edge * 2) / CELL)
  const mid = (i: number): Vec2 => [((i % n) + 0.5) * CELL - edge, (Math.floor(i / n) + 0.5) * CELL - edge]
  const cell = ([x, z]: Vec2) => {
    const at = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v + edge) / CELL)))
    return at(z) * n + at(x)
  }
  const [start, goal] = [cell(from), cell(to)]
  const cost = new Float32Array(n * n).fill(Infinity)
  const back = new Int32Array(n * n).fill(-1)
  const done = new Uint8Array(n * n)
  const wall = new Int8Array(n * n)
  const blocked = (i: number) => {
    if (i === goal || i === start) return false
    if (!wall[i]) wall[i] = shut(...mid(i), coasts, CLEAR) ? 1 : -1
    return wall[i] === 1
  }
  // Squares waiting, in buckets by whole units of distance: as quick as a heap here, and shorter.
  const queue: number[][] = []
  let k = 0
  const target = mid(goal)
  const put = (i: number) => {
    // Never behind the bucket being emptied, whatever rounding says.
    ;(queue[Math.max(k, Math.floor(cost[i] + dist(mid(i), target)))] ??= []).push(i)
  }
  cost[start] = 0
  put(start)
  for (; k < queue.length; k++) {
    while (queue[k]?.length) {
      const i = queue[k].pop()!
      if (done[i]) continue
      done[i] = 1
      if (i === goal) {
        const way: Vec2[] = []
        for (let j = i; j >= 0; j = back[j]) way.push(mid(j))
        return way.reverse()
      }
      const [cx, cz] = [i % n, Math.floor(i / n)]
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const [x, z] = [cx + dx, cz + dz]
          if ((!dx && !dz) || x < 0 || z < 0 || x >= n || z >= n) continue
          const j = z * n + x
          const c = cost[i] + CELL * Math.hypot(dx, dz)
          if (done[j] || c >= cost[j] || blocked(j)) continue
          cost[j] = c
          back[j] = i
          put(j)
        }
    }
  }
  return []
}

/** Cut the corners off, twice the points each time. */
function round(points: Vec2[], times = 3) {
  let p = points
  for (let k = 0; k < times; k++) {
    const next: Vec2[] = [p[0]]
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]]
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    next.push(p[p.length - 1])
    p = next
  }
  return p
}

/** The way from one point of water to another. */
export function planRoute(from: Vec2, to: Vec2, coasts: readonly Coast[], edge: number): Route {
  const [out, inn] = [putOut(from, coasts), putOut(to, coasts)]
  let way: Vec2[] = [out, inn]
  if (!open(out, inn, coasts)) {
    const grid = [out, ...search(out, inn, coasts, edge).slice(1, -1), inn]
    // Keep only the corners: from each point, the furthest one in plain sight.
    way = [grid[0]]
    for (let i = 0; i < grid.length - 1; ) {
      let j = grid.length - 1
      while (j > i + 1 && !open(grid[i], grid[j], coasts)) j--
      way.push(grid[j])
      i = j
    }
  }
  return measure(round([from, ...way, to]))
}

/** Points every SPACING along a line, with the distance to each. */
export function measure(line: Vec2[]): Route {
  const points: Vec2[] = [line[0]]
  const at = [0]
  let gone = 0
  let due = SPACING
  for (let i = 1; i < line.length; i++) {
    const step = dist(line[i - 1], line[i])
    while (step > 0 && due <= gone + step) {
      const k = (due - gone) / step
      points.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k])
      at.push(due)
      due += SPACING
    }
    gone += step
  }
  points.push(line[line.length - 1])
  at.push(gone)
  return { points, at, length: gone }
}

/** Where on the route a boat is: how far along, and how far off to the side. Looks only near where it was, so a route that doubles back never skips ahead. */
export function progress(route: Route, p: Vec2, was: number) {
  const around = Math.round(was / SPACING)
  let best = { along: was, off: Infinity }
  for (let i = Math.max(0, around - 12); i < Math.min(route.points.length, around + 40); i++) {
    const off = dist(route.points[i], p)
    if (off < best.off) best = { along: route.at[i], off }
  }
  return best
}
