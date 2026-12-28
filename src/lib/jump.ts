/** The explorer's jump, as pure numbers: how high it is off the ground, and how fast it is rising. */

/** The pull back down. The drop from the sky at the start uses it too. */
export const GRAVITY = 30
/** Rising speed as the feet leave the ground: up about 1.4, a bit over half the explorer's height, and down again in 0.6 s. */
export const JUMP_SPEED = 9.2
/** A press this many seconds before landing still counts, so jumping again never feels missed. */
export const JUMP_BUFFER = 0.12

export type Jump = {
  y: number
  vy: number
  /** Seconds a press is still good for. 0 when there is none. */
  wanted: number
}

/** One frame. `left` and `landed` are true only in the frame it happens. */
export function jumpFrame({ y, vy, wanted }: Jump, dt: number): Jump & { left: boolean; landed: boolean } {
  let left = false
  if (y === 0 && wanted > 0) {
    left = true
    vy = JUMP_SPEED
    wanted = 0
  }
  wanted = Math.max(0, wanted - dt)
  if (y === 0 && !left) return { y, vy: 0, wanted, left, landed: false }
  // The middle of this frame's speed, so the height is the same at every frame rate.
  y += (vy - (GRAVITY * dt) / 2) * dt
  vy -= GRAVITY * dt
  return y > 0 ? { y, vy, wanted, left, landed: false } : { y: 0, vy: 0, wanted, left, landed: true }
}
