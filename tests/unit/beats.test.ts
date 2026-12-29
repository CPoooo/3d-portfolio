import { describe, expect, it } from "vitest"

import {
  attend,
  beamPower,
  BEAT_MS,
  beatT,
  bloomScale,
  doorAngle,
  hump,
  houseSquash,
  leafFall,
  letterHop,
  lidAngle,
  noteLift,
  openDelay,
  paperClimb,
  printerSheet,
  rotorSpeed,
  shake,
  strolling,
  windowGlow,
} from "@/lib/beats"
import type { Landmark } from "@/lib/world"

/** Spec 08: every place notices you and plays a short beat before its card opens. */

const LANDMARKS: Landmark[] = ["pole", "printer", "mailbox", "house", "tree", "cactus", "windmill", "lighthouse", "arcade", "piano"]
const steps = Array.from({ length: 41 }, (_, i) => i / 40)

describe("beat timing", () => {
  it("gives every landmark a beat, none longer than 1.2 s", () => {
    for (const l of LANDMARKS) {
      expect(BEAT_MS[l]).toBeGreaterThan(300)
      expect(BEAT_MS[l]).toBeLessThanOrEqual(1200)
    }
  })
  it("opens the card at the end of the beat, or at once with reduced motion", () => {
    expect(openDelay("printer", false)).toBe(BEAT_MS.printer)
    for (const l of LANDMARKS) expect(openDelay(l, true)).toBe(0)
  })
  it("maps elapsed time to 0..1 and clamps outside the beat", () => {
    expect(beatT(-50, "house")).toBe(0)
    expect(beatT(0, "house")).toBe(0)
    expect(beatT(BEAT_MS.house / 2, "house")).toBeCloseTo(0.5)
    expect(beatT(BEAT_MS.house * 3, "house")).toBe(1)
  })
})

describe("hump", () => {
  it("rises from 0 to 1 and settles back to 0", () => {
    expect(hump(0)).toBe(0)
    expect(hump(1)).toBeCloseTo(0, 6)
    expect(Math.max(...steps.map(hump))).toBeCloseTo(1, 1)
    for (const t of steps) expect(hump(t)).toBeGreaterThanOrEqual(0)
  })
})

describe("attend", () => {
  it("eases toward 1 while near and back to 0 after, never overshooting", () => {
    let a = 0
    for (let i = 0; i < 60; i++) a = attend(a, true, 1 / 60)
    expect(a).toBeGreaterThan(0.9)
    expect(a).toBeLessThanOrEqual(1)
    for (let i = 0; i < 120; i++) a = attend(a, false, 1 / 60)
    expect(a).toBeLessThan(0.05)
    expect(a).toBeGreaterThanOrEqual(0)
  })
  it("is steady for a huge frame (a tab coming back)", () => {
    expect(attend(0, true, 5)).toBeLessThanOrEqual(1)
    expect(attend(1, false, 5)).toBeGreaterThanOrEqual(0)
  })
})

describe("house", () => {
  it("keeps the door shut at rest, opens it near, and flings it wider in the beat", () => {
    expect(doorAngle(0, 0)).toBe(0)
    const near = doorAngle(1, 0)
    expect(near).toBeGreaterThan(1)
    expect(Math.max(...steps.map((t) => doorAngle(1, t)))).toBeGreaterThan(near)
    for (const t of steps) expect(doorAngle(1, t)).toBeLessThan(2.2)
  })
  it("glows the windows more near and most in the beat", () => {
    expect(windowGlow(1, 0)).toBeGreaterThan(windowGlow(0, 0))
    expect(windowGlow(1, 0.4)).toBeGreaterThan(windowGlow(1, 0))
  })
  it("squashes a touch in the beat and is square at rest", () => {
    expect(houseSquash(0)).toBe(0)
    expect(houseSquash(1)).toBeCloseTo(0, 6)
    for (const t of steps) expect(Math.abs(houseSquash(t))).toBeLessThan(0.08)
  })
})

describe("printer", () => {
  it("hides the sheet at rest apart from a peek", () => {
    const rest = printerSheet(0, 0, 0)
    expect(rest.out).toBeLessThan(0.2)
    expect(rest.tip).toBe(0)
  })
  it("feeds the sheet out steadily and presents it at the end of the beat", () => {
    let last = -1
    for (const t of steps.filter((t) => t <= 0.7)) {
      const s = printerSheet(1, t, 0)
      expect(s.out).toBeGreaterThanOrEqual(last - 1e-9)
      last = s.out
    }
    const end = printerSheet(1, 1, 1)
    expect(end.out).toBeCloseTo(1)
    expect(end.tip).toBeGreaterThan(0.2)
  })
  it("keeps a printed sheet out while held, and blinks faster near", () => {
    expect(printerSheet(0, 0, 1).out).toBeCloseTo(1)
    expect(printerSheet(1, 0, 0).blink).toBeGreaterThan(printerSheet(0, 0, 0).blink)
  })
})

