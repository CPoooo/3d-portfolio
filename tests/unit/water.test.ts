import { describe, expect, it } from "vitest"

import { heightAt, SEA_LEVEL } from "@/components/world/terrain"
import { againstCurrent, feetAt, FLOAT_DEPTH, OPEN_SEA, SWIM_RADIUS, waterPace, wetness } from "@/lib/water"
import { len, type Vec2 } from "@/lib/walk"

/** Spec 40: the sea is somewhere you can go. */

const rays = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((a): Vec2 => [Math.sin(a), Math.cos(a)])

describe("walking into the sea", () => {
  it("goes from dry to floating without a step, all round the island", () => {
    for (const [x, z] of rays) {
      let last = feetAt(heightAt(x * 18, z * 18), SEA_LEVEL)
      for (let r = 18; r < SWIM_RADIUS; r += 0.1) {
        const feet = feetAt(heightAt(x * r, z * r), SEA_LEVEL)
        expect(Math.abs(feet - last)).toBeLessThan(0.09)
        last = feet
      }
      expect(wetness(heightAt(x * 18, z * 18), SEA_LEVEL)).toBe(0)
      expect(wetness(heightAt(x * 30, z * 30), SEA_LEVEL)).toBe(1)
      expect(last).toBeCloseTo(SEA_LEVEL - FLOAT_DEPTH)
    }
  })
  it("slows them down a little, and never stops them", () => {
    expect(waterPace(0)).toBe(1)
    expect(waterPace(1)).toBeGreaterThan(0.65)
  })
})

describe("the current", () => {
  const swim = (from: Vec2, dir: Vec2, seconds: number) => {
    let at = from
    for (let i = 0; i < seconds * 60; i++) at = againstCurrent(at, [at[0] + dir[0] * 0.1, at[1] + dir[1] * 0.1])
    return at
  }
  it("is not there near the island", () => {
    expect(againstCurrent([20, 0], [20.1, 0.05])).toEqual([20.1, 0.05])
  })
  it("slows whoever swims out, with no wall to bump into", () => {
    let at: Vec2 = [OPEN_SEA - 1, 0]
    let last = 0.1
    for (let i = 0; i < 2000; i++) {
      const next = againstCurrent(at, [at[0] + 0.1, 0])
      const step = next[0] - at[0]
      expect(step).toBeLessThanOrEqual(last + 1e-9)
      expect(last - step).toBeLessThan(0.004)
      ;[at, last] = [next, step]
    }
    expect(at[0]).toBeGreaterThan(SWIM_RADIUS - 1)
    expect(at[0]).toBeLessThanOrEqual(SWIM_RADIUS)
  })
  it("lets them back in, and along, at full pace", () => {
    const home = againstCurrent([38, 0], [37.9, 0])
    expect(home[0]).toBeCloseTo(37.9)
    const along = againstCurrent([38, 0], [38, 0.1])
    expect(along[1]).toBeGreaterThan(0.095)
  })
  it("holds them however fast they come", () => {
    for (const dir of rays) expect(len(swim([0, 0], [dir[0] * 9, dir[1] * 9], 5))).toBeLessThanOrEqual(SWIM_RADIUS + 1e-9)
  })
})
