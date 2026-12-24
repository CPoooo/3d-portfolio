import { describe, expect, it } from "vitest"

import { loopArrow, type Point } from "@/lib/loop-arrow"

const points = (d: string): Point[] => d.slice(1).split("L").map((p) => p.split(" ").map(Number) as Point)

/** How many times the line crosses itself: once for each loop. */
function crossings(p: Point[]) {
  const side = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  let n = 0
  for (let i = 1; i < p.length; i++)
    for (let j = i + 2; j < p.length; j++)
      if (side(p[i - 1], p[i], p[j - 1]) * side(p[i - 1], p[i], p[j]) < 0 && side(p[j - 1], p[j], p[i - 1]) * side(p[j - 1], p[j], p[i]) < 0) n++
  return n
}

/** Hand, tip and head size, about as measured on each screen. */
const screens: [string, Point, Point, number, number][] = [
  ["a small phone", [66, 89], [156, 69], 30, 1],
  ["a phone with Safari's bars", [66, 89], [215, 69], 30, 1],
  ["a phone", [76, 133], [238, 69], 30, 1],
  ["a phone held sideways", [60, 88], [600, 77], 42, 1],
  ["a laptop", [190, 260], [1212, 77], 42, 2],
  ["a wide desktop", [260, 330], [2300, 77], 42, 2],
]

describe("the welcome's arrow", () => {
  it.each(screens)("loops and still ends on the button on %s", (_, from, tip, size, loops) => {
    const a = loopArrow(from, tip, size)
    const line = points(a.line)
    expect(line[0]).toEqual(from)
    expect(a.head[0]).toEqual(tip)
    expect(crossings(line)).toBe(loops)
    expect(a.strips).toHaveLength(loops + 1)
    // It stays below the header, except on a wide screen, where there is open sky between the name and the button.
    for (const [x, y] of line) expect(y > tip[1] - 2 || (y > 24 && x > 200 && x < tip[0] - 40), `${x}, ${y}`).toBe(true)
    expect(Math.min(...line.map(([x]) => x))).toBeGreaterThanOrEqual(0)
    // The strip arrives in the middle of the head's back edge, and the head points up.
    const [, l, r] = a.head
    expect(line.at(-1)![0]).toBeCloseTo((l[0] + r[0]) / 2, 0)
    expect(line.at(-1)![1]).toBeCloseTo((l[1] + r[1]) / 2, 0)
    expect(line.at(-1)![1]).toBeGreaterThan(tip[1])
  })
})
