import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { scallops, snip } from "@/components/site/paper/cut"
import { landmarkCutout } from "@/components/site/paper/cutouts"
import { meadow, mesa, paperPieces, stones, tagLines } from "@/components/site/paper/map"
import { FOOTPRINT } from "@/lib/walk"
import { biomeAt, buildPlaces, type Landmark } from "@/lib/world"

/** Spec 31: the paper island is the real one, laid flat. */

const places = buildPlaces()
const pieces = paperPieces()

describe("the paper island's map", () => {
  it("has a cutout for every place, and for every landmark a new one could be given", () => {
    expect(pieces.map((p) => p.id)).toEqual(places.map((p) => p.id))
    for (const l of Object.keys(FOOTPRINT) as Landmark[]) {
      const c = landmarkCutout(l, "#123456")
      expect(c.sheets.some((s) => s.edge), l).toBe(true)
      expect(c.width).toBeGreaterThan(0)
      expect(c.height).toBeGreaterThan(0)
    }
  })

  it("keeps the island's own order, left to right and back to front", () => {
    const order = (list: { id: string; at: readonly number[] }[], axis: 0 | 1) => [...list].sort((a, b) => a.at[axis] - b.at[axis]).map((p) => p.id)
    const real = places.map((p) => ({ id: p.id, at: p.position }))
    expect(order(pieces, 0)).toEqual(order(real, 0))
    expect(order(pieces, 1)).toEqual(order(real, 1))
  })

  it("moves a piece when its place moves", () => {
    const [moved] = paperPieces([{ ...places[2], position: [1, 2] }])
    expect(moved.at).toEqual([1, 2])
  })

  it("lays grass on the meadow and rock on the mesa", () => {
    for (const [x, z] of meadow()) if (Math.hypot(x, z) > 10) expect(biomeAt(x, z)).toBe("meadow")
    for (const [x, z] of mesa()) if (Math.hypot(x, z) > 10) expect(biomeAt(x, z)).toBe("mesa")
  })

  it("stops each trail before the place it leads to", () => {
    for (const p of pieces.filter((p) => Math.hypot(...p.at) > 6)) {
      const trail = stones(p.at)
      expect(trail.length).toBeGreaterThan(2)
      for (const s of trail) expect(Math.hypot(...s)).toBeLessThan(Math.hypot(...p.at) - 1)
    }
  })

  it("splits long names once, near the middle", () => {
    expect(tagLines("Rabbit Holes")).toEqual(["Rabbit Holes"])
    expect(tagLines("Typesafe Todo API")).toEqual(["Typesafe", "Todo API"])
    expect(tagLines("Tic-Tac-Toe Minimax AI")).toEqual(["Tic-Tac-Toe", "Minimax AI"])
    expect(tagLines("Supercalifragilistic")).toEqual(["Supercalifragilistic"])
  })
})

describe("scissors", () => {
  it("cut the same shape every time, so the server and the browser agree", () => {
    const square: [number, number][] = [[0, 0], [60, 0], [60, 60], [0, 60]]
    expect(snip(square, 7)).toBe(snip(square, 7))
    expect(snip(square, 7)).not.toBe(snip(square, 8))
    expect(scallops(400, 40, 50, 12, 3)).toEqual(scallops(400, 40, 50, 12, 3))
  })
})

describe("ink on paper", () => {
  const css = readFileSync("src/app/globals.css", "utf8")
  const token = (name: string) => {
    const hex = css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1]
    if (!hex) throw new Error(`--${name} isn't a plain colour in :root`)
    return hex
  }
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [light(token(a)), light(token(b))].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }

  it.each([["foreground", "sky"], ["foreground", "card"], ["muted-foreground", "card"], ["muted-foreground", "sky"]])("%s on %s is easy to read (7:1)", (ink, paper) => {
    expect(contrast(ink, paper)).toBeGreaterThanOrEqual(7)
  })

  it.each([["primary-foreground", "primary"], ["faint", "card"], ["ring", "sky"], ["ring", "card"]])("%s on %s is clear (4.5:1)", (ink, paper) => {
    expect(contrast(ink, paper)).toBeGreaterThanOrEqual(4.5)
  })
})
