import { describe, expect, it } from "vitest"
import { SCALE, createSheet, paint } from "@/games/sand/draw"
import { FINDS, foundCount, readFinds } from "@/games/sand/finds"
import { Cell, Seen, createWorld, put } from "@/games/sand/world"

const pixel = (sheet: ReturnType<typeof createSheet>, x: number, y: number) => {
  const value = sheet.pixels[y * sheet.width + x]
  return { r: value & 255, g: (value >> 8) & 255, b: (value >> 16) & 255, alpha: value >>> 24 }
}

describe("the paper look", () => {
  it("leaves an empty box see-through, so the sky shows", () => {
    const world = createWorld(12, 12)
    const sheet = createSheet(world)
    paint(world, sheet)
    expect(sheet.pixels.every((p) => p === 0)).toBe(true)
  })

  it("draws every kind of cell in its own colour", () => {
    const seen = new Set<number>()
    const kinds = Object.values(Cell).filter((k) => k !== Cell.Empty)
    for (const kind of kinds) {
      const world = createWorld(9, 9)
      for (let y = 3; y < 6; y++) for (let x = 3; x < 6; x++) put(world, x, y, kind, kind === Cell.Fire ? 60 : 0)
      const sheet = createSheet(world)
      paint(world, sheet)
      expect(pixel(sheet, 4 * SCALE + 1, 4 * SCALE + 1).alpha).toBeGreaterThan(100)
      seen.add(sheet.pixels[(4 * SCALE + 1) * sheet.width + 4 * SCALE + 1])
    }
    // A stem and its growing tip are one piece of paper.
    expect(seen.size).toBe(kinds.length - 1)
  })

  it("cuts a stair into a slope", () => {
    const world = createWorld(12, 12)
    for (let y = 0; y < 12; y++) for (let x = 0; x < y; x++) put(world, x, y, Cell.Stone)
    const sheet = createSheet(world)
    paint(world, sheet)
    // The inside corner of the step at (6, 6) is filled in, and its far corner is still open.
    expect(sheet.inks[(6 * SCALE + 2) * sheet.width + 6 * SCALE]).toBeGreaterThan(0)
    expect(sheet.inks[6 * SCALE * sheet.width + 6 * SCALE + 2]).toBe(0)
  })

  it("lights the top edge and drops a shadow, but not from a flame", () => {
    const shadowOf = (kind: number) => {
      const world = createWorld(12, 12)
      for (let y = 4; y < 7; y++) for (let x = 4; x < 7; x++) put(world, x, y, kind, 60)
      const sheet = createSheet(world)
      paint(world, sheet)
      return { below: pixel(sheet, 6 * SCALE + 1, 7 * SCALE + 2), edge: pixel(sheet, 5 * SCALE + 1, 4 * SCALE), middle: pixel(sheet, 5 * SCALE + 1, 5 * SCALE) }
    }
    const stone = shadowOf(Cell.Stone)
    expect(stone.below.alpha).toBeGreaterThan(30)
    expect(stone.below.alpha).toBeLessThan(90)
    expect(stone.edge.r).toBeGreaterThan(stone.middle.r)
    expect(shadowOf(Cell.Fire).below.alpha).toBe(0)
  })
})

describe("finds", () => {
  it("has one for everything the world can notice, each with its own words", () => {
    expect(FINDS.map((f) => f.bit).sort((a, b) => a - b)).toEqual(Object.values(Seen))
    expect(new Set(FINDS.map((f) => f.name)).size).toBe(FINDS.length)
    expect(new Set(FINDS.map((f) => f.hint)).size).toBe(FINDS.length)
  })

  it("reads what was saved, and shrugs at anything odd", () => {
    expect(foundCount(readFinds("5"))).toBe(2)
    for (const odd of [null, "", "cheese", "-1", "1.5", "NaN"]) expect(readFinds(odd)).toBe(0)
    expect(foundCount(readFinds("99999"))).toBeLessThanOrEqual(FINDS.length)
  })
})
