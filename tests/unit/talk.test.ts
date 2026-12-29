import { afterEach, describe, expect, it, vi } from "vitest"

import { FOLK, FOLK_IDS, NOTICED, type FolkId, type Line } from "@/content/folk"
import { forget, leave, nearest, news, next, noticed, onVoice, talkStore, talkTick, talkTo } from "@/components/world/folk/talk-store"
import { setClock } from "@/components/world/store"
import { seeded } from "@/lib/random"
import { PHASES } from "@/lib/sky-time"
import { bubbleSpot, clearOf, fitting, FRESH_MS, hasNews, newMemory, nextLine, pauseAfter, remember, spoken, STAIRS, type Now } from "@/lib/talk"

const everyLine = FOLK_IDS.flatMap((id) => FOLK[id].lines.map((line) => ({ id, line })))
const noon: Now = { at: 0, phase: "day", stairs: 5 }
const first = () => 0

describe("the lines", () => {
  it("fit the bubble: one or two parts, at most 60 characters each, however many stairs", () => {
    for (const { line } of everyLine) for (const part of spoken(line, STAIRS)) expect(part.length, part).toBeLessThanOrEqual(60)
  })

  it("are never written twice", () => {
    const parts = everyLine.flatMap(({ line }) => line.says)
    expect(new Set(parts).size).toBe(parts.length)
  })

  it("don't shout, and don't use a dash or a question that waits for an answer", () => {
    for (const { line } of everyLine) {
      expect(line.says.join(" ")).not.toMatch(/[!–—]/)
      expect(line.says.at(-1)).not.toMatch(/\?$/)
    }
  })

  it("mostly answer what the visitor did, or the hour", () => {
    const answers = everyLine.filter(({ line }) => ([...NOTICED, ...PHASES] as string[]).includes(line.when))
    expect(answers.length / everyLine.length).toBeGreaterThanOrEqual(0.6)
  })

  it("cover every moment: somebody has an answer to everything, and everybody always has something to say", () => {
    for (const what of [...NOTICED, ...PHASES]) expect(everyLine.some(({ line }) => line.when === what), what).toBe(true)
    for (const id of FOLK_IDS)
      for (const phase of PHASES)
        for (const stairs of [0, 1, STAIRS]) expect(fitting(id, newMemory(), { at: 0, phase, stairs }).length).toBeGreaterThan(0)
  })

  it("call nobody he or she", () => {
    for (const { line } of everyLine) expect(line.says.join(" ")).not.toMatch(/\b(he|she|him|her|his|hers)\b/i)
  })
})

describe("which line is next", () => {
  it("never says a line twice until there is nothing left to say, over 500 visits", () => {
    for (let visit = 0; visit < 500; visit++) {
      const random = seeded(visit)
      const who = FOLK_IDS[visit % 3]
      const memory = newMemory()
      const said = new Set<Line>()
      let at = 0
      for (let turn = 0; turn < 60; turn++) {
        at += random() * 60_000
        if (random() < 0.5) remember(memory, NOTICED[Math.floor(random() * NOTICED.length)], at)
        const now: Now = { at, phase: PHASES[Math.floor(random() * 4)], stairs: visit % 7 ? visit % STAIRS : STAIRS }
        const fits = fitting(who, memory, now)
        const line = nextLine(who, memory, now, random)
        expect(fits).toContain(line)
        if (said.has(line)) {
          expect(fits.every((l) => said.has(l))).toBe(true)
          fits.forEach((l) => said.delete(l))
        }
        said.add(line)
      }
    }
  })

  it("never says the same thing twice running while there is anything else", () => {
    const memory = newMemory()
    let last: Line | null = null
    for (let i = 0; i < 40; i++) {
      const line = nextLine("pim", memory, noon, Math.random)
      expect(line).not.toBe(last)
      last = line
    }
  })

  it("mentions what just happened before hello, and says hello before anything older", () => {
    const fresh = newMemory()
    remember(fresh, "ball-hit-me", 0)
    expect(nextLine("pim", fresh, { ...noon, at: 1000 }, first).when).toBe("ball-hit-me")
    const stale = newMemory()
    remember(stale, "ball-hit-me", 0)
    const later = { ...noon, at: FRESH_MS + 1 }
    expect(nextLine("pim", stale, later, first).when).toBe("hello")
    expect(nextLine("pim", stale, later, first).when).toBe("ball-hit-me")
    // Said once is answered. The hour comes next, not the other line about the ball.
    expect(nextLine("pim", stale, later, first).when).toBe("day")
  })

  it("answers the later of two things first", () => {
    const memory = newMemory()
    remember(memory, "swam", 0)
    remember(memory, "clock-spun", 500)
    expect(nextLine("otto", memory, { ...noon, at: 1000 }, first).when).toBe("clock-spun")
    expect(nextLine("otto", memory, { ...noon, at: 1000 }, first).when).toBe("swam")
  })

  it("keeps the fifth glide for the fifth glide", () => {
    const memory = newMemory()
    for (let i = 1; i <= 4; i++) remember(memory, "glided", i)
    expect(fitting("mags", memory, noon).filter((l) => l.times === 5)).toEqual([])
    remember(memory, "glided", 5)
    expect(nextLine("mags", memory, { ...noon, at: 10 }, first).times).toBe(5)
  })

  it("lets Otto count, but not before there is anything to count", () => {
    const counts = (stairs: number) => fitting("otto", newMemory(), { ...noon, stairs }).some((l) => l.says[0].includes("{stairs}"))
    expect([0, 1, 40].map(counts)).toEqual([false, true, true])
    const line = FOLK.otto.lines.find((l) => l.says[0].includes("{stairs}"))!
    expect(spoken(line, 40)[0]).toBe("That's 40 so far.")
  })

  it("changes the subject for good once Otto is there", () => {
    const memory = newMemory()
    remember(memory, "ran-past", 0)
    for (let i = 0; i < 6; i++) expect(nextLine("otto", memory, { ...noon, stairs: STAIRS }, Math.random).when).toBe("at-the-top")
  })
})

