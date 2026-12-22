import { describe, expect, it } from "vitest"
import type { BufferGeometry } from "three"

import { arcadeShapes, DOOR, LEAF_TRAVEL } from "@/components/world/parts/arcade-building"
import { lampsLit, LAMPS, LEAN, leverAngle, leverShapes, read } from "@/components/world/parts/lever-machine"

/** The arcade building (spec 21 part A) and the rewind lever (spec 26 part C): small enough for a phone, and sound as machines. */

const arcade = arcadeShapes("#ffd84a")
const lever = leverShapes("#3fd6e3")
const triangles = (g: BufferGeometry) => g.attributes.position.count / 3
const bounds = (g: BufferGeometry) => {
  g.computeBoundingBox()
  return g.boundingBox!
}

describe("cost", () => {
  // RULES leaves 16,000 triangles for all of Version 1 at the landing spot. Anything that casts a shadow is drawn twice.
  it("keeps the arcade under 5,500 triangles, shadow included", () => {
    expect(triangles(arcade.body) * 2 + triangles(arcade.leaf) * 2 + triangles(arcade.sign) + triangles(arcade.screen)).toBeLessThan(5500)
  })
  it("keeps the lever under 6,000 triangles, shadows included", () => {
    expect((triangles(lever.base) + triangles(lever.arm)) * 2 + triangles(lever.wheel) + triangles(lever.glow)).toBeLessThan(6000)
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

describe("the lever", () => {
  it("rests to the right, stands upright halfway and ends the same way to the left", () => {
    expect(leverAngle(0)).toBeCloseTo(-LEAN)
    expect(leverAngle(0.5)).toBeCloseTo(0)
    expect(leverAngle(1)).toBeCloseTo(LEAN)
  })
  it("lights no lamp at rest, every lamp at the end, and never goes back while pulling", () => {
    const lit = Array.from({ length: 101 }, (_, i) => lampsLit(i / 100))
    expect(lit[0]).toBe(0)
    expect(lit[100]).toBe(LAMPS)
    expect(lit).toEqual([...lit].sort((a, b) => a - b))
  })
  it("draws whole lamps, and all of them at the end", () => {
    for (let n = 0; n <= LAMPS; n++) expect(lever.glowUpTo(n) % 3).toBe(0)
    expect(lever.glowUpTo(LAMPS)).toBe(lever.glow.attributes.position.count)
  })
})

describe("live props", () => {
  it("takes a value or a function, true as lit, and stays between 0 and 1", () => {
    expect(read(0.4)).toBe(0.4)
    expect(read(() => 0.4)).toBe(0.4)
    expect(read(true)).toBe(1)
    expect(read(-1)).toBe(0)
    expect(read(() => 1.3)).toBe(1)
  })
})
