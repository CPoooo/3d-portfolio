/** Gliding (spec 42), as pure numbers: a second press of jump in the air opens the glider. */
import { angleDelta, type Vec2 } from "./walk"

/** Along the ground, in units a second. Quicker than a run. */
export const GLIDE_SPEED = 10.5
/** Falling speed under an open glider. */
export const GLIDE_SINK = 2.1
/** It needs this much air under the feet to open, so two quick presses on the ground are never a glide. */
export const GLIDE_FROM = 2
/** Radians a second it turns toward where it is steered. */
const TURN = 2.4
/** How quickly a fall eases into a glide. */
const CATCHES = 4.5

/** One frame of height: a fall slows to the glider's own, and a rise runs out by itself. */
export function glideFrame({ y, vy }: { y: number; vy: number }, dt: number) {
  const next = vy + (-GLIDE_SINK - vy) * (1 - Math.exp(-CATCHES * dt))
  return { y: Math.max(0, y + ((vy + next) / 2) * dt), vy: next }
}

/** Turn the way it flies toward where it is steered. Let go, and it flies straight on. */
export function glideTurn(way: Vec2, steer: Vec2 | null, dt: number): Vec2 {
  if (!steer) return way
  const heading = Math.atan2(way[0], way[1])
  const off = angleDelta(heading, Math.atan2(steer[0], steer[1]))
  const to = heading + Math.sign(off) * Math.min(Math.abs(off), TURN * dt)
  return [Math.sin(to), Math.cos(to)]
}
