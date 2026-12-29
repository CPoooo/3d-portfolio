import { clamp } from "./math"
import type { Input } from "./sim"

/**
 * One thumb: touch anywhere and slide sideways. A short slide steers, a long
 * one drifts, and lifting off lets the fold go. Pure, so it's tested without a
 * browser. Distances are in CSS pixels.
 */
export const FULL_STEER = 50
/** Above 1, so the first part of a slide steers finely and the rest catches up. */
const FINE = 1.3
/** Less than this is a thumb at rest. */
const STILL = 3
export const DRIFT_AT = 66
/** Sliding back to here ends a drift, the same as lifting off. */
export const DRIFT_END = 26
/** The start point follows a thumb that slides further, so turning back is always quick. */
export const REACH = 88

export type Thumb = { down: boolean; anchor: number; x: number; drifting: -1 | 0 | 1 }
export const thumb = (): Thumb => ({ down: false, anchor: 0, x: 0, drifting: 0 })

export function press(t: Thumb, x: number) {
  Object.assign(t, { down: true, anchor: x, x, drifting: 0 })
}

export function slide(t: Thumb, x: number) {
  if (!t.down) return
  t.x = x
  t.anchor = clamp(t.anchor, x - REACH, x + REACH)
  const d = x - t.anchor
  if (t.drifting && d * t.drifting < DRIFT_END) t.drifting = 0
  if (!t.drifting && Math.abs(d) >= DRIFT_AT) t.drifting = d > 0 ? 1 : -1
}

export function lift(t: Thumb) {
  t.down = false
  t.drifting = 0
}

export function thumbInput(t: Thumb): Input {
  if (!t.down) return { steer: 0, drift: false }
  const d = t.x - t.anchor
  if (t.drifting) {
    // In a drift the slide sets how tight it is: further is tighter.
    const tight = clamp(((d * t.drifting - DRIFT_END) / (REACH - 6 - DRIFT_END)) * 2 - 1, -1, 1)
    return { steer: tight * t.drifting, drift: true }
  }
  if (Math.abs(d) < STILL) return { steer: 0, drift: false }
  return { steer: Math.sign(d) * Math.min(Math.abs(d) / FULL_STEER, 1) ** FINE, drift: false }
}

const KEYS: Record<string, "left" | "right" | "drift"> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Space: "drift", ShiftLeft: "drift", ShiftRight: "drift", ArrowDown: "drift", KeyS: "drift",
}
export const keyFor = (code: string) => KEYS[code]

export function keyInput(held: ReadonlySet<string>): Input {
  const on = (what: string) => [...held].some((code) => KEYS[code] === what)
  return { steer: Number(on("right")) - Number(on("left")), drift: on("drift") }
}
