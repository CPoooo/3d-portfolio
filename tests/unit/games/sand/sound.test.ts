import { afterEach, describe, expect, it, vi } from "vitest"

import { createSound, HISS, MASTER } from "@/games/sand/sound"
import { FakeAudio } from "../../fake-audio"

const RATE = 48_000
type Terms = [number, number, number]

/** How much power a filter lets through at an angle on the unit circle. */
function through(b: Terms, a: Terms, w: number) {
  const power = ([x, y, z]: Terms) => (x + y * Math.cos(w) + z * Math.cos(2 * w)) ** 2 + (y * Math.sin(w) + z * Math.sin(2 * w)) ** 2
  return power(b) / power(a)
}

/** The browser's own filters, as the Web Audio standard writes them. A low-pass takes its Q in decibels. */
function filter({ type, pitch, q }: (typeof HISS)["sand"]): [Terms, Terms] {
  const w = (2 * Math.PI * pitch) / RATE
  const alpha = Math.sin(w) / (2 * (type === "lowpass" ? 10 ** (q / 20) : q))
  const low = (1 - Math.cos(w)) / 2
  return [type === "lowpass" ? [low, 2 * low, low] : [alpha, 0, -alpha], [1 + alpha, -2 * Math.cos(w), 1 - alpha]]
}

/** Loudness as broadcasters measure it (LUFS, ITU-R BS.1770), so a high hiss counts for what an ear makes of it. */
function loudness(hiss: (typeof HISS)["sand"]) {
  const [b, a] = filter(hiss)
  const steps = 8000
  let sum = 0
  for (let i = 0; i < steps; i++) {
    const w = (Math.PI * (i + 0.5)) / steps
    const ear =
      through([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], w) *
      through([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], w)
    sum += through(b, a, w) * ear
  }
  // Even noise between -1 and 1 has a power of a third.
  return -0.691 + 10 * Math.log10(((sum / steps) * (hiss.level * MASTER) ** 2) / 3)
}

describe("pouring", () => {
  it("knows the first sand was too loud", () => {
    expect(loudness({ type: "bandpass", pitch: 4200, q: 0.7, level: (0.09 * 0.8) / MASTER })).toBeCloseTo(-30, 0)
  })
  it.each(Object.entries(HISS))("%s stays under -43 LUFS, well below the kart's engine at -32", (_, hiss) => {
    expect(loudness(hiss)).toBeLessThan(-43)
  })
})

describe("the hiss", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    FakeAudio.reset()
  })

  function pouring() {
    vi.stubGlobal("AudioContext", FakeAudio)
    const sound = createSound()
    sound.set(true)
    sound.touch()
    const { log } = FakeAudio.made[0]
    /** The levels a finger sends the hiss to, in order. */
    const levels = (act: () => void) => {
      log.length = 0
      act()
      return log.flatMap((line) => /^gain\d+\.gain\.(?:toward|value)\(([\d.]+)/.exec(line)?.[1] ?? []).map(Number)
    }
    return { sound, levels }
  }

  it("ends with the finger even while sound is off, so it isn't still pouring when sound comes back", () => {
    const { sound, levels } = pouring()
    sound.pour("sand")
    sound.set(false)
    expect(levels(() => sound.pour(null))).toEqual([0])
    sound.close()
  })

  it("starts again for the next finger, with the same material", () => {
    const { sound, levels } = pouring()
    const first = levels(() => sound.pour("sand"))
    expect(first[0]).toBe(HISS.sand.level)
    expect(levels(() => sound.pour("sand"))).toEqual([])
    sound.pour(null)
    expect(levels(() => sound.pour("sand"))).toEqual(first)
    sound.close()
  })

  it("is gone at once in a pause", () => {
    const { sound, levels } = pouring()
    sound.pour("sand")
    expect(levels(() => sound.hush())).toEqual([0])
    sound.close()
  })

  it("leaves the plants' tune where it was while sound is off", () => {
    const { sound, levels } = pouring()
    const note = () => {
      levels(sound.bloom)
      return FakeAudio.made[0].log.flatMap((line) => /frequency\.set\(([\d.]+)/.exec(line)?.[1] ?? [])
    }
    expect(note()).toEqual(["392"])
    sound.set(false)
    expect(note()).toEqual([])
    sound.set(true)
    expect(note()).toEqual(["440"])
    sound.close()
  })
})
