import { describe, expect, it } from "vitest"

import { landAt, STREAM } from "@/components/world/land"
import { SEA_LEVEL } from "@/components/world/terrain"
import { againstCurrent, feetAt, FLOAT_DEPTH, OPEN_SEA, SWIM_OUT, swimHand, tide, waterPace, wetness } from "@/lib/water"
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
    const far = BEACH + OPEN_SEA + 3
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

describe("the tide", () => {
  const at = (d: number): Vec2 => [0, BEACH + d]
  it("isn't there in the shallows, and grows from nothing past them", () => {
    expect(tide(at(OPEN_SEA - 0.1))).toBeNull()
    expect(Math.hypot(...tide(at(OPEN_SEA + 0.2))!)).toBeLessThan(0.05)
    expect(tide(at(SWIM_OUT))![1]).toBeLessThan(-1.5)
  })
  it("brings whoever stops swimming back to the shallows, and stops whoever doesn't in sight of them", () => {
    let still = at(SWIM_OUT - 0.5)
    let keen = at(OPEN_SEA)
    for (let i = 0; i < 60 * 40; i++) {
      const a = tide(still)
      if (a) still = [still[0] + a[0] / 60, still[1] + a[1] / 60]
      const b = tide(keen) ?? [0, 0]
      const next = againstCurrent(keen, [keen[0], keen[1] + 4.5 / 60])
      keen = [next[0] + b[0] / 60, next[1] + b[1] / 60]
    }
    expect(still[1]).toBeLessThan(at(OPEN_SEA + 0.8)[1])
    expect(keen[1]).toBeLessThan(at(SWIM_OUT - 0.9)[1])
  })
})

describe("the stroke", () => {
  it("keeps both hands within an arm's reach of the shoulder", () => {
    for (let p = 0; p < 7; p += 0.2) for (const speed of [0, 0.5, 1]) {
      const [out, up, ahead] = swimHand(p, speed)
      expect(Math.hypot(out - 0.27, up - 1.02, ahead)).toBeLessThan(0.95)
    }
  })
})
