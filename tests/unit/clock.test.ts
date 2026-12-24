import { describe, expect, it } from "vitest"

import { POINTER, RIM, SEA, SKY, svgPath, TURNING_SKY, type Point } from "@/lib/clock-face"
import { angleAt, angleStep, drag, grab, letGo, runOn } from "@/lib/spin"
import { phaseAt } from "@/lib/sky-time"
import { MAX_DAYS_PER_SECOND } from "@/lib/time-of-day"

const FRAME = 1 / 60

describe("a hand on the wheel", () => {
  it("measures angles clockwise from the top, as a clock does", () => {
    expect(angleAt(50, 0, 50, 50)).toBeCloseTo(0)
    expect(angleAt(100, 50, 50, 50)).toBeCloseTo(0.25)
    expect(angleAt(50, 100, 50, 50)).toBeCloseTo(0.5)
    expect(angleAt(0, 50, 50, 50)).toBeCloseTo(0.75)
  })

  it("goes the short way past the top, both ways", () => {
    expect(angleStep(0.98, 0.03)).toBeCloseTo(0.05)
    expect(angleStep(0.03, 0.98)).toBeCloseTo(-0.05)
  })

  it("turns one whole day for one whole turn of the finger", () => {
    const grip = grab(0.4)
    let turned = 0
    for (let i = 1; i <= 60; i++) turned += drag(grip, (0.4 + i / 60) % 1, i * FRAME)
    expect(turned).toBeCloseTo(1)
  })

  it("runs on after a flick and comes to rest, but not when the finger stopped first", () => {
    const grip = grab(0)
    for (let i = 1; i <= 6; i++) drag(grip, i * 0.01, i * FRAME)
    const flick = letGo(grip, 6 * FRAME)
    expect(flick).toBeGreaterThan(0.4)
    expect(letGo(grip, 6 * FRAME + 0.3)).toBe(0)

    let [speed, turned, frames] = [flick, 0, 0]
    while (speed && frames++ < 600) {
      const next = runOn(speed, FRAME)
      turned += next.step
      speed = next.speed
    }
    expect(speed).toBe(0)
    expect(turned).toBeGreaterThan(0.1)
    expect(turned).toBeLessThan(0.5)
  })

  it("runs on just as far at 30 frames a second as at 120", () => {
    const far = (dt: number) => {
      let [speed, turned] = [1, 0]
      while (speed) {
        const next = runOn(speed, dt)
        turned += next.step
        speed = next.speed
      }
      return turned
    }
    expect(far(1 / 30)).toBeCloseTo(far(1 / 120), 2)
  })

  it("never lets a wild flick go faster than the sky may change", () => {
    const grip = grab(0)
    for (let i = 1; i <= 5; i++) drag(grip, (i * 0.4) % 1, i * FRAME)
    expect(Math.abs(letGo(grip, 5 * FRAME))).toBeLessThanOrEqual(MAX_DAYS_PER_SECOND)
  })
})

describe("the clock's face", () => {
  const reach = (points: readonly Point[]) => Math.max(...points.map(([x, y]) => Math.hypot(x, y)))

  it("keeps the sky and the sea inside the rim, and only the pointer stands out", () => {
    for (const { points } of [...TURNING_SKY, ...SEA]) expect(reach(points)).toBeLessThan(SKY * 1.04)
    for (const { points } of RIM) expect(reach(points)).toBeLessThan(1.04)
    expect(Math.max(...POINTER.map((s) => reach(s.points)))).toBeGreaterThan(1.1)
  })

  /** The colour of the topmost sheet under the pointer when the wheel stands at `turn`. */
  function under(turn: number) {
    const [x, y] = [-Math.sin(turn * 2 * Math.PI) * SKY * 0.97, Math.cos(turn * 2 * Math.PI) * SKY * 0.97]
    return TURNING_SKY.filter(({ points }) => inside([x, y], points)).at(-1)?.color
  }

  it("shows under the pointer the sky the island has at that hour", () => {
    const colours = { day: "#79c3fb", dusk: "#ff9a5c", night: "#1a2f63", dawn: "#f0a9c4" }
    for (const turn of [0, 0.25, 0.5, 0.75]) expect(under(turn), `at ${turn}`).toBe(colours[phaseAt(turn)])
  })

  it("has the sun under the pointer at noon, and the moon at midnight", () => {
    const middle = (sheet: { points: readonly Point[] }) => {
      const ys = sheet.points.map((p) => p[1])
      return (Math.max(...ys) + Math.min(...ys)) / 2
    }
    const sun = TURNING_SKY.find((s) => s.color === "#ffc23d")!
    expect(middle(sun)).toBeGreaterThan(0.4)
    expect(middle(TURNING_SKY.at(-1)!)).toBeLessThan(-0.4)
  })

  it("draws the same sheets for the page, with y going down", () => {
    expect(svgPath([[0, 1], [0.5, 0], [-0.5, 0]])).toBe("M0.0 -100.0L50.0 0.0L-50.0 0.0Z")
    for (const { points } of [...RIM, ...TURNING_SKY, ...SEA, ...POINTER]) expect(svgPath(points)).not.toContain("NaN")
  })
})

function inside([x, y]: Point, shape: readonly Point[]) {
  let hit = false
  shape.forEach(([x1, y1], i) => {
    const [x2, y2] = shape[(i + 1) % shape.length]
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit
  })
  return hit
}
