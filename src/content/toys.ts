/**
 * The island's small toys: where each one stands, and every word they say. No React and no three.js.
 * Moving a toy, to other ground or to another island, is one line here: the scenery makes room for it,
 * the explorer walks round it and the camera rises over it, wherever it is.
 */
import type { Vec2 } from "@/lib/walk"

export type ToySpot = {
  id: string
  position: Vec2
  /** Which way its front looks, in radians round from straight at the landing camera. */
  facing: number
  /** Scenery keeps out of this circle. */
  clear: number
  /** The circle the explorer walks round, and how tall it stands. */
  footprint: number
  height: number
  /** Where the explorer stands to use it, from its middle: to its right, and out from its front. */
  stand: Vec2
  /** What the button says when the explorer is beside it, and the button's colour. */
  open: string
  accent: string
  /**
   * How near the explorer comes before the toy is downloaded and drawn. Every toy after the cart keeps this
   * shorter than its distance from the landing spot, so nothing new is drawn in the landing view (spec 47).
   */
  near?: number
}

/** Toys with a place of their own. */
export const TOYS = [
  { id: "soft-serve", position: [6, 5], facing: 0.15, clear: 3, footprint: 1.3, height: 3, stand: [-2.3, 1.7], open: "Pour a soft serve", accent: "#f0709a" },
  // Nothing to press: the ants just go about their work. `stand` and `open` are only what the type asks for.
  { id: "anthill", position: [9.5, 8.5], facing: 0, clear: 1.5, footprint: 0.55, height: 0.3, stand: [0, 1.2], open: "Watch the ants", accent: "#8f6140", near: 11 },
] as const satisfies readonly ToySpot[]

/** Toys that go where the explorer goes. */
export const ROAMING_TOYS = ["butterfly"] as const

export type SpotToyId = (typeof TOYS)[number]["id"]
export type RoamingToyId = (typeof ROAMING_TOYS)[number]

export const softServe = {
  lever: "Lever. Hold Space to pour. The arrow keys move the cone, and raise or lower the nozzle.",
  hint: "Hold to pour. Slide to move the cone, push up to pour from higher.",
  keys: "Hold the lever or Space to pour. Drag or use the arrow keys to aim.",
  full: "That's a full cone.",
  done: "Done",
}
