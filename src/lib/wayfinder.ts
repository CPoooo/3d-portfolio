/**
 * The way across the big land (spec 42). route.ts finds the way round trees a few steps ahead. This one looks
 * at the whole island at once, on a coarse grid, and keeps off anything too steep to climb. Pure.
 */
import { footing, type Floor } from "./footing"
import { dist, type Obstacle, type Vec2 } from "./walk"

/** Further than this, a walk is planned here. */
export const FAR = 26
const GRID = 2.5
/** Less than what the feet can climb: a grid step hides steeper bits inside it. */
const CLIMB = 0.95
/** Deeper than this below the way in, a step down is a fall, and it takes a worthwhile one to choose it. */
const FALL = 3
const FALL_COSTS = 8

/** Thinner than this is a tree trunk or a post: route.ts goes round those. */
const POST = 0.55
/** route.ts plans the steps between two corners, and it is only quick over short ones. */
const STRETCH = 12

/** How far apart a straight line is felt for walls. */
const FEEL = 0.3

const SIDES = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i, j] as const)).filter(([i, j]) => i || j)

/**
 * Corners to walk through to reach `target`, which comes last. When there is no way up to it, the way to the
 * nearest spot that can be reached.
 */
export function wayAcross(from: Vec2, target: Vec2, floor: Floor, solid: readonly Obstacle[], inside: (at: Vec2) => boolean): Vec2[] {
  type Node = { at: Vec2; y: number; cost: number; guess: number; prev: Node | null; done: boolean }
  const nodes = new Map<string, Node | null>()
  const wide = solid.filter((o) => o.radius >= POST)
  const nodeAt = (i: number, j: number) => {
    const key = `${i},${j}`
    let node = nodes.get(key)
    if (node === undefined) {
      const at: Vec2 = [from[0] + i * GRID, from[1] + j * GRID]
      const open = !(i || j) || (inside(at) && wide.every((o) => dist(o.position, at) > o.radius + 0.6))
      node = open ? { at, y: floor(...at), cost: Infinity, guess: Infinity, prev: null, done: false } : null
      nodes.set(key, node)
    }
    return node
  }
  const start = nodeAt(0, 0)!
  start.cost = 0
  start.guess = dist(from, target)
  let nearest = start
  const queue: [Node, number, number][] = [[start, 0, 0]]
  while (queue.length) {
    let first = 0
    for (let q = 1; q < queue.length; q++) if (queue[q][0].guess < queue[first][0].guess) first = q
    const [node, i, j] = queue[first]
    queue[first] = queue[queue.length - 1]
    queue.pop()
    if (node.done) continue
    node.done = true
    if (dist(node.at, target) < dist(nearest.at, target)) nearest = node
    if (dist(node.at, target) < GRID * 1.2) break
    for (const [di, dj] of SIDES) {
      const next = nodeAt(i + di, j + dj)
      if (!next || next.done) continue
      const run = GRID * Math.hypot(di, dj)
      const rise = next.y - node.y
      if (rise > run * CLIMB) continue
      const cost = node.cost + run + Math.max(0, rise) * 0.8 + (rise < -FALL ? FALL_COSTS : 0)
      if (cost >= next.cost || !walkable(node.at, next.at, floor)) continue
      next.cost = cost
      next.guess = cost + dist(next.at, target)
      next.prev = node
      queue.push([next, i + di, j + dj])
    }
  }
  const route: Vec2[] = [target]
  for (let n: Node | null = nearest; n?.prev; n = n.prev) route.unshift(n.at)
  // The last grid point can lie past the target.
  if (route.length > 1 && dist(route[route.length - 2], target) < GRID * 1.2) route.splice(-2, 1)
  return straighten(route)
}

/** Would feet get along the straight line between two points? */
export function walkable(a: Vec2, b: Vec2, floor: Floor) {
  const n = Math.ceil(dist(a, b) / FEEL)
  let at = a
  let y = 0
  for (let k = 1; k <= n; k++) {
    const to: Vec2 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
    const s = footing(at, to, y, floor)
    if (s.walled) return false
    at = to
    y = s.y
  }
  return true
}

/** Drops the points that lie on a straight stretch, but never leaves a stretch longer than STRETCH. */
function straighten(route: Vec2[]) {
  const kept: Vec2[] = []
  route.forEach((p, i) => {
    const [a, b] = [route[i - 1], route[i + 1]]
    const bends = !a || !b || Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-3
    if (bends || dist(kept[kept.length - 1], p) > STRETCH) kept.push(p)
  })
  return kept
}
