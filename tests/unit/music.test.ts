import { describe, expect, it } from "vitest"

import { darkness, hzOf, LAYERS, midi, mixAt, PLACES, placeAt, type Voice } from "@/lib/music"
import { SOUNDS } from "@/lib/sound"
import { biomeWeights, beachAt } from "@/components/world/terrain"
import { beatsIn, CHIMES, highAt, notesFor, readLine, scaleOf, secondsIn, SLOW_BOAT as p } from "@/components/world/music-scores"
import { drawNote, drawRoom, HELD, soundsFor } from "@/components/world/music-voices"
import { lengthOf, peakOf, RATE, SCORES } from "@/components/world/sound-scores"

const UNPITCHED = new Set<Voice>(["drum", "shaker", "tap"])
const passes = [0, 1, 2, 3]

describe("the day", () => {
  it("is bright at noon, dark at midnight, and comes round to where it began", () => {
    expect(darkness(0)).toBe(0)
    expect(darkness(0.5)).toBe(1)
    expect(darkness(1)).toBeCloseTo(0, 10)
    expect(darkness(0.25)).toBeCloseTo(0.5, 10)
    expect(darkness(0.75)).toBeCloseTo(0.5, 10)
  })
  it.each(PLACES)("turns smoothly in the %s: no layer ever jumps", (place) => {
    let last = mixAt(place, 0)
    for (let i = 1; i <= 1000; i++) {
      const next = mixAt(place, darkness(i / 1000))
      for (const id of LAYERS) expect(Math.abs((next.layers[id] ?? 0) - (last.layers[id] ?? 0))).toBeLessThan(0.075)
      last = next
    }
  })
  it.each(PLACES)("always leaves something to hear in the %s", (place) => {
    for (const dark of [0, 0.5, 1]) expect(Object.keys(mixAt(place, dark).layers).length).toBeGreaterThanOrEqual(2)
  })
})

describe("walking about", () => {
  const at = (x: number, z: number, now = "beach" as (typeof PLACES)[number], toArcade = 99) => placeAt({ biomes: biomeWeights(x, z), beach: beachAt(x, z), toArcade, toMiddle: Math.hypot(x, z) }, now)
  it("finds all of the island's places, and the arcade above any of them", () => {
    const found = new Set<string>()
    for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) found.add(at(x, z))
    expect([...found].sort()).toEqual(["beach", "rocks", "trees"])
    expect(at(0, 0)).toBe("beach")
    expect(at(0, 0, "beach", 3)).toBe("arcade")
  })
  it("never flickers: standing still, it stays with what it chose", () => {
    for (let x = -20; x <= 20; x += 0.5)
      for (let z = -20; z <= 20; z += 0.5)
        for (const near of [6.9, 8, 99])
          for (const now of PLACES) {
            const once = at(x, z, now, near)
            expect(at(x, z, once, near)).toBe(once)
          }
  })
})

describe("Slow Boat", () => {
  it("lasts 40 to 60 seconds, and every bar of every line adds up", () => {
    expect(secondsIn(p)).toBeGreaterThan(40)
    expect(secondsIn(p)).toBeLessThan(60)
    for (const line of [p.pad, p.low, p.pick, p.riff, p.tune]) expect(readLine(p, line).length).toBeGreaterThan(15)
  })
  it("keeps every note inside its own time through", () => {
    for (const pass of passes)
      for (const n of notesFor(p, pass)) {
        expect(n.at).toBeGreaterThanOrEqual(0)
        expect(n.at).toBeLessThan(beatsIn(p))
        expect(n.amp).toBeGreaterThan(0)
        expect(n.amp).toBeLessThanOrEqual(1)
      }
  })
  it("never lets two notes grind: a semitone apart and held together, in any place, at any hour", () => {
    const grinds: string[] = []
    for (const place of PLACES)
      for (const dark of [0, 0.5, 1]) {
        const { layers } = mixAt(place, dark)
        for (const pass of passes) {
          const notes = notesFor(p, pass).filter((n) => layers[n.layer] && n.layer !== "pulse")
          notes.forEach((a, i) => {
            for (const b of notes.slice(i + 1, i + 60)) {
              const together = Math.min(a.at + a.held, b.at + b.held) - b.at
              const apart = Math.abs(a.note - b.note)
              if (together >= 0.75 && (apart === 1 || apart === 13)) grinds.push(`${place} beat ${b.at}: ${a.layer} ${a.note}, ${b.layer} ${b.note}`)
            }
          })
        }
      }
    expect(grinds).toEqual([])
  })
  it("rests: over one round the tune is silent in half of the music", () => {
    const tunes = passes.map((pass) => notesFor(p, pass).filter((n) => n.layer === "tune-beach").length)
    expect(tunes[0]).toBeGreaterThan(tunes[1])
    expect(tunes[1] + tunes[2]).toBe(tunes[0])
    expect(tunes[3]).toBe(0)
  })
  it("has eight rising notes for transitions, and high notes for every beat", () => {
    const scale = scaleOf(p)
    expect(scale).toHaveLength(8)
    expect([...scale].sort((a, b) => a - b)).toEqual(scale)
    for (let b = 0; b < beatsIn(p); b++) expect(highAt(p, b).length).toBeGreaterThan(1)
  })
})

