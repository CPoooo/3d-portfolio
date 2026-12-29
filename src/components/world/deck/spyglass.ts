/** Looking through the spyglass, as pure numbers. Angles are the world's: 0 looks along +z, and up is up. */
import { angleDelta, type Vec2 } from "@/lib/walk"

export const GLASS = {
  /** Half the angle seen across the lens. */
  half: (8 * Math.PI) / 180,
  down: (-5 * Math.PI) / 180,
  up: (34 * Math.PI) / 180,
  /** Pinched in and out. */
  near: 0.55,
  far: 1.9,
  /** Radians a second from the stick or the keys. */
  pan: 0.42,
  /** Share of a swipe's usual turn, because everything looks so much bigger. */
  swipe: 0.2,
} as const

/** Share of the shorter side of the screen the lens fills. On a wide one it leaves room for the button below. */
export const glassShare = (width: number, height: number) => (width > height ? 0.7 : 0.88)

/** The vertical field of view that puts the lens's angle inside the round of the glass. In degrees. */
export function glassFov(width: number, height: number, power = 1) {
  const across = Math.tan(GLASS.half * power)
  return (2 * Math.atan((across * height) / (Math.min(width, height) * glassShare(width, height))) * 180) / Math.PI
}

export type Aim = { yaw: number; pitch: number }

export function turnGlass(aim: Aim, yaw: number, pitch: number): Aim {
  return { yaw: aim.yaw + yaw, pitch: Math.min(GLASS.up, Math.max(GLASS.down, aim.pitch + pitch)) }
}

export type Mark<Id extends string> = { id: Id; at: Vec2 }

/** Which way something lies, and how far. */
export const bearing = (from: Vec2, to: Vec2) => Math.atan2(to[0] - from[0], to[1] - from[1])

/** What the glass is on, and what comes next if you swing it left or right. */
export function sweep<Id extends string>(from: Vec2, yaw: number, marks: readonly Mark<Id>[]) {
  // Turning left raises the yaw.
  const seen = marks.map((m) => ({ ...m, off: angleDelta(yaw, bearing(from, m.at)) }))
  const near = seen.reduce((a, b) => (Math.abs(b.off) < Math.abs(a.off) ? b : a))
  const on = Math.abs(near.off) < GLASS.half * 0.75 ? near.id : null
  const rest = seen.filter((m) => m.id !== on)
  const turn = (off: number) => ((off % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  const left = rest.reduce((a, b) => (turn(b.off) < turn(a.off) ? b : a))
  const right = rest.reduce((a, b) => (turn(-b.off) < turn(-a.off) ? b : a))
  return { on, left: left.id, right: right.id }
}
