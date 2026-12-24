import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { catchUp, MAX_DAYS_PER_SECOND, nearestTurn, timeOfDay } from "@/lib/time-of-day"

const FRAME = 1 / 60

describe("the one time of day", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 24, 12, 30))
  })
  afterEach(() => {
    timeOfDay.followClock()
    vi.useRealTimers()
  })

  it("follows the visitor's clock until a hand turns it, and again when told to", () => {
    expect(timeOfDay.get()).toBeCloseTo(0, 6)
    vi.setSystemTime(new Date(2026, 11, 24, 18, 37, 30))
    expect(timeOfDay.get()).toBeCloseTo(0.25, 6)
    expect(timeOfDay.byHand()).toBe(false)

    timeOfDay.turnBy(0.25)
    vi.setSystemTime(new Date(2026, 11, 24, 21, 0))
    expect(timeOfDay.get()).toBeCloseTo(0.5, 6)
    expect(timeOfDay.byHand()).toBe(true)

    timeOfDay.followClock()
    vi.setSystemTime(new Date(2026, 11, 24, 12, 30))
    expect(timeOfDay.get()).toBeCloseTo(0, 6)
  })

  it("counts whole turns, forwards and back", () => {
    for (let i = 0; i < 10; i++) timeOfDay.turnBy(0.25)
    expect(timeOfDay.get()).toBeCloseTo(2.5, 6)
    for (let i = 0; i < 14; i++) timeOfDay.turnBy(-0.25)
    expect(timeOfDay.get()).toBeCloseTo(-1, 6)
  })

  it("tells whoever listens when a hand moves it, and stops when they leave", () => {
    const heard = vi.fn()
    const leave = timeOfDay.subscribe(heard)
    timeOfDay.turnBy(0.1)
    timeOfDay.followClock()
    timeOfDay.followClock()
    expect(heard).toHaveBeenCalledTimes(2)
    leave()
    timeOfDay.turnBy(0.1)
    expect(heard).toHaveBeenCalledTimes(2)
  })
})

describe("catching up with the wheel", () => {
  /** Frames until it arrives. */
  const run = (from: number, to: number) => {
    let shown = from
    let frames = 0
    for (; shown !== to && frames < 10_000; frames++) shown = catchUp(shown, to, FRAME)
    return frames
  }

  it("feels live: a small nudge is most of the way there in a tenth of a second", () => {
    let shown = 0
    for (let i = 0; i < 6; i++) shown = catchUp(shown, 0.02, FRAME)
    expect(shown).toBeGreaterThan(0.014)
    expect(run(0, 0.02)).toBeLessThan(60)
  })

  it("never shows more days a second than is safe, however hard the wheel is spun", () => {
    let shown = 0
    for (let i = 0; i < 60; i++) shown = catchUp(shown, 100, FRAME)
    expect(shown).toBeCloseTo(MAX_DAYS_PER_SECOND, 6)
    // One day is one flash, light to dark and back. Three a second is the limit.
    expect(MAX_DAYS_PER_SECOND).toBeLessThan(3)
  })

  it("arrives, and never goes past", () => {
    for (const to of [0.5, -0.5, 1.5]) {
      let shown = 0
      for (let i = 0; i < 600; i++) {
        const next = catchUp(shown, to, FRAME)
        expect(Math.abs(to - next)).toBeLessThanOrEqual(Math.abs(to - shown))
        shown = next
      }
      expect(shown).toBe(to)
    }
  })

  it("goes back to the clock the short way round", () => {
    expect(nearestTurn(3.9, 0.1)).toBeCloseTo(-0.1, 9)
    expect(nearestTurn(3.2, 0.1)).toBeCloseTo(0.2, 9)
    expect(nearestTurn(-1.4, 0.5)).toBeCloseTo(0.6, 9)
  })
})
