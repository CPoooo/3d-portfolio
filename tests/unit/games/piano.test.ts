import { describe, expect, it } from "vitest"

import { hasBlack, HIGHEST, howMany, isBlack, keyAt, LOWEST, placeOf, TYPED, WHITES, whiteNote } from "@/games/piano/keys"
import { createPunch, createReader, createWaiter, endOf, LONGEST, QUIET, RINGS } from "@/games/piano/roll"
import { TUNES } from "@/games/piano/tunes"
import { drawNote, hzOf, RATE } from "@/games/piano/voice"

describe("the keys", () => {
  it("finds every key again from the middle of it", () => {
    for (let note = LOWEST; note <= HIGHEST; note++) expect(keyAt(placeOf(note), isBlack(note) ? 0.3 : 0.9)).toBe(note)
  })
  it("gives a white key its whole front, even beside a black one", () => {
    for (let i = 0; i < WHITES; i++) for (const x of [0.01, 0.5, 0.99]) expect(keyAt(i + x, 0.9)).toBe(whiteNote(i))
  })
  it("has five black keys to an octave, and nothing past the ends", () => {
    expect(Array.from({ length: 7 }, (_, i) => hasBlack(i)).filter(Boolean)).toHaveLength(5)
    expect(keyAt(-0.1, 0.9)).toBeNull()
    expect(keyAt(WHITES, 0.9)).toBeNull()
  })
  it("shows one octave on an upright phone, two on its side, and keys a finger can hit", () => {
    expect(howMany(366, 44)).toBe(8)
    expect(howMany(738, 44)).toBe(15)
    for (let w = 280; w < 1300; w += 7) expect(w / howMany(w, 44)).toBeGreaterThanOrEqual(44)
  })
  it("types a white key for every letter of the home row", () => {
    for (const code of ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"]) expect(isBlack(60 + TYPED[code])).toBe(false)
    for (const code of ["KeyW", "KeyE", "KeyT", "KeyY", "KeyU", "KeyO", "KeyP"]) expect(isBlack(60 + TYPED[code])).toBe(true)
  })
})

describe("the roll", () => {
  /** Plays C for half a second, waits, then plays E and G together. */
  function played() {
    const punch = createPunch()
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) punch.step(1 / 60)
    }
    punch.down(60, 0.8)
    run(0.5)
    punch.up(60)
    run(30)
    punch.down(64, 0.6)
    punch.down(67, 0.6)
    run(1)
    punch.up(64)
    punch.up(67)
    return punch
  }

  it("writes a hole for every note, as long as it was held", () => {
    const { holes } = played()
    expect(holes.map((h) => h.note)).toEqual([60, 64, 67])
    expect(holes[0].long).toBeCloseTo(0.5, 1)
    expect(holes[1].long).toBeCloseTo(1, 1)
  })
  it("stops the paper when nobody plays, so a long wait isn't on it", () => {
    expect(endOf(played().holes)).toBeLessThan(4)
  })
  it("stops the paper too when a key or the pedal stays down for good", () => {
    const punch = createPunch()
    punch.down(60, 0.8)
    for (let i = 0; i < 60 * 60; i++) punch.step(1 / 60)
    expect(punch.running).toBe(false)
    expect(punch.holes[0].long).toBe(RINGS)
    expect(punch.now).toBeLessThan(RINGS + QUIET + 0.1)
  })
  it("reads back exactly what was played, in order, however late a frame comes", () => {
    const { holes } = played()
    for (const frame of [1 / 120, 1 / 60, 0.4]) {
      const reader = createReader(holes)
      const down: number[] = []
      const held = new Set<number>()
      for (let t = -1; !reader.done; t += frame)
        for (const move of reader.until(t)) {
          if (move.down) down.push(move.note)
          held[move.down ? "add" : "delete"](move.note)
        }
      expect(down).toEqual([60, 64, 67])
      expect(held.size).toBe(0)
    }
  })
  it("lets go of a key before it strikes it again", () => {
    const reader = createReader([{ note: 60, at: 0, long: 1, force: 1 }, { note: 60, at: 1, long: 1, force: 1 }])
    expect(reader.until(1).map((m) => m.down)).toEqual([true, false, true])
  })
  it("runs out of paper in the end", () => {
    const punch = createPunch()
    punch.down(60, 1)
    punch.step(LONGEST + 1)
    punch.down(62, 1)
    expect(punch.holes).toHaveLength(1)
  })
  it("waits for each note of a tune, takes it a little early, and never calls one wrong", () => {
    const { tune } = TUNES[0]
    const waiter = createWaiter(tune)
    expect(waiter.play(tune[0].note + 1, 0)).toBeNull()
    expect(waiter.play(tune[1].note, 0)).toBeNull()
    for (const hole of [...tune].sort((a, b) => a.at - b.at)) {
      expect(waiter.wall).toBe(hole.at)
      expect(waiter.play(hole.note, hole.at - 0.05)).not.toBeNull()
    }
    expect(waiter.wall).toBe(Infinity)
  })
})

describe("the tunes", () => {
  it.each(TUNES.map((t) => [t.name, t] as const))("%s fits the keyboard, and no key is asked for while it is down", (_, t) => {
    expect(endOf(t.holes)).toBeLessThan(LONGEST)
    for (const h of t.holes) expect(h.note >= LOWEST && h.note <= HIGHEST && h.long > 0 && h.force > 0 && h.force <= 1).toBe(true)
    expect(t.tune.every((h) => t.holes.includes(h))).toBe(true)
  })
})

describe("the sound", () => {
  const near = (channel: Float32Array, hz: number) => {
    const n = Math.round(0.5 * RATE)
    let re = 0
    let im = 0
    for (let i = 0; i < n; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
      re += channel[i + 800] * w * Math.cos((2 * Math.PI * hz * i) / RATE)
      im += channel[i + 800] * w * Math.sin((2 * Math.PI * hz * i) / RATE)
    }
    return Math.hypot(re, im)
  }
  it.each([48, 60, 72])("note %i is in tune, starts and ends silent, and dies away", (note) => {
    const [left] = drawNote(note)
    const hz = hzOf(note)
    expect(near(left, hz)).toBeGreaterThan(4 * near(left, hz * 2 ** (40 / 1200)))
    expect(Math.abs(left[0])).toBeLessThan(1e-3)
    expect(Math.abs(left.at(-1)!)).toBeLessThan(1e-3)
    const loud = (from: number) => left.slice(from, from + 3000).reduce((s, x) => s + x * x, 0)
    expect(loud(2000)).toBeGreaterThan(8 * loud(RATE * 2))
    expect(left.every(Number.isFinite)).toBe(true)
  })
})
