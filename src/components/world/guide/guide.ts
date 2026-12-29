/**
 * Which way everything lies, as pure numbers: a paper arrow for each place
 * worth going to, in a ring round the explorer. An arrow is strongest for the
 * nearest place, fades away as its place comes into view, and comes back when
 * you turn your back on it. No three.js, no React.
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
/** Names beside the arrows, so the ring stays light. */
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

/** Turn arrows aside until no two touch. They still point where they did: only their seats on the ring move. */
export function seats(angles: readonly number[], apart: number): number[] {
  if (angles.length * apart > Math.PI * 2) return [...angles]
  // Round the ring in order, each pushing only on its neighbours, so nobody ever changes places.
  const round = angles.map((a, i) => ({ i, a: angleDelta(0, a) })).sort((p, q) => p.a - q.a)
  for (let pass = 0; pass < 40; pass++) {
    let moved = false
    round.forEach((p, k) => {
      const last = k === round.length - 1
      const q = round[last ? 0 : k + 1]
      const short = apart - (q.a + (last ? Math.PI * 2 : 0) - p.a)
      if (round.length < 2 || short <= 1e-4) return
      p.a -= short / 2
      q.a += short / 2
      moved = true
    })
    if (!moved) break
  }
  const out: number[] = []
  for (const { i, a } of round) out[i] = a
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
