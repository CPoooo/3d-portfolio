import { describe, expect, it } from "vitest"

import { random as fishing } from "@/games/fishing/sim"
import { pick, seeded } from "@/lib/random"

describe("seeded", () => {
  it("never changes: the island's scenery and the games' rounds are laid out by these numbers", () => {
    const r = seeded(42)
    expect([r(), r(), r()]).toEqual([0.6011037519201636, 0.44829055899754167, 0.8524657934904099])
  })

  it("gives different runs for different seeds, and stays from 0 up to 1", () => {
    const [a, b] = [seeded(1), seeded(2)]
    const first = Array.from({ length: 5000 }, a)
    expect(first).not.toEqual(Array.from({ length: 5000 }, b))
    expect(Math.min(...first)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...first)).toBeLessThan(1)
    expect(first.reduce((x, y) => x + y) / first.length).toBeCloseTo(0.5, 1)
  })

  it("matches the fishing game's own copy, which keeps its place inside the saved game", () => {
    const [r, game] = [seeded(7), { rng: 7 }]
    for (let i = 0; i < 100; i++) expect(fishing(game)).toBe(r())
  })
})

describe("pick", () => {
  it("can choose anything on the list, first and last included", () => {
    const list = ["a", "b", "c"]
    expect([0, 0.34, 0.99999].map((n) => pick(() => n, list))).toEqual(list)
  })
})
