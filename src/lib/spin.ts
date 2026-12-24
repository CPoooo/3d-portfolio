/**
 * A hand on a wheel: how far a finger has turned it, and how it runs on when let
 * go. Pure, so both clocks turn the same way. Angles are in turns, clockwise from
 * the top, and time is in seconds.
 */
import { MAX_DAYS_PER_SECOND } from "./time-of-day"

/** Where a point is round a centre, 0 to 1 clockwise from the top. Screen coordinates: y goes down. */
export function angleAt(x: number, y: number, cx: number, cy: number) {
  return (Math.atan2(x - cx, cy - y) / (2 * Math.PI) + 1) % 1
}

/** From one angle to the next the short way round, -0.5 to 0.5. */
export function angleStep(from: number, to: number) {
  const step = to - from
  return step - Math.round(step)
}

/** How long before letting go still counts toward the flick. A finger that stops first lets go of a still wheel. */
const FLICK_SECONDS = 0.09
/** How quickly a flicked wheel slows, per second. */
const FRICTION = 2.2
/** Slower than this, in turns a second, it has stopped. */
const STOPPED = 0.01

type Sample = { step: number; at: number }

export type Grip = { angle: number; samples: Sample[] }

export const grab = (angle: number): Grip => ({ angle, samples: [] })

/** Follow the finger to a new angle, with a hold from 0 (slips) to 1 (firm). Returns how far the wheel turned. */
export function drag(grip: Grip, angle: number, at: number, hold = 1) {
  const step = angleStep(grip.angle, angle) * hold
  grip.angle = angle
  grip.samples = [...grip.samples.filter((s) => at - s.at < FLICK_SECONDS), { step, at }]
  return step
}

/** The wheel's own speed when the finger leaves it, in turns a second. Never faster than the sky may follow. */
export function letGo(grip: Grip, at: number) {
  const recent = grip.samples.filter((s) => at - s.at < FLICK_SECONDS)
  const speed = recent.reduce((sum, s) => sum + s.step, 0) / FLICK_SECONDS
  return Math.min(MAX_DAYS_PER_SECOND, Math.max(-MAX_DAYS_PER_SECOND, speed))
}

/** One frame of running on: how far it turns, and how fast it still goes. 0 when it has stopped. */
export function runOn(speed: number, dt: number) {
  const slower = speed * Math.exp(-FRICTION * dt)
  return { step: (speed - slower) / FRICTION, speed: Math.abs(slower) < STOPPED ? 0 : slower }
}
