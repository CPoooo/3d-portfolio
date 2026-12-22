import { describe, expect, it } from "vitest"

import { blendAt, contrast, direction, HOLDS, localHour, mixHex, oklchToHex, phaseAt, PHASES, SKY_ATTR, skyScript, turn } from "@/lib/sky-time"

const MINUTES = Array.from({ length: 24 * 60 }, (_, m) => m / 60)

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
  ] as const)("at %s it is %s", (hour, phase) => expect(phaseAt(hour)).toBe(phase))

  it("reads the clock's own local time", () => {
    expect(localHour(new Date(2026, 5, 1, 18, 30, 0))).toBe(18.5)
    expect(localHour(new Date(2026, 11, 31, 0, 0, 36))).toBeCloseTo(0.01)
  })

  it("holds each phase still, and keeps the plain day from eight to five", () => {
    for (const { phase, from, to } of HOLDS) for (const h of [from, to]) expect(blendAt(h)).toEqual({ from: phase, to: phase, t: 0 })
    for (const h of MINUTES.filter((m) => m >= 8 && m <= 17)) expect(blendAt(h)).toEqual({ from: "day", to: "day", t: 0 })
  })

  it("goes through the phases in order, once a day, with t always 0..1", () => {
    const seen: string[] = []
    for (const h of MINUTES) {
      const { from, to, t } = blendAt(h)
      expect(t).toBeGreaterThanOrEqual(0)
      expect(t).toBeLessThanOrEqual(1)
      if (from !== to) expect((PHASES.indexOf(from) + 1) % PHASES.length).toBe(PHASES.indexOf(to))
      const now = phaseAt(h)
      if (seen.at(-1) !== now) seen.push(now)
    }
    expect(seen).toEqual(["night", "dawn", "day", "dusk", "night"])
  })

  it("wraps hours outside a day, and shows the day when the clock is broken", () => {
    expect(phaseAt(24 + 12)).toBe("day")
    expect(phaseAt(-1)).toBe("night")
    expect(blendAt(NaN)).toEqual({ from: "day", to: "day", t: 0 })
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
    for (let m = 0; m < 24 * 60; m++) expect(run(m) ?? "day", `${Math.floor(m / 60)}:${m % 60}`).toBe(phaseAt(m / 60))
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
    near(turn(direction(0, 0), direction(90, 0), 0.5), direction(45, 0) as unknown as number[])
  })
})
