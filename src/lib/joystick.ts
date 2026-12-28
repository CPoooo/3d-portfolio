/**
 * Touch joystick (spec 17): pure maths for a flat 2D thumbstick.
 * The knob slides inside its base (never tilts); the angle steers, the distance sets speed.
 */
import { RUN, type Vec2 } from "./walk"

/** Base radius in CSS px: how far the knob's centre can travel. */
export const STICK_RANGE = 52
/** Fraction of the range that does nothing, so a resting thumb doesn't creep. */
export const STICK_DEAD = 0.14
/** Finger travel (px) before a touch on the open world is a drag, which turns the camera, rather than a tap. */
export const STICK_SLOP = 10
/** Speed as a multiple of WALK_SPEED: a nudge walks slowly, the edge runs. */
export const STICK_MIN_SPEED = 0.28
export const STICK_MAX_SPEED = RUN

export type Stick = {
  /** Knob offset from the base centre in px, clamped to the range. */
  knob: Vec2
  /** Direction as seen on screen (x right, z toward the camera). Unit length, or [0, 0] in the dead zone. */
  dir: Vec2
  /** 0..1 after the dead zone. */
  amount: number
  /** Multiple of WALK_SPEED, 0 in the dead zone. */
  speed: number
}

/**
 * Finger offset from the stick's centre (screen px, y down) to a stick reading.
 * Screen right is +x and screen down is +z; viewToGround (walk.ts) turns that
 * into a direction on the ground for wherever the camera is looking.
 */
export function readStick(dx: number, dy: number, range = STICK_RANGE): Stick {
  const d = Math.hypot(dx, dy)
  const k = d > range ? range / d : 1
  const knob: Vec2 = [dx * k, dy * k]
  const raw = Math.min(1, d / range)
  if (raw <= STICK_DEAD || d === 0) return { knob, dir: [0, 0], amount: 0, speed: 0 }
  const amount = (raw - STICK_DEAD) / (1 - STICK_DEAD)
  return { knob, dir: [dx / d, dy / d], amount, speed: STICK_MIN_SPEED + (STICK_MAX_SPEED - STICK_MIN_SPEED) * amount }
}

/** Has a touch on the open world moved far enough to be a drag, not a tap? */
export function isDrag(dx: number, dy: number, slop = STICK_SLOP) {
  return Math.hypot(dx, dy) > slop
}
