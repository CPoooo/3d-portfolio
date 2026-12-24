import { afterEach, describe, expect, it, vi } from "vitest"
import { botInput } from "@/games/racer/bot"
import { type Ghost, capture, finishGhost, ghostAt, ghostTimeAt, readGhost, record } from "@/games/racer/ghost"
import { clock, medalFor, nextMedal, openSaves } from "@/games/racer/saves"
import { createRace, step } from "@/games/racer/sim"
import { SPECS, buildTrack } from "@/games/racer/tracks"

const [clover, terracotta] = SPECS.map(buildTrack)

/** One lap by the test driver, with where the kart really was at each moment. */
function lap() {
  const race = createRace(clover)
  const tape = record()
  const seen: { t: number; x: number; y: number; along: number }[] = []
  while (race.laps.length === 0) {
    const racing = race.phase === "racing"
    step(race, botInput(race))
    if (!racing || race.laps.length) continue
    seen.push({ t: tape.steps / 60, x: race.kart.x, y: race.kart.y, along: race.travelled })
    capture(tape, race)
  }
  return { ghost: finishGhost(tape, clover, race.laps[0]), seen }
}
const { ghost, seen } = lap()

describe("the ghost", () => {
  it("drives the line you drove", () => {
    // The last sample is up to two steps before the line, so the very end is left out.
    for (const s of seen.slice(0, -2)) {
      const g = ghostAt(ghost, s.t)
      expect(Math.hypot(g.x - s.x, g.y - s.y)).toBeLessThan(0.12)
    }
  })

  it("knows when it was at any place, so the gap on screen is true", () => {
    for (const s of seen.filter((_, i) => i % 40 === 20)) expect(Math.abs(ghostTimeAt(ghost, s.along) - s.t)).toBeLessThan(0.03)
  })

  it("stays put outside its lap", () => {
    expect(ghostAt(ghost, -5)).toEqual(ghostAt(ghost, 0))
    expect(ghostAt(ghost, 999)).toEqual(ghostAt(ghost, 998))
  })

  it("survives saving, and is small", () => {
    const text = JSON.stringify(ghost)
    expect(readGhost(text, clover)).toEqual(ghost)
    expect(text.length).toBeLessThan(12_000)
  })

  it("is ignored when it's broken or belongs to another track", () => {
    const text = JSON.stringify(ghost)
    expect(readGhost(text, terracotta)).toBeNull()
    for (const bad of [null, "", "{", "null", "[]", JSON.stringify({ ...ghost, data: [1, 2] }), JSON.stringify({ ...ghost, time: "x" }), text.replace("[", '["a",')])
      expect(readGhost(bad, clover)).toBeNull()
  })
})

describe("what the game remembers", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("keeps to its own prefix", () => {
    const store = new Map<string, string>()
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
    const saves = openSaves("cp-arcade:cornerfold:")
    saves.setBest(clover, ghost)
    saves.setCamera("whole")
    saves.setLastTrack("clover")
    expect([...store.keys()].every((k) => k.startsWith("cp-arcade:cornerfold:"))).toBe(true)
    expect(openSaves("cp-arcade:cornerfold:").best(clover)).toEqual(ghost)
  })

  it("still works while it's open when storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked")
    }
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked })
    const saves = openSaves("x:")
    expect(saves.best(clover)).toBeNull()
    saves.setBest(clover, ghost as Ghost)
    expect(saves.best(clover)?.time).toBe(ghost.time)
  })

  it("believes the newest lap even when the device refuses to store it", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({ ...ghost, time: 99 }),
      setItem: () => {
        throw new Error("full")
      },
    })
    const saves = openSaves("x:")
    expect(saves.best(clover)?.time).toBe(99)
    saves.setBest(clover, ghost)
    expect(saves.best(clover)?.time).toBe(ghost.time)
  })

  it("gives the medal for the time on the screen", () => {
    expect(medalFor(clover, clover.medals.gold + 0.005)).toBe("gold")
    expect(medalFor(clover, clover.medals.gold + 0.01)).toBe("silver")
  })

  it("names the medal you have and the next one", () => {
    const { gold, silver, bronze } = clover.medals
    expect([gold, silver, bronze, bronze + 1].map((t) => medalFor(clover, t))).toEqual(["gold", "silver", "bronze", null])
    expect([gold, silver, bronze, bronze + 1].map((t) => nextMedal(clover, t))).toEqual([null, "gold", "silver", "bronze"])
  })

  it("writes times the way a stopwatch does", () => {
    expect([9.999, 12, 59.999, 60, 75.5].map(clock)).toEqual(["9.99", "12.00", "59.99", "1:00.00", "1:15.50"])
  })
})
