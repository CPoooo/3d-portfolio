import { describe, expect, it } from "vitest"

import { butterflyFrame, COOLDOWN, nearestFlower, noButterfly, STILL_FOR, type Flower, type Host } from "@/lib/butterfly"
import type { Vec3 } from "@/lib/camera"

const DT = 1 / 60
const perch: Vec3 = [0, 2.2, 0]
const here: Host = { still: true, perch, facing: 0 }
const FLOWERS: Flower[] = [
  { p: [9, 0, 0], color: "#ff0000" },
  { p: [0, 0, 6.4], color: "#00ff00" },
  { p: [3, 0, 40], color: "#0000ff" },
]

const run = (seconds: number, from = noButterfly(), host = here, flowers = FLOWERS) => {
  let b = from
  for (let t = 0; t < seconds; t += DT) b = butterflyFrame(b, host, () => nearestFlower(flowers, [0, 0]), DT)
  return b
}

describe("the butterfly", () => {
  it("comes only after ten seconds without a single step", () => {
    expect(run(STILL_FOR - 0.2).phase).toBe("away")
    expect(run(STILL_FOR + 0.2).phase).toBe("coming")
    const stirred = run(DT, run(STILL_FOR - 0.2), { ...here, still: false })
    expect(run(STILL_FOR - 0.2, stirred).phase).toBe("away")
  })

  it("comes from the nearest flower, in its colour, and not from one too far away", () => {
    const b = run(STILL_FOR + DT * 2)
    expect(b.color).toBe("#00ff00")
    expect(Math.hypot(b.pos[0], b.pos[2] - 6.4)).toBeLessThan(0.2)
    expect(run(60, noButterfly(), here, [FLOWERS[2]]).phase).toBe("away")
  })

  it("lands on the helmet and stays there", () => {
    const b = run(STILL_FOR + 9)
    expect(b.phase).toBe("resting")
    expect(b.pos).toEqual(perch)
  })

  it("flies without a jump all the way, there and back", () => {
    let b = run(STILL_FOR + DT)
    let fastest = 0
    for (let t = 0; t < 14; t += DT) {
      const n = butterflyFrame(b, { ...here, still: t < 8 }, () => null, DT)
      if (b.phase !== "away" && n.phase !== "away") fastest = Math.max(fastest, Math.hypot(...n.pos.map((v, i) => v - b.pos[i])) / DT)
      b = n
    }
    expect(fastest).toBeLessThan(12)
    expect(b.phase).toBe("away")
  })

  it("is off at the first step, up before away, and leaves them in peace a while", () => {
    const off = run(0.3, run(STILL_FOR + 9), { ...here, still: false })
    expect(off.phase).toBe("leaving")
    expect(off.pos[1] - perch[1]).toBeGreaterThan(Math.hypot(off.pos[0], off.pos[2]))
    expect(run(3, off, { ...here, still: false }).phase).toBe("away")
    expect(run(COOLDOWN - 2, off).phase).toBe("away")
    expect(run(COOLDOWN + 2, off).phase).not.toBe("away")
  })
})
