/**
 * Which way everything lies, as pure numbers: a paper arrow for each place
 * worth going to, at the side of the screen it lies on. An arrow is strongest
 * for the nearest place, fades away as its place comes into view, and comes
 * back when you turn your back on it. No three.js, no React.
 */
import { angleDelta, type Vec2 } from "@/lib/walk"

export type Mark = {
  id: string
  name: string
  color: string
  at: Vec2
  /** Height of its name above the ground, when it is in view. */
  up: number
  /** Closer than this and you're there. */
  near: number
  /** Something else already writes its name over it, so the guide only points. */
  named?: boolean
}

/** The places of one island, or the islands of the sea. */
export type GuideList = {
  marks: readonly Mark[]
  /** Units per second of whoever is on the way, for the seconds left. None on foot, where it is never far. */
  pace?: number
  /** How much ground the glass compass shows, from its middle to its rim. */
  range: number
}

/** At most this many arrows at once: the nearest. Where you're headed always has one. */
export const MOST = 5
/** Names beside the arrows, so the edges stay light. */
export const NAMED = 2

/** Which way something lies on the ground: 0 is +z, as the explorer's own heading. */
export const bearing = (from: Vec2, to: Vec2) => Math.atan2(to[0] - from[0], to[1] - from[1])

/** From 1 for the nearest down to a faint 0.3, by how many times further away it is. */
export const strength = (away: number, nearest: number) => 0.3 + 0.7 * Math.sqrt(Math.min(1, Math.max(nearest, 0.01) / Math.max(away, 0.01)))

/** The marks to point to, nearest first. */
export function pick(marks: readonly Mark[], from: Vec2, goal: string | null, most = MOST) {
  const all = marks.map((mark) => ({ mark, away: Math.hypot(mark.at[0] - from[0], mark.at[1] - from[1]) })).sort((a, b) => a.away - b.away)
  const kept = all.slice(0, most)
  const headed = all.find((x) => x.mark.id === goal)
  if (headed && !kept.includes(headed)) kept[kept.length - 1] = headed
  return kept
}

/** How far past dead astern a place has to swing before its arrow changes sides. */
const OVER = 0.2

/**
 * Where an arrow sits at the edge of the screen. `turn` is how far to the right you'd turn to face its place
 * (left is below 0), and `half` the angle from the middle of the picture to its side. What is just out of
 * the picture sits at the top of the side, what lies behind you at the foot.
 */
export function edgeOf(turn: number, half: number, was: -1 | 1 | 0) {
  const away = Math.abs(turn)
  const side = was && away > Math.PI - OVER ? was : turn < 0 ? -1 : 1
  return { side: side as -1 | 1, down: Math.min(1, Math.max(0, (away - half) / (Math.PI - half))) }
}

/** Move spots on a line apart until no two are closer than `apart`, all of them between `from` and `to`. They keep their order. */
export function spread(at: readonly number[], apart: number, from: number, to: number): number[] {
  const line = at.map((y, i) => ({ i, y })).sort((a, b) => a.y - b.y)
  // Too many for the room there is: closer together, but never on top of each other.
  const gap = Math.min(apart, line.length > 1 ? (to - from) / (line.length - 1) : apart)
  line.forEach((p, k) => (p.y = Math.max(p.y, k ? line[k - 1].y + gap : from)))
  for (let k = line.length - 1; k >= 0; k--) line[k].y = Math.min(line[k].y, k === line.length - 1 ? to : line[k + 1].y - gap)
  const out: number[] = []
  for (const { i, y } of line) out[i] = y
  return out
}

/** Where a place falls on the screen, from -1 to 1 each way, and whether that is in front of the camera. */
export type OnScreen = { x: number; y: number; ahead: boolean }

/** Is it in the picture? `half` is half its own width there. It takes a little more to come in than to stay, so nothing flickers at the edge. */
export function inView({ x, y, ahead }: OnScreen, half: number, was: boolean) {
  const edge = was ? 0.98 : 0.88
  return ahead && Math.abs(x) - half < edge && y < 1.05 && y > -0.8
}

/** Where a place sits in the glass, with the view's own direction up. Beyond the rim it is a needle there. */
export function inGlass(from: Vec2, to: Vec2, yaw: number, range: number): { x: number; y: number; out: boolean; turn: number } {
  // The camera sits at `yaw` round you and looks the other way.
  const turn = angleDelta(yaw + Math.PI, bearing(from, to))
  const r = Math.hypot(to[0] - from[0], to[1] - from[1]) / range
  const k = Math.min(1, r)
  // Left on the ground is a positive turn, and left in the glass.
  return { x: -Math.sin(turn) * k, y: -Math.cos(turn) * k, out: r > 0.93, turn: -turn }
}
