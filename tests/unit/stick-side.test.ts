import { describe, expect, it } from "vitest"

import { otherSide, readStickSide, STICK_SIDE_KEY, storeStickSide } from "@/lib/stick-side"

const fake = (seed: Record<string, string> = {}) => {
  const data = { ...seed }
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) }
}

describe("which side the stick sits on", () => {
  it("is the right until someone flips it", () => {
    expect(readStickSide(fake())).toBe("right")
    expect(readStickSide(null)).toBe("right")
    expect(readStickSide(fake({ [STICK_SIDE_KEY]: "sideways" }))).toBe("right")
  })
  it("remembers a flip", () => {
    const s = fake()
    storeStickSide(otherSide("right"), s)
    expect(readStickSide(s)).toBe("left")
    storeStickSide(otherSide("left"), s)
    expect(readStickSide(s)).toBe("right")
  })
  it("still works when storage throws (private browsing)", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      },
    }
    expect(readStickSide(broken)).toBe("right")
    expect(() => storeStickSide("left", broken)).not.toThrow()
  })
})
