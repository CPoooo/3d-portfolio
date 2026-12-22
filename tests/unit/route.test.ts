import { describe, expect, it } from "vitest"

import { findRoute } from "@/lib/route"
import { CHARACTER_RADIUS, dist, type Obstacle, type Vec2 } from "@/lib/walk"

const EDGE = 21.5

/** The closest a route comes to an obstacle's side, sampled every few centimetres. */
function closest(from: Vec2, route: Vec2[], o: Obstacle) {
  let least = Infinity
  let a = from
  for (const b of route) {
    for (let t = 0; t <= 1; t += 0.01) least = Math.min(least, dist([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], o.position) - o.radius)
    a = b
  }
  return least
}

describe("findRoute", () => {
  it("goes straight when nothing is in the way", () => {
    expect(findRoute([0, 0], [10, 0], [{ position: [5, 4], radius: 1 }], EDGE)).toEqual([[10, 0]])
  })

  it("goes around a rock, not through it, and not far around it", () => {
    const rock: Obstacle = { position: [5, 0], radius: 2 }
    const route = findRoute([0, 0], [10, 0], [rock], EDGE)
    expect(route.at(-1)).toEqual([10, 0])
    expect(closest([0, 0], route, rock)).toBeGreaterThan(CHARACTER_RADIUS)
    let walked = 0
    for (let i = 0; i < route.length; i++) walked += dist(i ? route[i - 1] : [0, 0], route[i])
    expect(walked).toBeLessThan(12)
  })

  it("goes around a wall whose gaps are too narrow", () => {
    const wall = [-3, -1.5, 0, 1.5, 3].map((z): Obstacle => ({ position: [5, z], radius: 0.4 }))
    const route = findRoute([0, 0], [10, 0], wall, EDGE)
    for (const o of wall) expect(closest([0, 0], route, o)).toBeGreaterThan(CHARACTER_RADIUS)
  })

  it("walks up to a target that is inside something", () => {
    const tree: Obstacle = { position: [5, 0], radius: 1 }
    expect(findRoute([0, 0], [5, 0], [tree], EDGE)).toEqual([[5, 0]])
  })

  it("heads for the nearest spot it can reach when the target is fenced off", () => {
    const fence = Array.from({ length: 24 }, (_, i): Obstacle => {
      const a = (i / 24) * Math.PI * 2
      return { position: [10 + Math.sin(a) * 3, Math.cos(a) * 3], radius: 0.4 }
    })
    const route = findRoute([0, 0], [10, 0], fence, EDGE)
    expect(route.length).toBeGreaterThan(1)
    expect(dist(route.at(-2)!, [10, 0])).toBeLessThan(5)
  })
})