/** How far a drawn note is from the pitch it should have, in cents: the strongest frequency within a semitone. */
function centsOff(x: Float32Array, hz: number) {
  const from = Math.round(0.08 * RATE)
  const n = Math.min(x.length - from, Math.round(0.8 * RATE))
  let best = 0, at = 0
  for (let c = -100; c <= 100; c += 4) {
    const w = (2 * Math.PI * hz * 2 ** (c / 1200)) / RATE
    let re = 0, im = 0
    for (let i = 0; i < n; i++) {
      const s = x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))
      re += s * Math.cos(w * i)
      im += s * Math.sin(w * i)
    }
    const power = re * re + im * im
    if (power > best) [best, at] = [power, c]
  }
  return at
}

describe("the band", () => {
  const used = new Map<string, { voice: Voice; note: number }>()
  for (const n of notesFor(p, 0)) used.set(`${n.voice} ${n.note}`, n)
  const notes = [...used.values()]

  it("plays every written note in tune", () => {
    const sour = notes.filter((n) => !UNPITCHED.has(n.voice)).map((n) => ({ ...n, off: centsOff(drawNote(n.voice, n.note, 1), hzOf(n.note)) })).filter((n) => Math.abs(n.off) > 12)
    expect(sour.map((n) => `${n.voice} ${n.note}: ${n.off}`)).toEqual([])
  }, 30_000)
  it("starts and ends every note at nothing, so none can click", () => {
    for (const { voice, note } of notes) {
      const x = drawNote(voice, note, 1)
      expect(x.every(Number.isFinite)).toBe(true)
      expect(peakOf(x)).toBeCloseTo(1, 5)
      expect(Math.abs(x[0])).toBeLessThan(0.01)
      expect(Math.abs(x[x.length - 1])).toBeLessThan(0.01)
      expect(x.length / RATE).toBeCloseTo(soundsFor(voice, 1), 1)
    }
  })
  it("holds only what is blown or bowed", () => {
    expect([...HELD].sort()).toEqual(["pad"])
  })
  it("stands in a room that dies away", () => {
    const [left, right] = drawRoom(8000)
    expect(left.length).toBe(right.length)
    expect(peakOf(left.subarray(-400))).toBeLessThan(peakOf(left) * 0.01)
  })
  it("knows its note names", () => {
    expect([midi("C4"), midi("A4"), midi("Eb4"), midi("F#5")]).toEqual([60, 69, 63, 78])
    expect(() => midi("H2")).toThrow()
  })
})

describe.each(Object.entries(CHIMES))("%s", (id, notes) => {
  it("is over within 1.2 s, paper and notes together", () => {
    expect(lengthOf(SCORES[id as keyof typeof SOUNDS][0])).toBeLessThan(1.2)
    for (const n of notes) {
      expect(n.at).toBeLessThan(1.2)
      expect(n.step).toBeLessThan(scaleOf(p).length)
    }
  })
})
