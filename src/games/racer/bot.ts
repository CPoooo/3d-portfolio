import { clamp, wrap } from "./math"
import { GOLD_FROM, GOLD_TO, type Input, type Race } from "./sim"
import { at } from "./tracks"

/**
 * A driver that uses the same controls as a visitor. It drives behind the
 * menu, rolls the kart home after the finish, and proves the medal times.
 */

export type BotStyle = {
  /** Drift in bends, or only steer. */
  drifts: boolean
  /** Total turn ahead, in radians, that is worth a drift. */
  eager: number
  /** How long it holds a drift. */
  hold: number
}

export const GOOD: BotStyle = { drifts: true, eager: 0.8, hold: (GOLD_FROM + GOLD_TO) / 2 }

/** Turn over the next `ahead` units of road. */
export function turnAhead(race: Race, ahead: number) {
  const { track, kart } = race
  const i = kart.i
  return wrap(at(track.angle, i + Math.round(ahead / track.step)) - at(track.angle, i + 2))
}

export function botInput(race: Race, style: BotStyle = GOOD): Input {
  const { track, kart: k } = race
  const look = 5 + k.speed * 0.28
  const i = k.i + Math.round(look / track.step)
  // Cut towards the inside of the bend that is coming.
  const inside = clamp(at(track.bend, i) * 34, -1, 1) * 1.9
  const a = at(track.angle, i)
  const [cx, cy] = at(track.line2d, i)
  const [tx, ty] = [cx - Math.sin(a) * inside, cy + Math.cos(a) * inside]
  const off = wrap(Math.atan2(ty - k.y, tx - k.x) - k.dir)
  if (k.drift) return { steer: clamp(off * k.drift * 3.2 - 0.35, -1, 1) * k.drift, drift: k.held < style.hold }
  const turn = turnAhead(race, 15)
  const start = style.drifts && Math.abs(turn) > style.eager && Math.sign(turn) === Math.sign(off) && Math.abs(off) > 0.16
  return { steer: start ? Math.sign(turn) : clamp(off * 3, -1, 1), drift: start }
}
