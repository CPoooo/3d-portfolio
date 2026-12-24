import { describe, expect, it } from "vitest"

import { clueFor, FISH, HOURS, rarityOf, RIPPLES, rippleOf } from "@/games/fishing/fish"
import { emptyJournal, found, journalStore, parseJournal } from "@/games/fishing/journal"
import {
  DAY, type Event, type Game, letGo, markerV, newDay, newGame, type Phase, random, REACH, SLIP_AFTER, STEP, step, SWEEP, verdict,
} from "@/games/fishing/sim"

/** The fishing game, played without a browser. */

type Skill = {
  /** Seconds between seeing something and the thumb doing it. */
  delay: number
  /** How far off a cast lands, in units of the bay. */
  wobble: number
}

/** Plays a whole day the way a person would: sees late, aims a little off. */
function playDay(g: Game, { delay, wobble }: Skill, tally: Record<string, number> = {}) {
  const noise = { rng: 99 + g.rng }
  const lag: boolean[] = Array(Math.round(delay / STEP)).fill(false)
  let hold = false
  let target = 0
  let aimX = 0
  let rest = 0
  let steps = 0
  let biteFor = 0
  while (g.phase !== "over") {
    if (++steps > 60 * 600) throw new Error(`the day never ended: ${g.phase}`)
    let want = false
    if (g.phase === "look") {
      rest += STEP
      if (rest > 0.7 && g.signs.length) {
        const s = [...g.signs].sort((a, b) => FISH[b.fish].points - FISH[a.fish].points)[0]
        const lead = s.vx * (((s.v - 1) / 8.6) * SWEEP + 0.55)
        aimX = s.x + lead + (random(noise) - 0.5) * 2 * wobble
        target = Math.min(9.4, s.v + (random(noise) - 0.5) * 2 * wobble)
        want = true
      }
    } else if (g.phase === "aim") want = markerV(g.power) < target
    else if (g.phase === "wait") {
      rest = 0
      biteFor = g.curious?.stage === "bite" ? biteFor + STEP : 0
      want = biteFor > delay || (!g.curious && g.t > 1.5 && g.t % 0.5 < 0.2)
    } else if (g.phase === "fight") {
      const f = g.fight!
      lag.push(f.mode !== "leap" && !(f.mode === "tell" && f.next === "leap") && f.tension < 0.8)
      want = lag.shift()!
    } else if (g.phase === "show") want = g.t > 1.2
    hold = want
    step(g, { hold, aimX })
    for (const e of g.events) tally[e.type] = (tally[e.type] ?? 0) + 1
  }
  tally.steps = (tally.steps ?? 0) + steps
  return tally
}

const run = (g: Game, seconds: number, hold = false, aimX = 0) => {
  const seen: Event[] = []
  for (let i = 0; i < seconds / STEP; i++) {
    step(g, { hold, aimX })
    seen.push(...g.events)
  }
  return seen
}

/** Puts one fish on the line without going through the cast. */
function hooked(fish: number, seed = 1) {
  const g = newGame(seed, 3.2)
  g.started = true
  g.signs = [{ id: 1, fish, x: 0, v: 5, vx: 0, hop: 99, age: 0, life: 99, size: 0.5 }]
  g.phase = "fly"
  g.float = { x: 0, v: 5, fromX: 0, fromV: 0 }
  g.t = 1
  const landed = () => g.phase === ("fight" as Phase)
  for (let i = 0; i < 2000 && !landed(); i++) step(g, { hold: g.curious?.stage === "bite", aimX: 0 })
  expect(g.phase).toBe("fight")
  return g
}

describe("the fish", () => {
  it("has twelve, three to a ripple, each with its own name and line", () => {
    expect(FISH).toHaveLength(12)
    expect(new Set(FISH.map((f) => f.name)).size).toBe(12)
    expect(new Set(FISH.map((f) => f.line)).size).toBe(12)
    for (let r = 0; r < RIPPLES.length; r++) expect(FISH.filter((_, i) => rippleOf(i) === r)).toHaveLength(3)
  })
  it("pays more for the rarer fish of each ripple", () => {
    FISH.forEach((f, i) => rarityOf(i) && expect(f.points).toBeGreaterThan(FISH[i - 1].points))
  })
  it("gives every hour a common fish for every ripple, and something rare", () => {
    HOURS.forEach((_, h) => {
      for (let r = 0; r < 4; r++) expect(FISH[r * 3].hours).toContain(h)
      expect(FISH.some((f, i) => rarityOf(i) === 2 && f.hours.includes(h))).toBe(true)
    })
  })
  it("says where and when to look", () => {
    expect(clueFor(8)).toBe("A wake on the move in the evening")
    expect(clueFor(0)).toBe("Slow, wide rings, any time of day")
  })
})

