import { beforeEach, describe, expect, it } from "vitest"

import { STICK_SLOP } from "@/lib/joystick"
import { createTouchGestures, type Gesture } from "@/lib/touch-gestures"

/** Spec 17, two hands: who owns a finger is settled when it lands. */

let g: ReturnType<typeof createTouchGestures>
beforeEach(() => {
  g = createTouchGestures()
})

const past = STICK_SLOP + 1
/** A look's distance, to a thousandth of a pixel. */
const look = (r: Gesture | null) => (r?.kind === "look" ? [r.dx, r.dy].map((v) => Math.round(v * 1000) / 1000 + 0) : r)

describe("one finger on the world", () => {
  it("is a tap until it moves past the slop", () => {
    g.down(1, 100, 100, "world")
    expect(g.move(1, 100 + STICK_SLOP - 1, 100)).toBeNull()
    expect(g.up(1)).toEqual({ was: "tap" })
  })
  it("turns the camera once past it, without jumping by the slop", () => {
    g.down(1, 100, 100, "world")
    expect(look(g.move(1, 100 + past, 100))).toEqual([1, 0])
    expect(g.move(1, 100 + past + 7, 96)).toEqual({ kind: "look", dx: 7, dy: -4 })
    expect(g.up(1)).toEqual({ was: "drag" })
  })
  it("keeps a quick flick that arrives as one big move, less the slop", () => {
    g.down(1, 100, 100, "world")
    expect(look(g.move(1, 100, 200))).toEqual([0, 100 - STICK_SLOP])
  })
  it("still counts as a drag if it comes back to where it started", () => {
    g.down(1, 100, 100, "world")
    g.move(1, 160, 100)
    g.move(1, 100, 100)
    expect(g.up(1)).toEqual({ was: "drag" })
  })
})

describe("the stick", () => {
  it("steers with the finger that landed on it, from the first touch", () => {
    expect(g.down(1, 300, 600, "stick")).toEqual({ kind: "steer", x: 300, y: 600 })
    // Wherever that finger wanders, it keeps steering.
    expect(g.move(1, 20, 20)).toEqual({ kind: "steer", x: 20, y: 20 })
    expect(g.up(1)).toEqual({ was: "steer" })
  })
  it("ignores a second finger on it", () => {
    g.down(1, 300, 600, "stick")
    expect(g.down(2, 310, 600, "stick")).toBeNull()
    expect(g.move(2, 340, 600)).toBeNull()
    expect(g.up(2)).toBeNull()
    expect(g.move(1, 305, 590)).toEqual({ kind: "steer", x: 305, y: 590 })
  })
})

describe("two thumbs", () => {
  it("move and look at the same time, in either order, and neither disturbs the other", () => {
    for (const order of [["stick", "world"], ["world", "stick"]] as const) {
      g = createTouchGestures()
      for (const on of order) g.down(on === "stick" ? 1 : 2, on === "stick" ? 300 : 80, 500, on)
      g.move(2, 80 + past, 500)
      expect(g.move(1, 300, 460)).toEqual({ kind: "steer", x: 300, y: 460 })
      expect(g.move(2, 80 + past + 5, 500)).toEqual({ kind: "look", dx: 5, dy: 0 })
      // Lifting the look finger leaves the steering alone.
      expect(g.up(2)).toEqual({ was: "drag" })
      expect(g.move(1, 300, 455)).toEqual({ kind: "steer", x: 300, y: 455 })
    }
  })
  it("a tap with the other hand is still a tap while steering", () => {
    g.down(1, 300, 600, "stick")
    g.down(2, 80, 300, "world")
    expect(g.up(2)).toEqual({ was: "tap" })
  })
})

describe("pinch", () => {
  it("two fingers on the world zoom: spreading them brings the camera closer", () => {
    g.down(1, 100, 100, "world")
    g.down(2, 200, 100, "world")
    expect(g.move(2, 300, 100)).toEqual({ kind: "pinch", scale: 0.5 })
    expect(g.move(1, 200, 100)).toEqual({ kind: "pinch", scale: 2 })
  })
  it("works with a thumb held on the stick", () => {
    g.down(1, 300, 600, "stick")
    g.down(2, 100, 100, "world")
    g.down(3, 200, 100, "world")
    expect(g.move(3, 150, 100)).toEqual({ kind: "pinch", scale: 2 })
    expect(g.move(1, 300, 580)).toEqual({ kind: "steer", x: 300, y: 580 })
  })
  it("is never a tap, even with still fingers", () => {
    g.down(1, 100, 100, "world")
    g.down(2, 200, 100, "world")
    expect(g.up(1)).toEqual({ was: "drag" })
    expect(g.up(2)).toEqual({ was: "drag" })
  })
  it("leaves the last finger waiting for a fresh drag, so the view doesn't lurch as they lift", () => {
    g.down(1, 100, 100, "world")
    g.down(2, 200, 100, "world")
    g.move(2, 260, 100)
    g.up(1)
    expect(g.move(2, 263, 100)).toBeNull()
    expect(look(g.move(2, 260 + past, 100))).toEqual([1, 0])
    expect(g.move(2, 260 + past + 4, 100)).toEqual({ kind: "look", dx: 4, dy: 0 })
  })
  it("survives two fingers on the same pixel", () => {
    g.down(1, 100, 100, "world")
    g.down(2, 100, 100, "world")
    const r = g.move(2, 150, 100)
    expect(r?.kind).toBe("pinch")
    expect(Number.isFinite(r?.kind === "pinch" ? r.scale : NaN)).toBe(true)
  })
})

describe("letting go of everything", () => {
  it("forgets every finger and says whether one was steering", () => {
    g.down(1, 300, 600, "stick")
    g.down(2, 80, 300, "world")
    g.reset()
    expect(g.move(1, 300, 500)).toBeNull()
    expect(g.move(2, 180, 300)).toBeNull()
    expect(g.up(1)).toBeNull()
    // And a new finger can take the stick.
    expect(g.down(3, 300, 600, "stick")).toEqual({ kind: "steer", x: 300, y: 600 })
  })
  it("ignores fingers it never saw land", () => {
    expect(g.move(9, 1, 1)).toBeNull()
    expect(g.up(9)).toBeNull()
  })
})
