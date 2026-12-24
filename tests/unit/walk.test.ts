import { describe, expect, it } from "vitest"

import {
  angleDelta,
  approachPoint,
  clampToIsland,
  dist,
  inputVector,
  nearestPlace,
  reach,
  resolveCollisions,
  steerStep,
  stepToward,
  WALK_SPEED,
  walkFrame,
  type Obstacle,
  type Vec2,
} from "@/lib/walk"
import { findRoute } from "@/lib/route"

describe("stepToward", () => {
  it("moves at the given speed", () => {
    const { pos, arrived } = stepToward([0, 0], [10, 0], 5, 0.5)
    expect(pos[0]).toBeCloseTo(2.5)
    expect(arrived).toBe(false)
  })
  it("never overshoots and reports arrival", () => {
    expect(stepToward([0, 0], [1, 0], 5, 1)).toEqual({ pos: [1, 0], arrived: true })
  })
})

describe("inputVector", () => {
  it("maps WASD and arrows to unit vectors", () => {
    expect(inputVector(["w"])).toEqual([0, -1])
    expect(inputVector(["ArrowRight"])).toEqual([1, 0])
    const [x, z] = inputVector(["w", "d"])
    expect(Math.hypot(x, z)).toBeCloseTo(1)
  })
  it("cancels opposite keys and ignores duplicates", () => {
    expect(inputVector(["a", "d"])).toEqual([0, 0])
    expect(inputVector(["w", "ArrowUp"])).toEqual([0, -1])
    expect(inputVector(["q"])).toEqual([0, 0])
  })
})

describe("clampToIsland", () => {
  it("leaves points inside alone and pulls outside points to the edge", () => {
    expect(clampToIsland([1, 1], 5)).toEqual([1, 1])
    const p = clampToIsland([10, 0], 5)
    expect(p[0]).toBeCloseTo(5)
  })
})

describe("resolveCollisions", () => {
  it("pushes the character out of a footprint", () => {
    const p = resolveCollisions([0.5, 0], [{ position: [0, 0], radius: 1 }], 0.5)
    expect(dist(p, [0, 0])).toBeCloseTo(1.5)
  })
  it("handles standing exactly on the centre", () => {
    const p = resolveCollisions([0, 0], [{ position: [0, 0], radius: 1 }], 0.5)
    expect(dist(p, [0, 0])).toBeCloseTo(1.5)
  })
})

describe("nearestPlace and approachPoint", () => {
  const places = [
    { id: "a", position: [0, 0] as [number, number], landmark: "house" as const },
    { id: "b", position: [10, 0] as [number, number], landmark: "pole" as const },
  ]
  it("finds the closest place in reach", () => {
    expect(nearestPlace([3, 0], places)?.id).toBe("a")
    expect(nearestPlace([5, 0], places)).toBeNull()
    expect(nearestPlace([9, 0], places)?.id).toBe("b")
  })
  it("stops in front of the place, outside its footprint but within reach", () => {
    for (const p of places) {
      const stop = approachPoint(p.position, p.landmark, [p.position[0], p.position[1] + 20])
      const collided = resolveCollisions(stop, [{ position: p.position, radius: 0 }], 0)
      expect(collided).toEqual(stop)
      expect(nearestPlace(stop, [p])?.id).toBe(p.id)
      expect(dist(stop, p.position)).toBeLessThan(reach(p.landmark))
    }
  })
})

describe("angleDelta", () => {
  it("takes the short way round", () => {
    expect(angleDelta(3, -3)).toBeCloseTo(2 * Math.PI - 6)
  })
})

describe("steerStep", () => {
  it("goes straight when nothing is in the way", () => {
    const { pos } = steerStep([0, 0], [10, 0], [], 5, 0.1)
    expect(pos[0]).toBeCloseTo(0.5)
    expect(pos[1]).toBeCloseTo(0)
  })
  it("walks around a footprint that sits on the straight line instead of getting stuck", () => {
    const obstacles = [{ position: [5, 0] as [number, number], radius: 1 }]
    let pos: [number, number] = [0, 0.01]
    let arrived = false
    for (let i = 0; i < 400 && !arrived; i++) {
      const s = steerStep(pos, [10, 0], obstacles, 5, 1 / 60)
      arrived = s.arrived
      pos = s.pos
      expect(dist(pos, [5, 0])).toBeGreaterThan(1.2)
    }
    expect(arrived).toBe(true)
  })
  it("still walks right up to an obstacle that holds the target", () => {
    const { pos } = steerStep([0, 0], [4, 0], [{ position: [5, 0], radius: 1 }], 5, 0.1)
    expect(pos[1]).toBeCloseTo(0)
  })
})

describe("walkFrame", () => {
  const EDGE = 21.5
  /** Walks the way the explorer does, for up to 15 seconds, and says where it ended. */
  function walk(from: Vec2, target: Vec2, obstacles: Obstacle[]) {
    let state = { route: findRoute(from, target, obstacles, EDGE), stuck: 0 }
    let pos = from
    for (let i = 0; i < 15 * 60; i++) {
      const frame = walkFrame(pos, state, WALK_SPEED, obstacles, EDGE, 1 / 60)
      pos = frame.pos
      state = frame.walk
      if (frame.done) break
    }
    return pos
  }

  // Two rocks by the house, 0.6 apart. The explorer is 0.9 wide, so it got into the gap, stopped, and never got out.
  const rocks: Obstacle[] = [
    { position: [-10.86, -6.89], radius: 0.41 },
    { position: [-10.92, -8.55], radius: 0.63 },
  ]
  it("walks around the gap near [-11.4, -7.6] instead of into it", () => {
    expect(dist(walk([5.21, -9.48], [-17.32, -9.08], rocks), [-17.32, -9.08])).toBeLessThan(0.1)
  })
  it("gets out again from inside the gap", () => {
    expect(dist(walk([-10.4, -7.61], [-13.93, -2.18], rocks), [-13.93, -2.18])).toBeLessThan(0.1)
  })
  it("doesn't sway between two ways around for good", () => {
    const pair: Obstacle[] = [
      { position: [15.94, 9.65], radius: 0.66 },
      { position: [14.51, 8.81], radius: 0.64 },
    ]
    expect(dist(walk([16.5, 11.8], [14.4, 5.7], pair), [14.4, 5.7])).toBeLessThan(0.1)
  })
  it("reaches a spot right behind a tree", () => {
    const tree: Obstacle = { position: [-4.91, -14.18], radius: 1.1 }
    expect(dist(walk([-5.5, -1.2], [-4.9, -16.3], [tree]), [-4.9, -16.3])).toBeLessThan(0.1)
  })
  it("gives up soon after it can't get closer", () => {
    const house: Obstacle = { position: [5, 0], radius: 2.3 }
    const end = walk([0, 0], [5, 0], [house])
    expect(end[0]).toBeCloseTo(5 - 2.3 - 0.45)
  })
})
