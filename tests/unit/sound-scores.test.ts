import { describe, expect, it } from "vitest"

import { LEVER_LOOP_HZ, lengthOf, peakOf, RATE, render, renderLever, renderWaves, SCORES, WAVES_SECONDS } from "@/components/world/sound-scores"
import { BEAT_MS } from "@/lib/beats"
import { beatEvent, SOUNDS, type SoundId } from "@/lib/sound"
import type { Landmark } from "@/lib/world"

const takes = (Object.keys(SOUNDS) as SoundId[]).flatMap((id) => SCORES[id].map((score, i) => ({ name: `${id} ${i + 1}`, id, score })))

/** Share of a sound's energy above `hz`, by a two-pole high-pass. Rough, and enough to catch hiss or rumble. */
function shareAbove(x: Float32Array, hz: number) {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / RATE)
  let a = 0, b = 0, all = 0, high = 0
  for (const s of x) {
    a += (s - a) * k
    b += (s - a - b) * k
    all += s * s
    high += (s - a - b) ** 2
  }
  return high / all
}
const mean = (x: Float32Array) => x.reduce((a, b) => a + b, 0) / x.length

describe.each(takes)("$name", ({ id, score }) => {
  const x = render(score)
  it("peaks at exactly 1, so its rule alone sets how loud it is", () => {
    expect(peakOf(x)).toBeCloseTo(1, 5)
    expect(x.every(Number.isFinite)).toBe(true)
  })
  it("starts and ends at nothing, so it can't click", () => {
    expect(Math.abs(x[0])).toBeLessThan(0.01)
    expect(Math.abs(x[x.length - 1])).toBeLessThan(0.01)
    expect(Math.abs(mean(x))).toBeLessThan(0.02)
  })
  it("is short: a step under 0.2 s, anything else under 1.3 s", () => {
    expect(lengthOf(score)).toBeLessThan(id.startsWith("step") ? 0.2 : 1.3)
  })
  it("can be heard on a phone's small speaker, and doesn't hiss", () => {
    expect(shareAbove(x, 250)).toBeGreaterThan(0.25)
    expect(shareAbove(x, 6000)).toBeLessThan(0.2)
  })
  it("is the same every time it's drawn", () => {
    expect(render(score)).toEqual(x)
  })
})

it("ends each place's sound soon after its moment", () => {
  for (const [landmark, ms] of Object.entries(BEAT_MS) as [Landmark, number][])
    for (const score of SCORES[beatEvent(landmark)]) expect(lengthOf(score) * 1000).toBeLessThan(ms + 400)
})

it("gives steps and birds more than one take", () => {
  for (const id of ["step:grass", "step:sand", "step:rock", "step:water", "bird"] as const) {
    const all = SCORES[id].map((s) => render(s))
    expect(all.length).toBeGreaterThan(2)
    for (let i = 1; i < all.length; i++) expect(all[i]).not.toEqual(all[0])
  }
})

describe("the loops", () => {
  /** The jump from the last sample back to the first, against the jumps inside. */
  const seam = (x: Float32Array) => {
    let largest = 0
    for (let i = 1; i < x.length; i++) largest = Math.max(largest, Math.abs(x[i] - x[i - 1]))
    return Math.abs(x[0] - x[x.length - 1]) / largest
  }
  const loudness = (x: Float32Array, from: number, seconds: number) => {
    let sum = 0
    for (let i = 0; i < seconds * RATE; i++) sum += x[(Math.round(from * RATE) + i + x.length) % x.length] ** 2
    return Math.sqrt(sum / (seconds * RATE))
  }
  it("has waves that come and go, with no seam", () => {
    const [left, right] = renderWaves()
    expect(left.length).toBe(WAVES_SECONDS * RATE)
    expect(left).not.toEqual(right)
    expect(Math.max(peakOf(left), peakOf(right))).toBeCloseTo(1, 5)
    for (const x of [left, right]) {
      expect(seam(x)).toBeLessThanOrEqual(1)
      // As loud just before the seam as just after it.
      expect(loudness(x, -0.5, 0.5) / loudness(x, 0, 0.5)).toBeGreaterThan(0.6)
      expect(loudness(x, -0.5, 0.5) / loudness(x, 0, 0.5)).toBeLessThan(1.6)
      expect(loudness(x, 8.9, 0.5)).toBeGreaterThan(loudness(x, 6, 0.5) * 2)
    }
  })
  it("has a lever hum of whole turns", () => {
    const x = renderLever()
    expect(Number.isInteger(LEVER_LOOP_HZ)).toBe(true)
    expect(x.length).toBe(RATE)
    expect(seam(x)).toBeLessThanOrEqual(1)
  })
})
