import { describe, expect, it } from "vitest"

import { declutter, type LabelBox } from "@/lib/declutter"

const box = (id: string, x: number, y: number, shown = false): LabelBox => ({ id, x, y, width: 100, height: 30, shown })

describe("declutter", () => {
  it("shows every name when they all have room", () => {
    expect([...declutter([box("a", 0, 0), box("b", 120, 0), box("c", 0, 50)])]).toEqual(["a", "b", "c"])
  })
  it("gives way to the name earlier in the list", () => {
    expect([...declutter([box("a", 0, 0), box("b", 60, 10), box("c", 120, 0)])]).toEqual(["a", "c"])
  })
  it("a name that was hidden doesn't block the next one", () => {
    // b loses to a; c overlaps only b, so it stays.
    expect(declutter([box("a", 0, 0), box("b", 90, 0), box("c", 180, 0)]).has("c")).toBe(true)
  })
  it("doesn't flicker at the edge: a shown name stays where a hidden one wouldn't appear", () => {
    const a = box("a", 0, 0)
    expect(declutter([a, box("b", 101, 0, false)]).has("b")).toBe(false)
    expect(declutter([a, box("b", 101, 0, true)]).has("b")).toBe(true)
    expect(declutter([a, box("b", 98, 0, true)]).has("b")).toBe(true)
    expect(declutter([a, box("b", 90, 0, true)]).has("b")).toBe(false)
  })
})
