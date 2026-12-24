import { KINDS, LANES, type Kind } from "./rules"
import { pick, type Random } from "@/lib/random"

export type Arrival = { at: number; kind: Kind; lane: number; y: number }

/** The first five are set by hand: each brings one new idea. */
const OPENING: Partial<Record<Kind, number>>[] = [
  { fold: 20 },
  { fold: 18, crab: 8, dart: 6 },
  { fold: 18, crab: 8, dart: 9, puffer: 7 },
  { fold: 18, crab: 9, dart: 10, puffer: 6, turtle: 6 },
  { whale: 1, fold: 16, crab: 8, dart: 9, puffer: 5, turtle: 4 },
]
/** The newcomer that leads each wave in, so it's met on its own. */
const LEAD: Kind[] = ["fold", "crab", "puffer", "turtle", "whale"]

/** What each creature costs a later wave's budget. */
const COST: Record<Exclude<Kind, "whale">, number> = { fold: 2, dart: 2, crab: 4, puffer: 4, turtle: 6 }
const LATER = ["fold", "fold", "dart", "crab", "crab", "puffer", "turtle"] as const

export const isWhaleWave = (wave: number) => wave % 5 === 0

export function rollCall(wave: number, random: Random): Kind[] {
  if (wave <= OPENING.length) {
    const rest = { ...OPENING[wave - 1] }
    const lead = LEAD[wave - 1]
    rest[lead]! -= 1
    const pool = (Object.keys(rest) as Kind[]).flatMap((kind) => Array<Kind>(rest[kind]!).fill(kind))
    const list = [lead]
    while (pool.length) list.push(...pool.splice(Math.floor(random() * pool.length), 1))
    return list
  }
  const list: Kind[] = isWhaleWave(wave) ? ["whale"] : []
  let budget = (isWhaleWave(wave) ? 90 : 125) + (wave - 5) * 16
  while (budget > 0) {
    const kind = pick(random, LATER)
    list.push(kind)
    budget -= COST[kind]
  }
  return list
}

export function buildWave(wave: number, random: Random): Arrival[] {
  const gap = Math.max(0.34, 0.98 - wave * 0.075)
  let at = 0
  let last = -1
  return rollCall(wave, random).map((kind, i) => {
    let lane = 2
    if (kind !== "whale") {
      // Never the same lane twice running: moving is the game.
      do lane = Math.floor(random() * LANES)
      while (lane === last)
      last = lane
    }
    // The first few are already on their way in, so a round starts at once.
    const y = kind !== "whale" && i < 4 ? 26 - i * 6 : -KINDS[kind].reach
    const arrival = { at, kind, lane, y }
    if (i >= 3) at += gap * (0.6 + random() * 0.8)
    return arrival
  })
}

/** Extra strength in the endless part. */
export const toughness = (wave: number, kind: Kind) => {
  if (kind === "whale") return Math.round(KINDS.whale.hp * (1 + (wave / 5 - 1) * 0.7))
  return Math.round(KINDS[kind].hp * 1.19 ** Math.max(0, wave - 5))
}
