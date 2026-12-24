import { describe, expect, it } from "vitest"
import type { BufferGeometry } from "three"

import { arcadeShapes, DOOR, LEAF_TRAVEL } from "@/components/world/parts/arcade"

/** The arcade building (spec 21 part A): small enough for a phone, and sound as a building. */

const arcade = arcadeShapes("#ffd84a")
const triangles = (g: BufferGeometry) => g.attributes.position.count / 3
const bounds = (g: BufferGeometry) => {
  g.computeBoundingBox()
  return g.boundingBox!
}

describe("cost", () => {
  // Anything that casts a shadow is drawn twice.
  it("keeps the arcade under 5,500 triangles, shadow included", () => {
    expect(triangles(arcade.body) * 2 + triangles(arcade.leaf) * 2 + triangles(arcade.sign) + triangles(arcade.screen)).toBeLessThan(5500)
  })
})

describe("the arcade building", () => {
  it("stands on the ground and fits a footprint of 2.4 from front to back and side to side", () => {
    const { min, max } = bounds(arcade.body)
    expect(min.y).toBeCloseTo(0, 1)
    expect(max.y).toBeLessThan(6)
    for (const edge of [min.x, max.x, min.z, max.z]) expect(Math.abs(edge)).toBeLessThan(2.4)
  })
  it("has leaves that meet when shut and clear most of the doorway when open", () => {
    const leaf = bounds(arcade.leaf)
    expect(leaf.max.x - leaf.min.x).toBeCloseTo(DOOR.width / 2, 5)
    expect((2 * LEAF_TRAVEL) / DOOR.width).toBeGreaterThan(0.9)
  })
})
