/**
 * What there is to point to. Each island hands in its own list and the arrows
 * and the compass do the rest, so a new island needs one call to `setGuide`.
 */
import type { Vec2 } from "@/lib/walk"
import type { GuideList, Mark } from "./guide"

type Ground = GuideList & {
  /** The land this list is for: its middle, and how far from it you still count as on it. */
  land: { at: Vec2; reach: number }
}

const grounds = new Map<string, Ground>()
let sea: GuideList = { marks: [], range: 170 }

export const guide = {
  /** The visitor's own switch for the arrows, the names and the compass. */
  on: true,
  /** Arrows and compass are drawn from this list right now. */
  list: null as GuideList | null,
  /** The place you're headed for, if any: its arrow is always there and always strong. */
  goal: null as string | null,
  /** Hidden while something else has the screen. */
  quiet: false,
}

const listeners = new Set<() => void>()
let version = 0
function tell() {
  version++
  listeners.forEach((l) => l())
}
export const guideStore = {
  get: () => version,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

const KEY = "cp-guide"

/** Arrows, names and compass on or off, and remembered on this device. */
export function toggleGuide() {
  guide.on = !guide.on
  try {
    localStorage.setItem(KEY, guide.on ? "on" : "off")
  } catch {}
  tell()
}

/** What this visitor chose last time. */
export function recallGuide() {
  try {
    guide.on = localStorage.getItem(KEY) !== "off"
    tell()
  } catch {}
}

/** The places on an island. Call it again when they change. Returns how to take them away. */
export function setGuide(island: string, ground: Ground) {
  grounds.set(island, ground)
  tell()
  return () => {
    grounds.delete(island)
    tell()
  }
}

/** The islands themselves, for whoever is at sea. */
export function setSeaGuide(list: GuideList) {
  sea = list
  tell()
}

/** The list for where you are. */
export function listFor(pos: Vec2, atSea: boolean): GuideList | null {
  if (atSea) return sea
  let best: Ground | null = null
  let least = Infinity
  for (const g of grounds.values()) {
    const d = Math.hypot(pos[0] - g.land.at[0], pos[1] - g.land.at[1]) - g.land.reach
    if (d < least) [best, least] = [g, d]
  }
  return best
}

/** Follow the explorer. React hears about it only when another list takes over. */
export function follow(pos: Vec2, atSea: boolean, goal: string | null, quiet: boolean) {
  const list = listFor(pos, atSea)
  const changed = list !== guide.list || quiet !== guide.quiet
  Object.assign(guide, { list, goal, quiet })
  if (changed) tell()
}

/** Out on the water, where the glass takes over from an island's own corner map. For `useSyncExternalStore`. */
export const outAtSea = () => !!guide.list?.pace

/** Every mark there is, for the names that float over them. */
export const allMarks = (): Mark[] => [...(guide.list?.marks ?? [])]
