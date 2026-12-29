import { describe, expect, it } from "vitest"

import { landAt, STREAM } from "@/components/world/land"
import { SEA_LEVEL } from "@/components/world/terrain"
import { againstCurrent, feetAt, FLOAT_DEPTH, OPEN_SEA, SWIM_OUT, waterPace, wetness } from "@/lib/water"
import { inland } from "@/lib/coast"
import { dist, type Vec2 } from "@/lib/walk"

/** Spec 41: the sea is somewhere you can go. */

const rays = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((a): Vec2 => [Math.sin(a), Math.cos(a)])

describe("walking into the sea", () => {
  it("goes from dry to floating without a step, wherever there is a beach", () => {
    for (const [x, z] of rays) {
      const at = (r: number): Vec2 => [x * r, -58 + z * r]
      const shore = 100 + inland(at(100))
      // Off the cove and the stream there is no plain beach, and the plateau ends in a cliff.
      if ((z < 0 && Math.abs(x) < 0.45) || dist(at(shore), STREAM.at(-1)!) < 14 || landAt(...at(shore - 6)) > 4) continue
      let last: number | null = null
      for (let r = shore; r < shore + SWIM_OUT; r += 0.1) {
        const feet = feetAt(landAt(...at(r)), SEA_LEVEL)
        if (last !== null) expect(Math.abs(feet - last)).toBeLessThan(0.12)
        last = feet
      }
      expect(wetness(landAt(...at(shore + 6)), SEA_LEVEL)).toBe(1)
      expect(last).toBeCloseTo(SEA_LEVEL - FLOAT_DEPTH)
    }
  })
  it("slows them down a little, and never stops them", () => {
    expect(waterPace(0)).toBe(1)
    expect(waterPace(1)).toBeGreaterThan(0.65)
  })
})

/** Straight out from the beach below the plaza, and from there along it. */
const BEACH = 23
const out = (at: Vec2) => -inland(at)

describe("the current", () => {
  it("is not there near the island", () => {
    expect(againstCurrent([0, BEACH], [0.05, BEACH + 0.1])).toEqual([0.05, BEACH + 0.1])
    expect(againstCurrent([0, 0], [0, -0.1])).toEqual([0, -0.1])
  })
  it("slows whoever swims out, with no wall to bump into", () => {
    let at: Vec2 = [0, BEACH + OPEN_SEA - 1]
    let last = 0.1
    for (let i = 0; i < 3000; i++) {
      const next = againstCurrent(at, [at[0], at[1] + 0.1])
      const step = next[1] - at[1]
      expect(step).toBeLessThanOrEqual(last + 1e-9)
      expect(last - step).toBeLessThan(0.004)
      ;[at, last] = [next, step]
    }
    expect(out(at)).toBeGreaterThan(SWIM_OUT - 1)
    expect(out(at)).toBeLessThanOrEqual(SWIM_OUT + 1e-9)
  })
  it("lets them back in, and along, at full pace", () => {
    const far = BEACH + OPEN_SEA + 6
    expect(againstCurrent([0, far], [0, far - 0.1])[1]).toBeCloseTo(far - 0.1)
    expect(againstCurrent([0, far], [0.1, far])[0]).toBeGreaterThan(0.095)
  })
  it("holds them however fast they come, from every side of the land", () => {
    for (const [x, z] of rays) {
      let at: Vec2 = [0, -58]
      for (let i = 0; i < 300; i++) at = againstCurrent(at, [at[0] + x * 0.9, at[1] + z * 0.9])
      expect(out(at)).toBeLessThanOrEqual(SWIM_OUT + 1e-9)
      expect(out(at)).toBeGreaterThan(OPEN_SEA)
    }
  })
})
