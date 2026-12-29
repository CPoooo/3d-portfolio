import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { DRIFT_AT, DRIFT_END, FULL_STEER, REACH, keyInput, lift, press, slide, thumb, thumbInput } from "@/games/racer/input"

const at = (...xs: number[]) => {
  const t = thumb()
  press(t, xs[0])
  xs.slice(1).forEach((x) => slide(t, x))
  return t
}

describe("one thumb", () => {
  it("steers by how far it slides from wherever it landed", () => {
    expect(thumbInput(at(200))).toEqual({ steer: 0, drift: false })
    // Half the slide is less than half the steering, which leaves room for small corrections.
    const half = thumbInput(at(200, 200 + FULL_STEER / 2))
    expect(half.drift).toBe(false)
    expect(half.steer).toBeGreaterThan(0.3)
    expect(half.steer).toBeLessThan(0.5)
    expect(thumbInput(at(30, 30 - FULL_STEER))).toEqual({ steer: -1, drift: false })
  })

  it("ignores the little a resting thumb moves", () => {
    expect(thumbInput(at(200, 202)).steer).toBe(0)
    expect(thumbInput(at(200, 198)).steer).toBe(0)
    expect(thumbInput(at(200, 204)).steer).toBeGreaterThan(0)
  })

  it("keeps a drift to the left as steady as one to the right", () => {
    const left = at(200, 200 - DRIFT_AT)
    slide(left, 200 - DRIFT_END - 5)
    expect(thumbInput(left).drift).toBe(true)
    expect(thumbInput(at(200, 200 - REACH)).steer).toBe(-1)
  })

  it("drifts on a long slide, and further is tighter", () => {
    const near = thumbInput(at(100, 100 + DRIFT_AT))
    const far = thumbInput(at(100, 100 + REACH))
    expect(near.drift && far.drift).toBe(true)
    expect(far.steer).toBeGreaterThan(near.steer)
    expect(far.steer).toBe(1)
  })

  it("lets the fold go on lifting off or sliding back, not on a wobble", () => {
    const t = at(100, 100 + DRIFT_AT)
    slide(t, 100 + DRIFT_END + 5)
    expect(thumbInput(t).drift).toBe(true)
    slide(t, 100 + DRIFT_END - 5)
    expect(thumbInput(t).drift).toBe(false)
    const u = at(100, 40)
    lift(u)
    expect(thumbInput(u)).toEqual({ steer: 0, drift: false })
  })

  it("turns back at once after a very long slide", () => {
    const t = at(0, 300)
    slide(t, 300 - REACH - FULL_STEER)
    expect(thumbInput(t).steer).toBe(-1)
  })
})

it("reads keys, and opposite keys cancel out", () => {
  expect(keyInput(new Set(["ArrowRight", "Space"]))).toEqual({ steer: 1, drift: true })
  expect(keyInput(new Set(["KeyA", "ArrowRight"]))).toEqual({ steer: 0, drift: false })
})

it("listens only inside its own element, and never calls out", () => {
  const dir = new URL("../../../../src/games/racer/", import.meta.url)
  for (const file of readdirSync(dir)) {
    const text = readFileSync(new URL(file, dir), "utf8")
    expect(text, file).not.toMatch(/(window|document|globalThis)\s*\.\s*(addEventListener|on[a-z]+)/)
    expect(text, file).not.toMatch(/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|importScripts)\b/)
  }
})
