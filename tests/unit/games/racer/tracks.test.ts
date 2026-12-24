import { describe, expect, it } from "vitest"
import { ROOM, buildIsland, clearance } from "@/games/racer/scenery"
import { EDGE, SPECS, beside, buildTrack, locate } from "@/games/racer/tracks"

describe.each(SPECS.map((s) => [s.name, buildTrack(s)] as const))("%s", (_, track) => {
  const n = track.line2d.length

  it("is a closed loop with evenly spaced points", () => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [track.line2d[i], track.line2d[(i + 1) % n]]
      expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(track.step, 1)
    }
  })

  it("never bends so tightly that the inside edge folds over itself", () => {
    // The slow strip has to stay a strip: the tightest bend is no smaller than half its width, give or take a rounding.
    expect(Math.max(...track.bend.map(Math.abs)) * (EDGE - 0.6)).toBeLessThan(1)
  })

  it("keeps separate pieces of road apart", () => {
    for (let i = 0; i < n; i += 2)
      for (let j = i + 26; j < n; j += 2) {
        if (n - j + i < 26) continue
        const [a, b] = [track.line2d[i], track.line2d[j]]
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(EDGE * 2 + 1)
      }
  })

  it("knows which side of the road a point is on", () => {
    for (const side of [-3, 0, 3]) {
      const [x, y] = beside(track, 40, side)
      const spot = locate(track, x, y, 38)
      expect(spot.side).toBeCloseTo(side, 0)
      expect(Math.abs(spot.along - 40 * track.step)).toBeLessThan(1.5)
    }
  })

  it("asks for medals in order", () => {
    const { gold, silver, bronze } = track.medals
    expect(gold).toBeLessThan(silver)
    expect(silver).toBeLessThan(bronze)
  })

  it("plants nothing on the track, and the same things every time", () => {
    const island = buildIsland(track)
    expect(island.props.length).toBeGreaterThan(50)
    for (const p of island.props) expect(clearance(track, p.x, p.y)).toBeGreaterThan(EDGE + ROOM[p.kind] * p.size)
    expect(buildIsland(track).props).toEqual(island.props)
  })
})
