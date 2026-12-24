import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { newSound as fishing } from "@/games/fishing/sound"
import { makeSound as flyer } from "@/games/flyer/sound"
import { createSound as racer } from "@/games/racer/sound"
import { createSound as sand, HISS } from "@/games/sand/sound"
import { createSound as tide } from "@/games/tide/sound"
import type { TideEvent } from "@/games/tide/sim"
import type { Tool } from "@/games/sand/world"
import { FakeAudio } from "../fake-audio"

/** Every sound of every game, at both ends of what the game can ask, against what a browser refuses. */
const at = { x: 2, y: 50 }
const waves: TideEvent[] = [
  { type: "throw", x: 2 },
  { type: "hit", ...at },
  { type: "tink", ...at },
  { type: "pop", kind: "whale", ...at, points: 500, chain: 1, stranded: true },
  { type: "pop", kind: "fold", ...at, points: 10, chain: 99, stranded: false },
  { type: "burst", ...at },
  { type: "bite", lane: 1, left: 0 },
  { type: "breach", lane: 1 },
  { type: "undertow" },
  { type: "charged" },
  { type: "wave", wave: 1 },
  { type: "clear", wave: 1, bonus: 0 },
]

const games: Record<string, () => { open(): void; sounds: Record<string, () => void> }> = {
  fishing: () => {
    const s = fishing(true)
    const { cast, plop, nibble, bite, splash, tell, snap, sigh, over } = s
    return {
      open: s.wake,
      sounds: {
        cast, plop, nibble, bite, splash, tell, snap, sigh, over,
        "slack reel": () => s.reel(0, 1), "tight reel": () => s.reel(1, 1),
        "common catch": () => s.caught(0, false), "rare new catch": () => s.caught(2, true),
      },
    }
  },
  flyer: () => {
    const s = flyer(true)
    const { fold, sheet, ride, crumple } = s
    return {
      open: s.wake,
      sounds: {
        fold, sheet, ride, crumple, "still air": () => s.air(0, null), "rising air": () => s.air(1, "rise"), "sinking air": () => s.air(1, "sink"),
        "small open": () => s.open(0), "big open": () => s.open(1), "no star": () => s.star(0), "99th star": () => s.star(99),
      },
    }
  },
  racer: () => {
    const s = racer(true)
    const { tick, go, gold, jump, land, finish } = s
    return {
      open: s.wake,
      sounds: {
        tick, go, gold, jump, land, finish, standing: () => s.run(0, 0, false), "flat out": () => s.run(30, 1, true),
        "first crisp": () => s.fold("crisp", 1), "99th crisp": () => s.fold("crisp", 99), soft: () => s.fold("soft", 0), crumpled: () => s.fold("crumpled", 0),
        "soft wall": () => s.wall(0), "hard wall": () => s.wall(99), lap: () => s.lap(false), "best lap": () => s.lap(true),
      },
    }
  },
  sand: () => {
    const s = sand()
    s.set(true)
    const pours = (Object.keys(HISS) as Tool[]).map((tool) => [tool, () => s.pour(tool)] as const)
    return { open: s.touch, sounds: { ...Object.fromEntries(pours), bloom: s.bloom, find: s.find, tip: s.tip, lift: () => s.pour(null) } }
  },
  tide: () => {
    const s = tide()
    const played = waves.map((e, i) => [`${e.type} ${i}`, () => s.play(e)] as const)
    return { open: () => s.set(true), sounds: { ...Object.fromEntries(played), "low sea": () => s.sea(0), "high sea": () => s.sea(1) } }
  },
}

beforeEach(() => void vi.stubGlobal("AudioContext", FakeAudio))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  FakeAudio.reset()
})

it.each(Object.entries(games))("%s: every sound can be played, however the dice fall", async (_, make) => {
  for (const dice of [0, 0.999]) {
    vi.spyOn(Math, "random").mockReturnValue(dice)
    const { open, sounds } = make()
    open()
    await new Promise((resolve) => setTimeout(resolve))
    const { log } = FakeAudio.made.at(-1)!
    for (const [name, play] of Object.entries(sounds)) {
      log.length = 0
      expect(play, name).not.toThrow()
      expect(log.length, name).toBeGreaterThan(0)
    }
  }
})
