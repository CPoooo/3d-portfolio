import { describe, expect, it } from "vitest"

import { isDrag, readStick, STICK_DEAD, STICK_MAX_SPEED, STICK_MIN_SPEED, STICK_RANGE } from "@/lib/joystick"

/** Spec 17: a floating thumbstick that slides flat, steers 360° and runs at the edge. */

describe("readStick", () => {
  it("does nothing at the centre or inside the dead zone", () => {
    expect(readStick(0, 0).speed).toBe(0)
    const r = readStick(STICK_RANGE * STICK_DEAD * 0.9, 0)
    expect(r.speed).toBe(0)
    expect(r.dir).toEqual([0, 0])
  })
  it("walks slowly just past the dead zone and runs at the edge", () => {
    const nudge = readStick(STICK_RANGE * (STICK_DEAD + 0.05), 0)
    expect(nudge.speed).toBeGreaterThanOrEqual(STICK_MIN_SPEED)
    expect(nudge.speed).toBeLessThan(0.5)
    expect(readStick(STICK_RANGE, 0).speed).toBeCloseTo(STICK_MAX_SPEED)
    expect(STICK_MAX_SPEED).toBeGreaterThan(1)
  })
  it("gets faster the further the knob is from the centre", () => {
    let last = 0
    for (let d = STICK_RANGE * STICK_DEAD + 1; d <= STICK_RANGE; d += 4) {
      const s = readStick(0, d).speed
      expect(s).toBeGreaterThanOrEqual(last)
      last = s
    }
  })
  it("clamps the knob inside the base but keeps the direction", () => {
    const r = readStick(300, 400)
    expect(Math.hypot(...r.knob)).toBeCloseTo(STICK_RANGE)
    expect(r.dir[0]).toBeCloseTo(0.6)
    expect(r.dir[1]).toBeCloseTo(0.8)
    expect(r.speed).toBeCloseTo(STICK_MAX_SPEED)
  })
  it("steers in every direction: screen right is +x, screen up is -z (away from the camera)", () => {
    expect(readStick(40, 0).dir).toEqual([1, 0])
    expect(readStick(0, -40).dir).toEqual([0, -1])
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
      const r = readStick(Math.cos(a) * 40, Math.sin(a) * 40)
      expect(Math.hypot(...r.dir)).toBeCloseTo(1)
      expect(Math.atan2(r.dir[1], r.dir[0])).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)))
    }
  })
})

describe("isDrag", () => {
  it("treats a still finger as a tap and a moving one as a drag", () => {
    expect(isDrag(3, 4)).toBe(false)
    expect(isDrag(12, 0)).toBe(true)
  })
})
