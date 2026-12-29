import { describe, expect, it } from "vitest"

import { CONE, emptyCone, isFull, NOZZLE, pour, ROPE, SLIDE, type Swirl } from "@/lib/soft-serve"

/** Hold the lever for some seconds, let go, and wait for the last of it to land. Counts the loops the rope makes on the way. */
function serve(height: number, seconds: number, x = (t: number) => t * 0, dt = 1 / 60) {
  const s = emptyCone()
  s.nozzle = height
  let turned = 0
  for (let t = 0; t < seconds + 2; t += dt) {
    const way = s.way
    pour(s, { held: t < seconds, x: x(t), height }, dt)
    // The way starts over with each strand.
    if (Math.abs(s.way - way) < 1) turned += s.way - way
  }
  return { s, loops: Math.abs(turned) / (2 * Math.PI) }
}

/** The pile's radius between two heights. */
const width = (s: Swirl, from: number, to: number) => Math.max(...s.laid.filter((p) => p.y >= from && p.y < to).map((p) => Math.hypot(p.x, p.z)))

describe("soft serve", () => {
  it("coils by itself when it is poured from high up", () => {
    expect(serve(NOZZLE.high, 2.8).loops).toBeGreaterThan(3)
  })

  it("lands in a plain lump when it is poured from close by", () => {
    const { s, loops } = serve(NOZZLE.low, 2)
    expect(loops).toBeLessThan(0.5)
    expect(s.laid.length).toBeGreaterThan(4)
  })

  it("makes bigger loops from higher", () => {
    expect(width(serve(NOZZLE.high, 1.2).s, -1, 0.3)).toBeGreaterThan(width(serve(1, 1.2).s, -1, 0.3) * 1.5)
  })

  it("narrows to a tip as the pile gets nearer to the nozzle", () => {
    const { s } = serve(NOZZLE.high, 9)
    const top = Math.max(...s.laid.map((p) => p.y))
    expect(isFull(s)).toBe(true)
    expect(top).toBeGreaterThan(0.8)
    expect(width(s, -1, top * 0.3)).toBeGreaterThan(width(s, top * 0.7, 9) * 1.5)
    expect(s.laid.at(-1)!.r).toBe(0)
  })

  it.each([
    ["held still", () => 0],
    ["slid about", (t: number) => Math.sin(t * 2.2)],
    ["at the end of its rail", () => 1],
  ])("never goes through the cone with it %s, nor through the nozzle", (_, x) => {
    for (const height of [NOZZLE.low, NOZZLE.rest, NOZZLE.high]) {
      const { s } = serve(height, 6, x)
      for (const p of s.laid) {
        // The cone's wall at this height. Above the mouth there is none.
        const wall = CONE.mouth * Math.max(0, 1 + p.y / CONE.depth)
        if (p.y < 0) expect(Math.hypot(p.x, p.z), `${p.x} ${p.y} ${p.z}`).toBeGreaterThan(wall)
        expect(p.y).toBeLessThan(height)
      }
    }
  })

  it("lays the same swirl on a slow screen as on a fast one", () => {
    const [fast, slow] = [serve(NOZZLE.high, 2, undefined, 1 / 120), serve(NOZZLE.high, 2, undefined, 1 / 20)]
    expect(Math.abs(fast.s.laid.length - slow.s.laid.length)).toBeLessThanOrEqual(3)
    expect(slow.loops).toBeCloseTo(fast.loops, 0)
  })

  it("stops when it is full, and moves the cone no farther than its rail", () => {
    const { s } = serve(NOZZLE.high, 20, () => 5)
    expect(s.rope).toBe("none")
    // And the little that was still in the air.
    expect(s.used).toBeLessThan(ROPE.length + 0.5)
    expect(serve(NOZZLE.high, 20, () => 1).s.cone).toBeCloseTo(SLIDE)
  })
})