describe("the bay", () => {
  /** Every ripple that shows itself while nobody fishes. */
  const watch = (best: readonly number[], days: number) => {
    const met = FISH.map(() => 0)
    let furthest = 0
    for (let seed = 1; seed <= days; seed++) {
      const g = newGame(seed, 3.2, best)
      const seen = new Set<number>()
      for (let i = 0; i < 90 / STEP; i++) {
        step(g, { hold: false, aimX: 0 })
        for (const s of g.signs) {
          furthest = Math.max(furthest, Math.abs(s.x) - g.half)
          if (!seen.has(s.id)) met[s.fish]++
          seen.add(s.id)
        }
      }
    }
    return { met, furthest }
  }

  it("keeps every ripple inside it, however long you watch", () => {
    const { met, furthest } = watch([], 4)
    expect(met.reduce((a, b) => a + b)).toBeGreaterThan(40)
    expect(furthest).toBeLessThanOrEqual(0)
  })

  it("shows a fish more often while it's the one missing from your journal", () => {
    const rare = FISH.findIndex((f, i) => rarityOf(i) === 2 && f.hours.includes(0))
    const all = FISH.map((f) => f.size[0])
    const missing = all.map((size, i) => (i === rare ? 0 : size))
    expect(watch(missing, 25).met[rare]).toBeGreaterThan(watch(all, 25).met[rare] * 1.2)
  })
})

describe("casting", () => {
  it("starts with a ripple to aim at, and the sun waits for the first cast", () => {
    const g = newGame(3, 3.2)
    expect(g.signs).toHaveLength(1)
    run(g, 5)
    expect(g.day).toBe(0)
  })
  it("goes further the longer you hold, then comes back", () => {
    const g = newGame(3, 3.2)
    run(g, 0.5, true)
    const half = g.power
    run(g, 0.5, true)
    expect(g.power).toBeGreaterThan(half)
    run(g, SWEEP, true)
    expect(g.power).toBeLessThan(1)
    expect(g.phase).toBe("aim")
  })
  it("treats a quick tap as a slip of the thumb", () => {
    const g = newGame(3, 3.2)
    run(g, 0.05, true)
    run(g, 0.1)
    expect(g.phase).toBe("look")
    expect(g.started).toBe(false)
  })
  it("draws the fish when it lands by the ripple, and nothing when it doesn't", () => {
    for (const [off, comes] of [[0, true], [REACH - 0.1, true], [REACH + 0.1, false]] as const) {
      const g = newGame(3, 3.2)
      const s = g.signs[0]
      g.phase = "fly"
      g.float = { x: s.x, v: s.v + off, fromX: 0, fromV: 0 }
      run(g, 0.6)
      expect(g.curious !== null).toBe(comes)
    }
  })
  it("lets you pull in an empty line and cast again without lifting twice", () => {
    const g = newGame(3, 3.2)
    g.phase = "fly"
    g.signs = []
    run(g, 0.7)
    step(g, { hold: true, aimX: 0 })
    expect(g.phase).toBe("back")
    step(g, { hold: false, aimX: 0 })
    run(g, 0.6, true)
    expect(g.phase).toBe("aim")
  })
})

describe("the bite", () => {
  const waiting = () => {
    const g = newGame(5, 3.2)
    const s = g.signs[0]
    g.phase = "fly"
    g.float = { x: s.x, v: s.v, fromX: 0, fromV: 0 }
    run(g, 0.6)
    return g
  }
  it("forgives one early pull, not two", () => {
    const g = waiting()
    step(g, { hold: true, aimX: 0 })
    expect(g.events).toContainEqual({ type: "early" })
    expect(g.phase).toBe("wait")
    step(g, { hold: false, aimX: 0 })
    step(g, { hold: true, aimX: 0 })
    expect(g.phase).toBe("back")
  })
  it("lets go when nobody answers", () => {
    const seen = waiting() && run(waiting(), 8)
    const types = seen.map((e) => e.type)
    expect(types).toContain("bite")
    expect(types).toContain("missed")
  })
  it("hooks when you pull as the float goes under", () => {
    expect(hooked(0).fight!.tension).toBeGreaterThan(0)
  })
})

