/**
 * Finds the way around things (spec 25). Steering alone only sees what's right
 * ahead, so it walks into gaps it can't fit through and circles rocks for good.
 * Pure, and nothing here imports three.js.
 */
import { CHARACTER_RADIUS, dist, len, type Obstacle, type Vec2 } from "./walk"

/**
 * Two tries: how far apart the points searched are, and how much space to keep
 * from whatever the way goes past. The second only squeezes through gaps the first misses.
 */
const TRIES = [
  { grid: 0.5, room: 0.1 },
  { grid: 0.25, room: 0.02 },
]

const NEIGHBOURS = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i, j])).filter(([i, j]) => i || j)

type Node = { at: Vec2; cost: number; guess: number; prev: Node | null; done: boolean }
type Wall = { at: Vec2; radius: number }

/**
 * Corners to walk through, in order, ending at `target`. Just the target when
 * the way is clear. When nothing leads there (it's inside something), the way
 * to the nearest spot that can be reached comes first. It searches `inside`, or that far round the middle.
 */
export function findRoute(from: Vec2, target: Vec2, obstacles: readonly Obstacle[], inside: number | ((at: Vec2) => boolean)): Vec2[] {
  const within = typeof inside === "number" ? (at: Vec2) => len(at) <= inside : inside
  let route = [target]
  for (const { grid, room } of TRIES) {
    // Whatever the explorer is pressed against, or asked to walk up to, gives way that much.
    const walls = obstacles.map((o) => ({
      at: o.position,
      radius: Math.min(o.radius + CHARACTER_RADIUS + room, dist(o.position, from) - 1e-3, dist(o.position, target) - 1e-3),
    }))
    const end = search(from, target, walls, within, grid)
    const found = clear(end.at, target, walls)
    route = pullTight(end, target, found, walls)
    if (found) break
  }
  return route
}

/** Does the straight line between two points stay out of every wall? */
function clear(a: Vec2, b: Vec2, walls: readonly Wall[]) {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const l2 = dx * dx + dz * dz || 1
  return walls.every(({ at, radius }) => {
    const t = Math.max(0, Math.min(1, ((at[0] - a[0]) * dx + (at[1] - a[1]) * dz) / l2))
    return Math.hypot(at[0] - a[0] - dx * t, at[1] - a[1] - dz * t) >= radius
  })
}

/** A* over a grid laid out from `from`. Stops at the first point that can see the target, or at the nearest it can get. */
function search(from: Vec2, target: Vec2, walls: readonly Wall[], inside: (at: Vec2) => boolean, grid: number): Node {
  const start: Node = { at: from, cost: 0, guess: 0, prev: null, done: false }
  const nodes = new Map<string, Node | null>([["0,0", start]])
  const queue = [start]
  let nearest = start
  while (queue.length) {
    let first = 0
    for (let i = 1; i < queue.length; i++) if (queue[i].guess < queue[first].guess) first = i
    const [node] = queue.splice(first, 1)
    node.done = true
    if (clear(node.at, target, walls)) return node
    if (dist(node.at, target) < dist(nearest.at, target)) nearest = node
    for (const [i, j] of NEIGHBOURS) {
      const at: Vec2 = [node.at[0] + i * grid, node.at[1] + j * grid]
      const key = `${Math.round((at[0] - from[0]) / grid)},${Math.round((at[1] - from[1]) / grid)}`
      let next = nodes.get(key)
      if (next === undefined) {
        next = inside(at) && clear(at, at, walls) ? { at, cost: Infinity, guess: 0, prev: null, done: false } : null
        nodes.set(key, next)
        if (next) queue.push(next)
      }
      const cost = node.cost + grid * Math.hypot(i, j)
      if (!next || next.done || next.cost <= cost) continue
      next.cost = cost
      next.guess = cost + dist(at, target)
      next.prev = node
    }
  }
  return nearest
}

/** Keeps only the corners a stretched string would touch. */
function pullTight(end: Node, target: Vec2, found: boolean, walls: readonly Wall[]): Vec2[] {
  const route = found ? [target] : [end.at, target]
  let node = found ? end : end.prev
  while (node?.prev) {
    // The earliest point on the way that can see the next corner.
    for (let n: Node | null = node; n; n = n.prev) if (clear(n.at, route[0], walls)) node = n
    if (!node.prev) break
    route.unshift(node.at)
    node = node.prev
  }
  return route
}
