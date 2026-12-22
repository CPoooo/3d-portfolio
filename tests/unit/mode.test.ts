import { describe, expect, it } from "vitest"

import { MODE_KEY, readStoredMode, resolveMode, storeMode } from "@/lib/mode"

const capable = { stored: null, reducedMotion: false, webgl: true }

describe("resolveMode", () => {
  it("plays by default on a capable device", () => {
    expect(resolveMode(capable)).toBe("play")
  })
  it("respects a stored choice", () => {
    expect(resolveMode({ ...capable, stored: "lame" })).toBe("lame")
    expect(resolveMode({ ...capable, stored: "play" })).toBe("play")
  })
  it("ignores junk in storage", () => {
    expect(resolveMode({ ...capable, stored: "banana" })).toBe("play")
  })
  it.each([
    ["reduced motion", { reducedMotion: true }],
    ["no WebGL", { webgl: false }],
    ["Save-Data", { saveData: true }],
    ["2 GB of memory", { deviceMemory: 2 }],
    ["2 CPU cores", { hardwareConcurrency: 2 }],
  ])("falls back to lame with %s, even if play was stored", (_, extra) => {
    expect(resolveMode({ ...capable, stored: "play", ...extra })).toBe("lame")
  })
})

describe("mode storage", () => {
  it("round-trips through storage", () => {
    const map = new Map<string, string>()
    const s = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }
    storeMode("lame", s)
    expect(map.get(MODE_KEY)).toBe("lame")
    expect(readStoredMode(s)).toBe("lame")
  })
  it("never throws when storage is blocked", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      },
    }
    expect(() => storeMode("play", broken)).not.toThrow()
    expect(readStoredMode(broken)).toBeNull()
    expect(readStoredMode(null)).toBeNull()
  })
})
