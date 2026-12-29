import { describe, expect, it } from "vitest"

import { growScale } from "@/components/world/toys/grow-in"

describe("a toy coming up out of the ground", () => {
  it("starts at nothing, overshoots a little, and ends at its full size", () => {
    expect(growScale(0)).toBe(0)
    expect(growScale(1)).toBe(1)
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => growScale(i / 100)))
    expect(peak).toBeGreaterThan(1)
    expect(peak).toBeLessThan(1.15)
  })
})
