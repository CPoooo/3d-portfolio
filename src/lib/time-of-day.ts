/**
 * The one time of day that the sky, the lights and the music share, as a place on
 * the wheel (sky-time.ts): 0 is noon, 0.25 sunset, 0.5 midnight, 0.75 sunrise.
 *
 * It follows the visitor's own clock until something turns it by hand. By hand it
 * counts whole turns too, so 1.25 is the second sunset, and twice round forwards
 * never looks like a small step back.
 */
import { localHour, turnAt } from "./sky-time"

let held: number | null = null
const listeners = new Set<() => void>()

function hold(turn: number | null) {
  if (turn === held) return
  held = turn
  listeners.forEach((tell) => tell())
}

export const timeOfDay = {
  get: () => held ?? turnAt(localHour(new Date())),
  /** Whether a hand has set it, or it still follows the clock. */
  byHand: () => held !== null,
  /** Turn it on from wherever it stands: 0.25 is a quarter of a day later, and less than 0 goes back. */
  turnBy: (step: number) => hold(timeOfDay.get() + step),
  /** Go back to the visitor's clock. */
  followClock: () => hold(null),
  /** Called when a hand moves it. The clock moves it without a word, so read it every frame or on a timer. */
  subscribe(tell: () => void) {
    listeners.add(tell)
    return () => void listeners.delete(tell)
  },
}

/** How quickly the island catches up with the wheel, per second. */
const CATCH_UP = 14
/**
 * The most days that can pass in a second. A light that goes from bright to dark
 * and back more than three times a second can set off a seizure (WCAG 2.3.1).
 */
export const MAX_DAYS_PER_SECOND = 1.5

/** The next frame's place on the wheel, on the way from `shown` to `target`. Smooths the steps of a key or a mouse wheel, and never strobes. */
export function catchUp(shown: number, target: number, dt: number) {
  const left = target - shown
  if (Math.abs(left) < 1e-5) return target
  const step = left * (1 - Math.exp(-CATCH_UP * dt))
  const most = MAX_DAYS_PER_SECOND * dt
  return shown + Math.min(most, Math.max(-most, step))
}

/** The same place on the wheel as `turn`, in whichever day is nearest to `near`. */
export function nearestTurn(turn: number, near: number) {
  return turn + Math.round(near - turn)
}
