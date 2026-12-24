import { describe, expect, it } from "vitest"

import { storeWelcomed, WELCOME_KEY, welcomed } from "@/lib/welcome"

describe("the first-visit welcome", () => {
  it("is still to come until it has been closed once", () => {
    const data: Record<string, string> = {}
    const s = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) }
    expect(welcomed(s)).toBe(false)
    storeWelcomed(s)
    expect(data[WELCOME_KEY]).toBe("seen")
    expect(welcomed(s)).toBe(true)
  })
  it("shows rather than breaks when storage is blocked", () => {
    expect(welcomed(null)).toBe(false)
    expect(() => storeWelcomed(null)).not.toThrow()
  })
})
