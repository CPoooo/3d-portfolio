import { describe, expect, it } from "vitest"

import { PITCH_ROTATION } from "@/lib/lineup"
import { PITCHES, plateCrossing, positionAt, simulatePitch, type PitchSpec } from "@/lib/pitch-physics"

const fly = (spec: PitchSpec) => simulatePitch(spec)
const noSpin = (spec: PitchSpec): PitchSpec => ({ ...spec, rpm: 0 })

describe("simulatePitch", () => {
  it("backspin holds a fastball up against the same pitch with no spin", () => {
    const fb = PITCHES["four-seam"]
    expect(plateCrossing(fly(fb))[1]).toBeGreaterThan(plateCrossing(fly(noSpin(fb)))[1] + 0.15)
  })

  it("topspin makes a curveball drop more than with no spin", () => {
    const cb = PITCHES.curveball
    expect(plateCrossing(fly(cb))[1]).toBeLessThan(plateCrossing(fly(noSpin(cb)))[1] - 0.15)
  })

  it("a slider breaks sideways and a knuckleball does not", () => {
    expect(Math.abs(plateCrossing(fly(PITCHES.slider))[0])).toBeGreaterThan(0.1)
    expect(Math.abs(plateCrossing(fly(PITCHES.knuckleball))[0])).toBeLessThan(1e-9)
  })

  it.each(PITCH_ROTATION)("%s reaches the plate in a believable time and slows down", (type) => {
    const f = fly(PITCHES[type])
    expect(f.duration).toBeGreaterThan(0.35)
    expect(f.duration).toBeLessThan(0.6)
    const first = f.samples[0].vel
    const last = f.samples[f.samples.length - 1].vel
    expect(Math.hypot(...last)).toBeLessThan(Math.hypot(...first))
    const y = plateCrossing(f)[1]
    expect(y).toBeGreaterThan(0) // still in the air at the plate
    expect(y).toBeLessThan(1.8)
  })

  it("is deterministic and interpolates smoothly", () => {
    const a = fly(PITCHES.cutter)
    const b = fly(PITCHES.cutter)
    expect(plateCrossing(a)).toEqual(plateCrossing(b))
    const mid = positionAt(a, a.duration / 2)
    expect(mid[2]).toBeGreaterThan(5)
    expect(mid[2]).toBeLessThan(12)
    expect(positionAt(a, -1)).toEqual(a.samples[0].pos)
    expect(positionAt(a, 99)).toEqual(plateCrossing(a))
  })
})
