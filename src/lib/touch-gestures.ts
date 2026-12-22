/**
 * Which finger does what (spec 17, two hands). A finger's job is settled where
 * it lands: on the stick it steers until it lifts; on the world it is a tap
 * until it moves, then it turns the camera; two on the world pinch. Steering
 * never mixes with the others, so one thumb can move while the other looks.
 * Pure: no DOM, screen pixels in, gestures out.
 */
import { isDrag, STICK_SLOP } from "./joystick"

export type Gesture =
  | { kind: "steer"; x: number; y: number }
  /** Pixels moved since the last look. */
  | { kind: "look"; dx: number; dy: number }
  /** Multiply the zoom by this: below 1 as the fingers spread. */
  | { kind: "pinch"; scale: number }

export type Lifted = { was: "tap" | "drag" | "steer" }

type Finger = {
  id: number
  x: number
  y: number
  /** Where the slop is measured from. */
  fromX: number
  fromY: number
  turning: boolean
  /** Has turned or pinched, so it can't end as a tap. */
  dragged: boolean
}

const spread = (a: Finger, b: Finger) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))

export function createTouchGestures() {
  let stick: number | null = null
  let fingers: Finger[] = []

  return {
    down(id: number, x: number, y: number, on: "stick" | "world"): Gesture | null {
      if (on === "stick") {
        if (stick !== null) return null
        stick = id
        return { kind: "steer", x, y }
      }
      fingers.push({ id, x, y, fromX: x, fromY: y, turning: false, dragged: false })
      if (fingers.length > 1) for (const f of fingers) f.dragged = true
      return null
    },

    move(id: number, x: number, y: number): Gesture | null {
      if (id === stick) return { kind: "steer", x, y }
      const f = fingers.find((o) => o.id === id)
      if (!f) return null
      const [a, b] = fingers
      if (b) {
        const before = spread(a, b)
        f.x = x
        f.y = y
        return f === a || f === b ? { kind: "pinch", scale: before / spread(a, b) } : null
      }
      const dx = x - f.x
      const dy = y - f.y
      f.x = x
      f.y = y
      if (f.turning) return { kind: "look", dx, dy }
      const tx = x - f.fromX
      const ty = y - f.fromY
      if (!isDrag(tx, ty)) return null
      f.turning = f.dragged = true
      // Swallow the slop and keep the rest: a quick flick can arrive as a single big move.
      const past = 1 - STICK_SLOP / Math.hypot(tx, ty)
      return { kind: "look", dx: tx * past, dy: ty * past }
    },

    up(id: number): Lifted | null {
      if (id === stick) {
        stick = null
        return { was: "steer" }
      }
      const f = fingers.find((o) => o.id === id)
      if (!f) return null
      fingers = fingers.filter((o) => o !== f)
      // Whoever is left after a pinch starts over, so lifting two fingers never nudges the view.
      for (const o of fingers) {
        o.fromX = o.x
        o.fromY = o.y
        o.turning = false
      }
      return { was: f.dragged ? "drag" : "tap" }
    },

    /** Let go of the stick only, e.g. when it is hidden or moves to the other side. */
    releaseStick() {
      stick = null
    },

    reset() {
      stick = null
      fingers = []
    },
  }
}
