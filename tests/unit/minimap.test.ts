import { describe, expect, it } from "vitest"

import { coastline, fromMap, headingToDegrees, MAP_EXTENT, MAP_SIZE, pathFrom, groundPixels, mixColours, pickAt, PICK_RADIUS, toMap } from "@/lib/minimap"
import { shoreRadius } from "@/components/world/terrain"
import { ISLAND_RADIUS } from "@/lib/world"

describe("minimap projection", () => {
  it("puts the landing spot in the middle", () => {
    expect(toMap([0, 0])).toEqual([MAP_SIZE / 2, MAP_SIZE / 2])
  })

  it("is north-up like the camera: -z is up, +x is right", () => {
    const [, up] = toMap([0, -10])
    const [right] = toMap([10, 0])
    expect(up).toBeLessThan(MAP_SIZE / 2)
    expect(right).toBeGreaterThan(MAP_SIZE / 2)
  })

  it("maps the edge of the extent to the edge of the map", () => {
    expect(toMap([MAP_EXTENT, -MAP_EXTENT])).toEqual([MAP_SIZE, 0])
  })

  it("round-trips through fromMap", () => {
    for (const p of [[3, -7], [-12.5, 4], [0, 20]] as [number, number][]) {
      const back = fromMap(toMap(p, 240), 240)
      expect(back[0]).toBeCloseTo(p[0], 9)
      expect(back[1]).toBeCloseTo(p[1], 9)
    }
  })
})

describe("headingToDegrees", () => {
  // The explorer faces [sin(h), cos(h)] on the ground; on the map +z is down.
  it("points down the map when facing +z (heading 0)", () => {
    expect(headingToDegrees(0)).toBe(180)
  })
  it("points up the map when facing -z", () => {
    expect(headingToDegrees(Math.PI)).toBeCloseTo(0, 9)
  })
  it("points right when facing +x", () => {
    expect(headingToDegrees(Math.PI / 2)).toBeCloseTo(90, 9)
  })
  it("always lands in [0, 360)", () => {
    for (const h of [-10, -Math.PI, 7, 100]) {
      const d = headingToDegrees(h)
      expect(d).toBeGreaterThanOrEqual(0)
      expect(d).toBeLessThan(360)
    }
  })
})

describe("coastline", () => {
  it("puts a point at the shore radius for each angle", () => {
    const pts = coastline(() => 5, 8)
    expect(pts).toHaveLength(8)
    for (const p of pts) expect(Math.hypot(...p)).toBeCloseTo(5, 9)
    expect(pts[0][0]).toBeCloseTo(0, 9)
    expect(pts[0][1]).toBeCloseTo(-5, 9) // angle 0 is north (-z)
  })

  it("follows the real island: every shore point is near the island's radius", () => {
    for (const p of coastline((a) => shoreRadius(a))) {
      const r = Math.hypot(...p)
      expect(r).toBeGreaterThan(ISLAND_RADIUS - 4)
      expect(r).toBeLessThan(ISLAND_RADIUS + 2)
    }
  })
})

describe("pathFrom", () => {
  it("draws a closed path with rounded numbers", () => {
    expect(pathFrom([[1.234, 2], [3, 4.56]])).toBe("M1.2 2L3 4.6Z")
  })
  it("is empty for no points", () => {
    expect(pathFrom([])).toBe("")
  })
})

describe("pickAt", () => {
  const spots = [
    { id: "a", position: [0, 0] as [number, number] },
    { id: "b", position: [5, 0] as [number, number] },
  ]
  it("picks the nearest place within reach", () => {
    expect(pickAt([3.1, 0], spots)?.id).toBe("b")
    expect(pickAt([0.5, 0.5], spots)?.id).toBe("a")
  })
  it("returns null on open ground", () => {
    expect(pickAt([0, 10], spots)).toBeNull()
  })
  it("counts a tap exactly at the radius", () => {
    expect(pickAt([0, PICK_RADIUS], spots)?.id).toBe("a")
  })
})

describe("mixColours", () => {
  it("averages by weight", () => {
    expect(mixColours([{ colour: "#ff0000", weight: 1 }, { colour: "#0000ff", weight: 1 }])).toEqual([128, 0, 128])
    expect(mixColours([{ colour: "#ffffff", weight: 3 }, { colour: "#000000", weight: 1 }])).toEqual([191, 191, 191])
  })
  it("ignores zero weights and handles none", () => {
    expect(mixColours([{ colour: "#123456", weight: 0 }])).toEqual([0, 0, 0])
  })
})

describe("groundPixels", () => {
  it("paints land and leaves sea transparent, north-up", () => {
    // Land only in the north half (z < 0).
    const px = groundPixels((_, z) => (z < 0 ? [10, 20, 30] : null), 4)
    const alpha = (i: number, j: number) => px[(j * 4 + i) * 4 + 3]
    expect(alpha(0, 0)).toBe(255)
    expect(alpha(3, 1)).toBe(255)
    expect(alpha(0, 2)).toBe(0)
    expect(px.slice(0, 3)).toEqual(new Uint8ClampedArray([10, 20, 30]))
  })
})