describe("a conversation", () => {
  let time = 0
  const at = (ms: number) => {
    time = ms
    setClock(() => time)
  }
  afterEach(() => {
    forget()
    onVoice(() => {})
    setClock()
  })

  it("says one part, then the other after a beat, then waits", () => {
    at(0)
    talkTo("pim")
    const { parts, more } = talkStore.get()
    expect([parts.length, more]).toEqual([1, true])
    at(pauseAfter(parts[0]) - 1)
    talkTick("pim", true)
    expect(talkStore.get().parts).toHaveLength(1)
    at(pauseAfter(parts[0]))
    talkTick("pim", true)
    expect(talkStore.get()).toMatchObject({ who: "pim", more: false })
    expect(talkStore.get().parts).toHaveLength(2)
    at(60_000)
    talkTick("pim", true)
    expect(talkStore.get().who).toBe("pim")
  })

  it("goes on at a press, and ends at the next", () => {
    at(0)
    talkTo("pim")
    talkTo("pim")
    expect(talkStore.get().parts).toHaveLength(2)
    next()
    expect(talkStore.get()).toMatchObject({ who: null, parts: [] })
  })

  it("ends when the visitor walks off, or leaves", () => {
    at(0)
    talkTo("mags")
    talkTick(null, false)
    expect(talkStore.get().who).toBeNull()
    talkTo("mags")
    leave()
    expect(talkStore.get().who).toBeNull()
  })

  it("knows who is near, and does nothing when nobody is", () => {
    at(0)
    talkTick("otto", false)
    expect(nearest()).toBe("otto")
    talkTick(null, false)
    talkTo(nearest())
    expect(talkStore.get().who).toBeNull()
  })

  it("has news after something happens, until it has been said", () => {
    at(0)
    const bursting = () => FOLK_IDS.filter(news)
    expect(bursting()).toEqual([])
    noticed("clock-spun")
    expect(bursting()).toEqual(["pim", "otto"])
    noticed("ball-hit-me", "mags")
    expect(bursting()).toEqual(["pim", "mags", "otto"])
    talkTo("mags")
    leave()
    expect(bursting()).toEqual(["pim", "otto"])
    expect(hasNews("pim", newMemory(), noon)).toBe(false)
  })

  it("is heard once for each part", () => {
    at(0)
    const heard = vi.fn<(who: FolkId) => void>()
    onVoice(heard)
    talkTo("otto")
    if (talkStore.get().more) next()
    expect(heard.mock.calls.every(([who]) => who === "otto")).toBe(true)
    expect(heard).toHaveBeenCalledTimes(talkStore.get().parts.length)
  })
})

describe("the bubble", () => {
  const SCREENS = [
    [320, 568, true],
    [390, 844, true],
    [844, 390, true],
    [1440, 900, false],
  ] as const

  it("stays on the clear part of every screen, wherever the head is", () => {
    for (const [width, height, touch] of SCREENS) {
      const clear = clearOf(width, height, touch)
      const [w, h] = [Math.min(304, width - 24), 118]
      for (let x = -200; x <= width + 200; x += 50)
        for (let y = -200; y <= height + 200; y += 50) {
          const { left, top } = bubbleSpot(x, y, w, h, clear)
          expect(left).toBeGreaterThanOrEqual(clear.left)
          expect(top).toBeGreaterThanOrEqual(clear.top)
          expect(left + w).toBeLessThanOrEqual(clear.right)
          expect(top + h).toBeLessThanOrEqual(clear.bottom)
        }
    }
  })

  it("points at the head only when it is over it", () => {
    const clear = clearOf(1440, 900, false)
    expect(bubbleSpot(700, 500, 300, 100, clear)).toEqual({ left: 550, top: 388, tail: 150 })
    expect(bubbleSpot(-300, 500, 300, 100, clear).tail).toBeNull()
    expect(bubbleSpot(700, 20, 300, 100, clear).tail).toBeNull()
  })
})
