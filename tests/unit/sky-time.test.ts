import { describe, expect, it } from "vitest"

import { between, blendAt, contrast, direction, HOLDS, localHour, mixHex, oklchToHex, phaseAt, PHASES, SKY_ATTR, skyScript, turnAt, wrapTurn } from "@/lib/sky-time"

const MINUTES = Array.from({ length: 24 * 60 }, (_, m) => m / 60)

/** Every step of the wheel, a third of a degree apart. */
const TURNS = Array.from({ length: 1080 }, (_, i) => i / 1080)
const phaseAtHour = (hour: number) => phaseAt(turnAt(hour))

describe("the visitor's part of the day", () => {
  it.each([
    [0, "night"],
    [3, "night"],
    [6.5, "dawn"],
    [8, "day"],
    [12, "day"],
    [17, "day"],
    [18.5, "dusk"],
    [21, "night"],
    [23.99, "night"],
  ] as const)("at %s it is %s", (hour, phase) => expect(phaseAtHour(hour)).toBe(phase))

  it("reads the clock's own local time", () => {
    expect(localHour(new Date(2026, 5, 1, 18, 30, 0))).toBe(18.5)
    expect(localHour(new Date(2026, 11, 31, 0, 0, 36))).toBeCloseTo(0.01)
  })

  it("keeps the plain day from eight to five", () => {
    for (const h of MINUTES.filter((m) => m >= 8 && m <= 17)) expect(blendAt(turnAt(h))).toEqual({ from: "day", to: "day", t: 0 })
  })

  it("wraps hours outside a day, and shows the day when the clock is broken", () => {
    expect(phaseAtHour(24 + 12)).toBe("day")
    expect(phaseAtHour(-1)).toBe("night")
    expect(turnAt(NaN)).toBe(0)
    expect(blendAt(NaN)).toEqual({ from: "day", to: "day", t: 0 })
  })

  it("turns the wheel once a day, always forwards and never with a jump", () => {
    let round = 0
    for (const h of MINUTES) {
      const step = wrapTurn(turnAt(h + 1 / 60) - turnAt(h))
      expect(step, `at ${h}`).toBeGreaterThan(0)
      expect(step, `at ${h}`).toBeLessThan(0.003)
      round += step
    }
    expect(round).toBeCloseTo(1, 6)
  })
})

describe("the wheel", () => {
  it("has noon at the top, then sunset, midnight and sunrise, a quarter apart", () => {
    expect([0, 0.25, 0.5, 0.75, 1].map(phaseAt)).toEqual(["day", "dusk", "night", "dawn", "day"])
  })

  it("goes through the phases in order, with t always 0..1", () => {
    const seen: string[] = []
    for (const turn of TURNS) {
      const { from, to, t } = blendAt(turn)
      expect(t).toBeGreaterThanOrEqual(0)
      expect(t).toBeLessThanOrEqual(1)
      if (from !== to) expect((PHASES.indexOf(from) + 1) % PHASES.length).toBe(PHASES.indexOf(to))
      const now = phaseAt(turn)
      if (seen.at(-1) !== now) seen.push(now)
    }
    expect(seen).toEqual(["day", "dusk", "night", "dawn", "day"])
  })

  it("is the same on every lap, forwards and back", () => {
    for (const turn of [0.1, 0.3, 0.6, 0.9]) for (const lap of [-3, -1, 2]) expect(blendAt(turn + lap).t).toBeCloseTo(blendAt(turn).t, 9)
  })

  it("has no crack for a rounding error to fall through, where one phase hands over to the next", () => {
    for (const { phase, turn } of HOLDS)
      for (const at of turn)
        for (const off of [-1e-15, -1e-16, 0, 1e-16, 1e-15]) expect(phaseAt(at + off), `${phase} at ${at} + ${off}`).toBe(phase)
  })

  it("holds each phase still only for a moment, so most of a turn changes something", () => {
    for (const { phase, turn } of HOLDS) for (const t of turn) expect(blendAt(t)).toEqual({ from: phase, to: phase, t: 0 })
    expect(HOLDS.reduce((sum, { turn }) => sum + wrapTurn(turn[1] - turn[0]), 0)).toBeLessThan(0.25)
  })
})

describe("skyScript", () => {
  /** Run the script with a fake clock and page, and return the attribute it set. */
  function run(minute: number, clock?: () => never) {
    const set: Record<string, string> = {}
    const FakeDate = clock ?? function () {
      return { getHours: () => Math.floor(minute / 60), getMinutes: () => minute % 60, getSeconds: () => 0 }
    }
    const document = { documentElement: { setAttribute: (k: string, v: string) => void (set[k] = v) } }
    new Function("Date", "document", skyScript())(FakeDate, document)
    return set[SKY_ATTR]
  }

  it("agrees with phaseAt at every minute of the day, and leaves the day unmarked", () => {
    for (let m = 0; m < 24 * 60; m++) expect(run(m) ?? "day", `${Math.floor(m / 60)}:${m % 60}`).toBe(phaseAtHour(m / 60))
  })

  it("never throws", () => {
    const broken = function () {
      throw new Error("no clock")
    } as () => never
    expect(run(0, broken)).toBeUndefined()
  })
})

describe("colour", () => {
  it("returns both ends untouched and something between in the middle", () => {
    expect(mixHex("#123456", "#fedcba", 0)).toBe("#123456")
    expect(mixHex("#123456", "#fedcba", 1)).toBe("#fedcba")
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#636363")
  })

  it("survives a round trip through OKLab", () => {
    for (const c of ["#2f8ff0", "#ffab6b", "#0b1636", "#ffffff", "#000000"]) expect(mixHex(c, c, 0.5)).toBe(c)
  })

  it("matches known values", () => {
    expect(oklchToHex([1, 0, 0])).toBe("#ffffff")
    // CSS Color 4: red is oklch(0.628 0.2577 29.23).
    expect(oklchToHex([0.62796, 0.25768, 29.234])).toBe("#ff0000")
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21)
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2)
  })
})

describe("direction", () => {
  it("points where the compass says", () => {
    const near = (a: readonly number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]))
    near(direction(0, 0), [0, 0, -1])
    near(direction(90, 0), [1, 0, 0])
    near(direction(40, 90), [0, 1, 0])
    near(between(direction(0, 0), direction(90, 0), 0.5), direction(45, 0) as unknown as number[])
  })
})