describe("pole note", () => {
  it("hangs at rest, lifts near, and peels up furthest in the beat", () => {
    expect(noteLift(0, 0).tilt).toBe(0)
    expect(noteLift(1, 0).tilt).toBeGreaterThan(0.2)
    expect(Math.max(...steps.map((t) => noteLift(1, t).tilt))).toBeGreaterThan(noteLift(1, 0).tilt + 0.3)
    expect(noteLift(1, 0.5).flutter).toBeGreaterThan(noteLift(0, 0).flutter)
  })
})

describe("mailbox", () => {
  it("drops the lid and hops a letter only during the beat", () => {
    expect(lidAngle(0)).toBe(0)
    expect(letterHop(0).y).toBe(0)
    expect(Math.max(...steps.map(lidAngle))).toBeGreaterThan(1)
    expect(Math.max(...steps.map((t) => letterHop(t).y))).toBeGreaterThan(0.3)
    expect(letterHop(1).y).toBeCloseTo(0, 6)
  })
  it("brings the letter out through the open door, and back in the same way", () => {
    for (const t of steps) {
      const { out, y, spin, show } = letterHop(t)
      if (show) expect(lidAngle(t)).toBeGreaterThan(1.3)
      // Not clear of the box yet, so still level with the door and not turning.
      if (out < 0.79) expect(y).toBe(0)
      if (out < 0.79) expect(Math.abs(Math.sin(spin / 2))).toBeLessThan(0.05)
    }
  })
})

describe("tree", () => {
  it("shakes only during the beat", () => {
    expect(shake(0, 1.234)).toBe(0)
    expect(shake(1, 1.234)).toBeCloseTo(0, 6)
    expect(Math.max(...steps.map((t) => Math.abs(shake(t, t * 3))))).toBeGreaterThan(0.02)
  })
  it("drops leaves that fall, drift and fade out", () => {
    const start = leafFall(0, 0)
    const mid = leafFall(0.5, 0)
    const end = leafFall(1, 0)
    expect(start.fade).toBe(0)
    expect(mid.y).toBeLessThan(0)
    expect(mid.fade).toBeGreaterThan(0)
    expect(end.fade).toBeCloseTo(0, 6)
    expect(leafFall(0.5, 3).x).not.toBeCloseTo(leafFall(0.5, 0).x, 3)
  })
})

describe("cactus, windmill, lighthouse", () => {
  it("opens the flower near and pops it in the beat", () => {
    expect(bloomScale(1, 0)).toBeGreaterThan(bloomScale(0, 0))
    expect(Math.max(...steps.map((t) => bloomScale(1, t)))).toBeGreaterThan(bloomScale(1, 0))
    expect(bloomScale(1, 1)).toBeCloseTo(bloomScale(1, 0), 6)
  })
  it("spins faster near and fastest in the beat", () => {
    expect(rotorSpeed(1, 0)).toBeGreaterThan(rotorSpeed(0, 0))
    expect(Math.max(...steps.map((t) => rotorSpeed(1, t)))).toBeGreaterThan(rotorSpeed(1, 0) * 1.5)
  })
  it("brightens the beam near and flashes the lamp in the beat, within range", () => {
    expect(beamPower(1, 0).opacity).toBeGreaterThan(beamPower(0, 0).opacity)
    expect(Math.max(...steps.map((t) => beamPower(1, t).lamp))).toBeGreaterThan(beamPower(1, 0).lamp)
    for (const t of steps) expect(beamPower(1, t).opacity).toBeLessThanOrEqual(0.6)
  })
})

describe("the piano", () => {
  it("lets its paper climb when you come near, and leap in the beat, by less than waits inside the case", () => {
    expect(paperClimb(0, 0)).toBe(0)
    expect(paperClimb(1, 0)).toBeGreaterThan(0.3)
    for (const a of steps) for (const t of steps) expect(paperClimb(a, t)).toBeLessThan(1.1)
  })
  it("keeps its keys still until you are near, then presses one after another, each let go before the next", () => {
    const at = Array.from({ length: 600 }, (_, i) => strolling(i / 60, 1))
    expect(at.every((k) => k.key >= 0 && k.key < 15 && k.down >= 0 && k.down <= 1)).toBe(true)
    expect(new Set(at.map((k) => k.key)).size).toBeGreaterThan(4)
    for (let i = 1; i < at.length; i++) if (at[i].key !== at[i - 1].key) expect(Math.max(at[i].down, at[i - 1].down)).toBeLessThan(0.2)
    expect(strolling(3.1, 0).down).toBe(0)
  })
})
