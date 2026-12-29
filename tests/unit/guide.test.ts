import { describe, expect, it, vi } from "vitest"

import { viewToGround, type Vec2 } from "@/lib/walk"
import { bearing, edgeOf, inGlass, inView, MOST, pick, spread, strength, type Mark } from "@/components/world/guide/guide"
import { guide, guideStore, listFor, recallGuide, setGuide, setSeaGuide, toggleGuide } from "@/components/world/guide/guide-store"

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

describe("the arrows at the edge of the screen", () => {
  it("sit on the side you'd turn to, lower the further round it is", () => {
    const half = 0.4
    const [beside, behind] = [edgeOf(1.2, half, 0), edgeOf(2.6, half, 0)]
    expect(beside.side).toBe(1)
    expect(edgeOf(-1.2, half, 0).side).toBe(-1)
    expect(behind.down).toBeGreaterThan(beside.down)
    expect(edgeOf(0.1, half, 0).down).toBe(0)
    expect(edgeOf(-Math.PI, half, 0).down).toBe(1)
  })
  it("don't hop from side to side while a place is right behind you", () => {
    expect(edgeOf(-3.1, 0.4, 1).side).toBe(1)
    expect(edgeOf(3.1, 0.4, -1).side).toBe(-1)
    expect(edgeOf(-2.7, 0.4, 1).side).toBe(-1)
  })
  it("keep apart, in order, and inside the room there is", () => {
    const got = spread([300, 310, 100, 690], 46, 90, 700)
    const sorted = [...got].sort((a, b) => a - b)
    sorted.forEach((y, i) => i && expect(y - sorted[i - 1]).toBeGreaterThanOrEqual(45.9))
    expect(got[0]).toBeLessThan(got[1])
    expect(got[2]).toBe(100)
    // Too little room: they share it, and nobody leaves.
    const tight = spread([5, 5, 5, 5], 46, 10, 100)
    expect(Math.min(...tight)).toBeGreaterThanOrEqual(9.99)
    expect(Math.max(...tight)).toBeLessThanOrEqual(100.01)
    expect(new Set(tight).size).toBe(4)
  })
})

describe("what counts as in view", () => {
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

describe("the switch", () => {
  it("turns the arrows and the compass off and on, tells the page, and remembers", () => {
    const kept = new Map<string, string>()
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) })
    const heard = vi.fn()
    const off = guideStore.subscribe(heard)
    expect(guide.on).toBe(true)
    toggleGuide()
    expect([guide.on, heard.mock.calls.length]).toEqual([false, 1])
    guide.on = true
    recallGuide()
    expect(guide.on).toBe(false)
    toggleGuide()
    expect(guide.on).toBe(true)
    off()
    vi.unstubAllGlobals()
  })
})
