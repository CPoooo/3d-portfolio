import { describe, expect, it } from "vitest"

import { JUMP_BUFFER, jumpFrame, type Jump } from "@/lib/jump"

const standing: Jump = { y: 0, vy: 0, wanted: 0 }
/** One jump from a standing start: its frames, until the feet are down again. */
function fly(dt: number, from: Jump = { ...standing, wanted: JUMP_BUFFER }) {
  const frames = [jumpFrame(from, dt)]
  while (!frames.at(-1)!.landed && frames.length < 1000) frames.push(jumpFrame(frames.at(-1)!, dt))
  return frames
}

describe("the jump", () => {
  it("leaves the ground at once, goes up about 1.4, and lands exactly on the ground", () => {
    const frames = fly(1 / 60)
    expect(frames[0].left).toBe(true)
    expect(frames[0].y).toBeGreaterThan(0)
    expect(Math.max(...frames.map((f) => f.y))).toBeCloseTo(1.41, 1)
    expect(frames.at(-1)).toMatchObject({ y: 0, vy: 0, landed: true })
  })
  it("is as high and as long on a slow screen as on a fast one", () => {
    for (const rate of [20, 30, 144]) {
      const frames = fly(1 / rate)
      expect(Math.max(...frames.map((f) => f.y))).toBeCloseTo(1.41, 1)
      expect(frames.length / rate).toBeGreaterThan(0.58)
      expect(frames.length / rate).toBeLessThan(0.67)
    }
  })
  it("can't be done again in the air, but a press just before landing counts", () => {
    const early = fly(1 / 60).slice(0, 10).at(-1)!
    expect(fly(1 / 60, { ...early, wanted: JUMP_BUFFER }).some((f) => f.left)).toBe(false)
    const late = fly(1 / 60).at(-4)!
    const down = fly(1 / 60, { ...late, wanted: JUMP_BUFFER }).at(-1)!
    expect(jumpFrame(down, 1 / 60).left).toBe(true)
  })
  it("does nothing until it is asked", () => {
    expect(jumpFrame(standing, 1 / 60)).toMatchObject({ y: 0, left: false, landed: false })
  })
})
