import { describe, expect, it } from "vitest"

import { angleDelta, viewToGround, type Vec2 } from "@/lib/walk"
import { bearing, inGlass, inView, MOST, pick, seats, strength, type Mark } from "@/components/world/guide/guide"
import { listFor, setGuide, setSeaGuide } from "@/components/world/guide/guide-store"

const mark = (id: string, x: number, z: number): Mark => ({ id, name: id, color: "#fff", at: [x, z], up: 3, near: 3 })

describe("which places get an arrow", () => {
  const many = Array.from({ length: 9 }, (_, i) => mark(`p${i}`, 0, 10 * (i + 1)))
  it("takes the nearest, nearest first", () => {
    const got = pick(many, [0, 0], null)
    expect(got.map((g) => g.mark.id)).toEqual(["p0", "p1", "p2", "p3", "p4"].slice(0, MOST))
  })
  it("always keeps the one you're headed for", () => {
    const got = pick(many, [0, 0], "p8").map((g) => g.mark.id)
    expect(got).toHaveLength(MOST)
    expect(got).toContain("p8")
  })
  it("makes the nearest the strongest and never lets one disappear for being far", () => {
    expect(strength(20, 20)).toBe(1)
    expect(strength(80, 20)).toBeLessThan(strength(40, 20))
    expect(strength(9999, 1)).toBeGreaterThanOrEqual(0.3)
  })
})

describe("the ring", () => {
  it("seats arrows apart when places lie the same way", () => {
    const got = seats([0, 0.05, 0.1, 3], 0.4)
    for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) expect(Math.abs(angleDelta(got[i], got[j]))).toBeGreaterThan(0.38)
    // Nobody gives up their order, and whoever had room stays put.
    expect(got[0]).toBeLessThan(got[1])
    expect(got[1]).toBeLessThan(got[2])
    expect(got[3]).toBe(3)
  })
  it("doesn't flicker as a place sits on the edge of the picture", () => {
    const at = (x: number) => ({ x, y: 0, ahead: true })
    expect(inView(at(0.94), 0, false)).toBe(false)
    expect(inView(at(0.94), 0, true)).toBe(true)
    expect(inView({ x: 0, y: 0, ahead: false }, 0.5, true)).toBe(false)
    // A big island counts as soon as its side is in.
    expect(inView(at(1.1), 0.3, false)).toBe(true)
  })
})

describe("the glass", () => {
  it("puts what is ahead of the camera up, and your right on the right, whichever way you look", () => {
    for (const yaw of [0, 0.7, 2.4, -1.9]) {
      const from: Vec2 = [12, -30]
      const [ax, az] = viewToGround([0, -1], yaw)
      const ahead = inGlass(from, [from[0] + ax * 50, from[1] + az * 50], yaw, 100)
      expect(ahead.x).toBeCloseTo(0)
      expect(ahead.y).toBeCloseTo(-0.5)
      const [rx, rz] = viewToGround([1, 0], yaw)
      const right = inGlass(from, [from[0] + rx * 50, from[1] + rz * 50], yaw, 100)
      expect(right.x).toBeCloseTo(0.5)
      expect(right.y).toBeCloseTo(0)
      expect(right.turn).toBeCloseTo(Math.PI / 2)
    }
  })
  it("leaves a needle on the rim for whatever is too far to show", () => {
    expect(inGlass([0, 0], [0, 50], 0, 100).out).toBe(false)
    const far = inGlass([0, 0], [0, 900], 0, 100)
    expect(far.out).toBe(true)
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(1)
  })
})

describe("whose list it is", () => {
  it("follows you from one island to the next, and out to sea", () => {
    const [a, b] = [[mark("house", 1, 1)], [mark("cabinet", 200, 0)]]
    const off = [setGuide("a", { marks: a, range: 30, land: { at: [0, 0], reach: 24 } }), setGuide("b", { marks: b, range: 30, land: { at: [200, 0], reach: 20 } })]
    setSeaGuide({ marks: [mark("isle", 0, 0)], range: 170, pace: 10 })
    expect(listFor([5, 5], false)?.marks).toBe(a)
    expect(listFor([190, 5], false)?.marks).toBe(b)
    expect(listFor([190, 5], true)?.marks[0].id).toBe("isle")
    off.forEach((f) => f())
    expect(listFor([5, 5], false)).toBeNull()
  })
  it("measures bearings as the explorer's own heading does", () => {
    expect(bearing([0, 0], [0, 5])).toBe(0)
    expect(bearing([0, 0], [5, 0])).toBeCloseTo(Math.PI / 2)
  })
})
