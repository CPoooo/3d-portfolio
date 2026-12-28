import { describe, expect, it, vi } from "vitest"

import { beachAt, biomeWeights } from "@/components/world/terrain"
import { BEAT_MS } from "@/lib/beats"
import {
  beatEvent,
  birdWait,
  CEILING_DB,
  createPacer,
  gainOf,
  groundUnder,
  LEVER_DB,
  leverHz,
  listen,
  MIN_APART_MS,
  pickVariant,
  readSound,
  say,
  softCeiling,
  SOUND_KEY,
  SOUNDS,
  soundFor,
  storeSound,
  WAVES_DB,
  type SoundId,
} from "@/lib/sound"
import { WALK_RADIUS, type Landmark } from "@/lib/world"

const ids = Object.keys(SOUNDS) as SoundId[]

describe("which sound", () => {
  it("answers every place's moment", () => {
    for (const landmark of Object.keys(BEAT_MS) as Landmark[]) expect(ids).toContain(beatEvent(landmark))
  })
  it("answers what is planned for the arcade, the lever, the gardener and the gate", () => {
    for (const id of ["beat:arcade", "beat:lever", "lever-stop", "beat:gardener", "gardener-water", "gate-send", "gate-pass", "gate-bounce"])
      expect(ids).toContain(id)
  })
  it("gives a step the sound of its ground, and everything else its own", () => {
    expect(soundFor({ event: "step", ground: "sand" })).toBe("step:sand")
    expect(soundFor({ event: "card-open" })).toBe("card-open")
  })
  it("never picks the same take twice in a row, and reaches them all", () => {
    const seen = new Set<number>()
    let last = -1
    for (let i = 0; i < 200; i++) {
      const next = pickVariant(4, last, (i * 0.618) % 1)
      expect(next).not.toBe(last)
      expect(next).toBeLessThan(4)
      seen.add(next)
      last = next
    }
    expect(seen.size).toBe(4)
    expect(pickVariant(1, 0, 0.9)).toBe(0)
  })
})

describe("underfoot", () => {
  const at = (x: number, z: number) => groundUnder(biomeWeights(x, z), beachAt(x, z))
  it("is grass where you land and on the meadow, rock on the mesa, sand on the coast", () => {
    expect(at(0, 0)).toBe("grass")
    expect(at(-10, -6)).toBe("grass")
    expect(at(10, -6)).toBe("rock")
    expect(at(0, 12)).toBe("sand")
  })
  it("is sand on the beach all the way round", () => {
    for (let a = 0; a < Math.PI * 2; a += 0.2) expect(at(Math.sin(a) * WALK_RADIUS, -Math.cos(a) * WALK_RADIUS)).toBe("sand")
  })
})

describe("how loud", () => {
  it("keeps every sound under the ceiling", () => {
    for (const id of ids) expect(SOUNDS[id].db).toBeLessThan(CEILING_DB - 3)
    expect(WAVES_DB).toBeLessThan(CEILING_DB - 10)
    expect(LEVER_DB).toBeLessThan(CEILING_DB - 10)
  })
  it("keeps the waves and the birds well behind the footsteps (Cameron, Dec 22)", () => {
    for (const ground of ["grass", "sand", "rock", "water"] as const) {
      expect(WAVES_DB).toBeLessThanOrEqual(SOUNDS[`step:${ground}`].db - 9)
      expect(SOUNDS.bird.db).toBeLessThanOrEqual(SOUNDS[`step:${ground}`].db - 15)
    }
  })
  it("leaves quiet sounds alone, and holds any pile-up under -12 dB", () => {
    const top = gainOf(CEILING_DB)
    expect(softCeiling(0.1)).toBe(0.1)
    expect(softCeiling(-0.1)).toBe(-0.1)
    let before = -Infinity
    for (let x = -4; x <= 4; x += 0.01) {
      const y = softCeiling(x)
      expect(Math.abs(y)).toBeLessThan(top)
      expect(y).toBeGreaterThanOrEqual(before)
      before = y
    }
  })
})

describe("how often", () => {
  it("never starts two sounds closer than 60 ms, whatever is asked for", () => {
    const pace = createPacer()
    const starts: number[] = []
    for (let t = 0; t < 4000; t += 7) {
      const at = pace(ids[(t * 13) % ids.length], t)
      if (at !== null) starts.push(at)
    }
    expect(starts.length).toBeGreaterThan(20)
    for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(MIN_APART_MS)
  })
  it("plays every step of a flat-out run, and drops a rattle", () => {
    const pace = createPacer()
    // The quickest stride: half a turn of a walk cycle at 15 radians a second.
    const stride = (Math.PI / 15) * 1000
    for (let i = 0; i < 20; i++) expect(pace("step:grass", i * stride)).not.toBeNull()
    expect(pace("step:grass", 19 * stride + 50)).toBeNull()
  })
  it("lets a card's pop wait for a footstep, instead of losing it", () => {
    const pace = createPacer()
    expect(pace("step:grass", 1000)).toBe(1000)
    expect(pace("card-open", 1010)).toBe(1000 + MIN_APART_MS)
  })
  it("gives up on a sound that has missed its moment", () => {
    const pace = createPacer()
    const got = (["land", "card-open", "beat:house", "gate-send", "gate-pass"] as const).map((id) => pace(id, 0))
    expect(got).toEqual([0, 60, 120, 180, null])
  })
  it("has a bird now and then", () => {
    expect(birdWait(0)).toBeGreaterThanOrEqual(5)
    expect(birdWait(1)).toBeLessThanOrEqual(20)
  })
})

describe("the lever's tone", () => {
  it("falls going back and rises coming home, and survives a slider that overshoots", () => {
    for (let p = 0.1; p <= 1; p += 0.1) expect(leverHz(p)).toBeGreaterThan(leverHz(p - 0.1))
    expect(leverHz(-3)).toBe(leverHz(0))
    expect(leverHz(9)).toBe(leverHz(1))
    expect(leverHz(NaN)).toBe(leverHz(0))
  })
})

describe("saying and listening", () => {
  it("reaches whoever listens, until they stop", () => {
    const ear = vi.fn()
    say("card-open")
    const stop = listen(ear)
    say("step", "rock")
    say("beat:printer")
    stop()
    say("card-close")
    expect(ear.mock.calls).toEqual([[{ event: "step", ground: "rock" }], [{ event: "beat:printer" }]])
  })
})

describe("the choice", () => {
  const fake = (seed: Record<string, string> = {}) => {
    const data = { ...seed }
    return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) }
  }
  it("is off until someone turns it on, and is remembered", () => {
    const s = fake()
    expect(readSound(s)).toBe(false)
    storeSound(true, s)
    expect(readSound(s)).toBe(true)
    storeSound(false, s)
    expect(readSound(s)).toBe(false)
    expect(readSound(null)).toBe(false)
    expect(readSound(fake({ [SOUND_KEY]: "loud" }))).toBe(false)
  })
})
