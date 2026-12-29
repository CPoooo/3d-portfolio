import { describe, expect, it } from "vitest"

import { hullGeometry, inks, repaint, sailGeometry } from "@/components/world/boat/card"
import { CARDS, CARD_NAMES, FIRST, livery, PARTS, readLivery, SURPRISES } from "@/components/world/boat/livery"
import { area, cutFrom, holds, part, readCut, SAILS, type Cut, type Point } from "@/components/world/boat/sail-cut"

/** A shaky thumb going round: up from the boom and back to the masthead. */
const thumb = (wobble: number, turn = 1): Point[] =>
  Array.from({ length: 90 }, (_, i) => {
    const a = (i / 89) * Math.PI
    return [0.05 + 0.8 * Math.sin(a) + Math.sin(i * 1.7) * wobble, 0.5 - 0.45 * turn * Math.cos(a) + Math.cos(i * 2.3) * wobble]
  })

describe("cutting a sail", () => {
  it("makes a sail of one line drawn by a shaky thumb, either way round", () => {
    for (const turn of [1, -1]) {
      const cut = cutFrom(thumb(0.012, turn)) as Cut
      expect(Array.isArray(cut)).toBe(true)
      expect(cut[0][0]).toBe(0)
      expect(cut[cut.length - 1][0]).toBe(0)
      // From the foot of the mast up, whichever end was drawn first.
      expect(cut[cut.length - 1][1]).toBeGreaterThan(cut[0][1])
      expect(cut.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true)
      expect(Math.abs(area(cut))).toBeGreaterThan(0.4)
    }
  })

  it("keeps a corner that was meant", () => {
    const corner = (cutFrom([[0, 0], [0.9, 0.1], [0, 1]]) as Cut).reduce((a, b) => (b[0] > a[0] ? b : a))
    expect(corner[0]).toBeGreaterThan(0.82)
  })

  it("says what went wrong instead of making a mess", () => {
    expect(cutFrom([])).toBe("small")
    expect(cutFrom([[0.1, 0.1], [0.2, 0.15], [0.1, 0.2]])).toBe("small")
    expect(cutFrom([[0, 0.1], [0.9, 0.9], [0.9, 0.1], [0, 0.95]])).toBe("crossed")
  })

  it("gives back what it kept, and nothing that wouldn't hold", () => {
    const cut = cutFrom(thumb(0)) as Cut
    expect(readCut(JSON.parse(JSON.stringify(cut)))).toEqual(cut)
    for (const bad of [null, "sail", [], [[0, 0], [5, 5], [0, 1]], [[0, 0], [0.5, "x"], [0, 1]], [[0.4, 0], [0.9, 0.5], [0, 1]], Array(400).fill([0, 0])]) expect(readCut(bad)).toBeNull()
  })

  it("stands every ready-made sail, and any thumb's, up as card", () => {
    for (const line of [...SAILS.map((s) => s.line), thumb(0.01)]) {
      const cut = cutFrom(line)
      expect(typeof cut).not.toBe("string")
      const g = sailGeometry(cut as Cut)
      expect([...g.attributes.position.array].every(Number.isFinite)).toBe(true)
      const parts = new Set(g.userData.parts as Uint8Array)
      for (const p of ["sail", "foot", "flag"] as const) expect(parts.has(PARTS.indexOf(p) + 1)).toBe(true)
      expect(g.attributes.position.count).toBeLessThan(4000)
      g.dispose()
    }
  })

  it("shares the sheet between its two colours", () => {
    const cut = cutFrom(SAILS[1].line) as Cut
    const whole = Math.abs(area(cut))
    expect(Math.abs(area(part(cut, 0.24, true))) + Math.abs(area(part(cut, 0.24, false)))).toBeCloseTo(whole, 3)
    expect(holds(cut, [0.5, 0.5], 0.2)).toBe(true)
    expect(holds(cut, [0.05, 0.5], 0.2)).toBe(false)
  })
})

describe("paint", () => {
  it("leaves the yard in the colours it always had", () => {
    expect(livery.colours).toEqual(FIRST)
    expect(CARDS[FIRST.hull]).toBe("#b44c2b")
  })

  it("runs along the boat and stops at the parts that aren't paint", () => {
    const g = hullGeometry()
    const before = Float32Array.from(g.attributes.color.array)
    const [from, to] = [inks(FIRST), inks(SURPRISES[0])]
    const changed = () => {
      let n = 0
      for (let i = 0; i < before.length; i += 3) if (Math.abs(g.attributes.color.array[i] - before[i]) > 0.01 || Math.abs(g.attributes.color.array[i + 2] - before[i + 2]) > 0.01) n++
      return n
    }
    repaint(g, from, to, 0)
    expect(changed()).toBe(0)
    repaint(g, from, to, 0.5)
    const half = changed()
    repaint(g, from, to, 1)
    expect(changed()).toBeGreaterThan(half)
    expect(half).toBeGreaterThan(0)
    // Mast and cut edges are nobody's.
    const parts = g.userData.parts as Uint8Array
    parts.forEach((p, i) => {
      if (!p) expect(g.attributes.color.array[i * 3]).toBe(before[i * 3])
    })
  })

  it("takes only real parts and real card from the device", () => {
    expect(readLivery({ colours: { hull: "teal", band: "url(evil)", wings: "teal", sail: 4 }, cut: "no" })).toEqual({ colours: { ...FIRST, hull: "teal" }, cut: null })
    expect(readLivery(null)).toEqual({ colours: FIRST, cut: null })
    expect(readLivery({ colours: { hull: "constructor" } }).colours.hull).toBe(FIRST.hull)
  })

  it("has enough card to choose from, all of it different", () => {
    expect(new Set(Object.values(CARDS)).size).toBe(CARD_NAMES.length)
    expect(CARD_NAMES.length % 8).toBe(0)
  })
})
