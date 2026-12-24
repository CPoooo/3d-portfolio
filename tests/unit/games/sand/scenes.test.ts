import { describe, expect, it } from "vitest"
import { SCENES, createScene } from "@/games/sand/scenes"
import { Cell, Seen, count, pour, step } from "@/games/sand/world"

const SIZES = [
  [80, 90],
  [114, 170],
  [240, 130],
] as const

describe("scenes", () => {
  for (const [w, h] of SIZES) {
    it(`the cove grows by itself within ten seconds at ${w} x ${h}`, () => {
      const world = createScene(0, w, h, 11)
      for (let n = 0; n < 600; n++) step(world)
      expect(world.seen & Seen.Sprout).toBeTruthy()
      expect(count(world, Cell.Stem)).toBeGreaterThan(8)
      expect(count(world, Cell.Water)).toBeGreaterThan(w)
    })

    it(`the hourglass runs through its neck and keeps its sand at ${w} x ${h}`, () => {
      const world = createScene(1, w, h, 11)
      const all = count(world, Cell.Sand)
      const lower = () => {
        let n = 0
        for (let i = Math.floor(h * 0.6) * w; i < w * h; i++) if (world.kind[i] === Cell.Sand) n++
        return n
      }
      expect(all).toBeGreaterThan(300)
      expect(lower()).toBe(0)
      for (let n = 0; n < 6000; n++) step(world)
      expect(count(world, Cell.Sand)).toBe(all)
      expect(lower()).toBeGreaterThan(all * 0.9)
    })

    it(`the tank holds until the plug goes, then waters every ledge at ${w} x ${h}`, () => {
      const world = createScene(2, w, h, 11)
      for (let n = 0; n < 400; n++) step(world)
      expect(count(world, Cell.Stem)).toBe(0)
      const x = Math.round(w * 0.46) - 5
      const y = Math.round(h * 0.3) + 1
      pour(world, "rubber", x, y, x, y, 4)
      for (let n = 0; n < 4000; n++) step(world)
      const grown = [0.5, 0.7, 0.9].map((edge) => {
        let stems = 0
        for (let row = Math.floor(h * (edge - 0.18)); row < h * edge; row++)
          for (let c = 0; c < w; c++) if (world.kind[row * w + c] === Cell.Stem) stems++
        return stems
      })
      for (const stems of grown) expect(stems).toBeGreaterThan(0)
    })
  }

  it("each has its own name", () => {
    expect(new Set(SCENES.map((s) => s.name)).size).toBe(SCENES.length)
  })
})
