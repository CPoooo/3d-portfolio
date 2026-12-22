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
} from "@/lib/walk"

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
    { id: "a", position: [0, 0] as [number, number], landmark: "house" },
    { id: "b", position: [10, 0] as [number, number], landmark: "pole" },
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