describe("the line", () => {
  it("snaps when you only ever reel against a strong fish", () => {
    for (const fish of [2, 5, 8, 11]) expect(run(hooked(fish), 20, true).map((e) => e.type)).toContain("snap")
  })
  it("slips when you never reel at all", () => {
    const seen = run(hooked(0), 30).map((e) => e.type)
    expect(seen).toContain("slip")
    expect(SLIP_AFTER).toBeGreaterThan(1)
  })
  it("rewards giving line to a leap", () => {
    const g = hooked(5)
    Object.assign(g.fight!, { mode: "leap", left: 0.8, span: 0.8 })
    const before = g.fight!.stamina
    expect(run(g, 0.85).map((e) => e.type)).toContain("bow")
    expect(g.fight!.stamina).toBeLessThan(before - 0.2)
  })
  it("gives a grace after a pause, so nobody loses a fish to a phone call", () => {
    const g = hooked(8)
    g.fight!.tension = 0.99
    letGo(g)
    expect(run(g, 1.5).map((e) => e.type)).not.toContain("slip")
    expect(g.phase).toBe("fight")
  })
})

describe("a day", () => {
  it("is the same day for the same seed and the same hands", () => {
    const play = () => {
      const g = newGame(11, 3.2)
      playDay(g, { delay: 0.25, wobble: 0.6 })
      return [g.score, g.catches]
    }
    expect(play()).toEqual(play())
  })

  const season = (skill: Skill, half: number) => {
    const tally: Record<string, number> = {}
    const scores: number[] = []
    for (let seed = 1; seed <= 40; seed++) {
      const g = newGame(seed * 77, half)
      playDay(g, skill, tally)
      scores.push(g.score)
    }
    const fights = tally.hooked
    return { landed: tally.caught / fights, perDay: tally.caught / 40, score: scores.sort((a, b) => a - b)[20], minutes: (tally.steps * STEP) / 60 / 40, tally }
  }
  it.each([3.2, 8])("is kind to a beginner and generous to an expert (bay %s wide)", (half) => {
    const beginner = season({ delay: 0.42, wobble: 1.5 }, half)
    const expert = season({ delay: 0.18, wobble: 0.35 }, half)
    if (process.env.TALLY) console.log(half, beginner, expert)
    expect(beginner.landed).toBeGreaterThan(0.45)
    expect(beginner.perDay).toBeGreaterThan(2)
    expect(expert.landed).toBeGreaterThan(0.85)
    expect(expert.score).toBeGreaterThan(beginner.score * 1.4)
    // A round fits in a coffee break.
    for (const s of [beginner, expert]) expect(s.minutes).toBeLessThan(3.5)
  })
  it("can fill the whole journal within a handful of days", () => {
    const g = newGame(4, 3.2)
    let days = 0
    while (g.best.some((cm) => !cm) && days < 40) {
      playDay(g, { delay: 0.2, wobble: 0.5 })
      newDay(g)
      days++
    }
    expect(days).toBeGreaterThan(2)
    expect(days).toBeLessThan(25)
  })
  it("doubles the day's wish and marks a first", () => {
    const g = hooked(0)
    g.wish = 0
    g.curious!.v = 0.72
    g.curious!.perfect = false
    const c = run(g, 1, true).find((e) => e.type === "caught")!
    expect(c).toMatchObject({ catch: { wish: true, isNew: true, fish: 0, cm: 17, points: 80 } })
    expect(g.phase).toBe("show")
  })
  it("ends after last light, not in the middle of a fight", () => {
    const g = hooked(8)
    g.day = 1
    run(g, 0.5)
    expect(g.phase).toBe("fight")
  })
  it("has a kind word for every tally", () => {
    expect(new Set([0, 100, 500, 900, 1500].map(verdict)).size).toBe(5)
    expect(DAY).toBe(120)
  })
})

describe("the journal", () => {
  it("comes back as it was saved", () => {
    const box = new Map<string, string>()
    const store = journalStore("cp-arcade:fishing:", () => ({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, v) }))
    const j = emptyJournal()
    j.size[3] = 9
    j.count[3] = 2
    j.bestDay = 310
    j.days = 1
    store.save(j)
    expect([...box.keys()]).toEqual(["cp-arcade:fishing:journal"])
    expect(store.load()).toEqual(j)
    expect(found(store.load())).toBe(1)
  })
  it.each([null, "", "{", "null", "[]", "7", '{"size":"x","bestDay":-4}', '{"size":[null,"9",{}]}'])("survives %s", (text) => {
    expect(parseJournal(text)).toEqual(emptyJournal())
  })
  it("plays on when the device refuses to store anything", () => {
    const store = journalStore("x:", () => {
      throw new Error("denied")
    })
    expect(store.load()).toEqual(emptyJournal())
    expect(() => store.save(emptyJournal())).not.toThrow()
  })
})
