/**
 * Which line comes next (spec 41, stage 5), and where its bubble goes. Pure: no React, no three.js.
 *
 * What a visitor just did comes first, then hello, then anything older they did, then the hour, then
 * small talk. Every third time, something is wrong with them. Nobody says a line twice until they have
 * run out. It is all forgotten when the page closes.
 */
import { FOLK, NOTICED, type FolkId, type Line, type Noticed } from "@/content/folk"
import type { Phase } from "./sky-time"

/** For this long after something happens, it is the first thing anyone mentions, even before hello. */
export const FRESH_MS = 40_000

/** Something the visitor did: how often, when last, and whether this one has had its answer since. */
type Deed = { times: number; at: number; answered: boolean }

/** What one of them knows and has said this visit. `calm` is how many ordinary things in a row. */
export type Memory = { deeds: Partial<Record<Noticed, Deed>>; said: Set<Line>; last: Line | null; met: boolean; calm: number }

export const newMemory = (): Memory => ({ deeds: {}, said: new Set(), last: null, met: false, calm: 0 })

export function remember(memory: Memory, what: Noticed, at: number) {
  memory.deeds[what] = { times: (memory.deeds[what]?.times ?? 0) + 1, at, answered: false }
}

/** Ordinary things said before the next crack shows. */
export const CALM = 2

/** What is so right now. */
export type Now = { at: number; phase: Phase; stairs: number }

/** Stairs in the tower: Otto climbs one a day and then is there. */
export const STAIRS = 170

const isDeed = (when: Line["when"]): when is Noticed => (NOTICED as readonly string[]).includes(when)

/** How soon a line's turn comes, lowest first, or null when it doesn't fit now. */
function turnOf(line: Line, { deeds, met, calm }: Memory, { at, phase, stairs }: Now): number | null {
  const { when, times = 1 } = line
  if (isDeed(when)) {
    const deed = deeds[when]
    if (!deed || deed.times < times) return null
    if (deed.answered) return 6
    return at - deed.at <= FRESH_MS ? 0 : 3
  }
  if (when === "hello") return met ? null : 1
  // Late in the queue on a calm day, and near the front once they have kept it together long enough.
  if (when === "crack") return !met ? null : calm >= CALM ? 2 : 7
  if (when === phase) return 4
  if (when !== "any") return null
  // Before the first stair there is nothing to count.
  return stairs < 1 && line.says.some((part) => part.includes("{stairs}")) ? null : 5
}

/** Every line that fits now, whether or not it has been said. */
export function fitting(who: FolkId, memory: Memory, now: Now): Line[] {
  const { lines } = FOLK[who]
  if (who === "otto" && now.stairs >= STAIRS) return lines.filter((l) => l.when === "at-the-top")
  const fits = lines.filter((l) => turnOf(l, memory, now) !== null)
  // Whoever counts what is left has to have a few left, after this one.
  const few = fits.filter((l) => !memory.said.has(l)).length < 4
  return few ? fits.filter((l) => !l.says[0].includes("{left}")) : fits
}

/** Has something just happened that this one is bursting to mention? Shown as dots over their head. */
export function hasNews(who: FolkId, memory: Memory, now: Now) {
  return fitting(who, memory, now).some((l) => !memory.said.has(l) && turnOf(l, memory, now) === 0)
}

/** The next thing they say. Marks it said, and what it answers as answered. */
export function nextLine(who: FolkId, memory: Memory, now: Now, random: () => number): Line {
  const fits = fitting(who, memory, now)
  let left = fits.filter((l) => !memory.said.has(l))
  if (!left.length) {
    // Out of lines: start again, but never with the one just said unless it is the only one.
    fits.forEach((l) => memory.said.delete(l))
    left = fits.filter((l) => l !== memory.last)
    if (!left.length) left = fits
  }
  /** Sooner turns first. Of two things just done, the later one. Of two lines on one thing, the one that took more doing. */
  const rank = (l: Line) => {
    const deed = isDeed(l.when) ? memory.deeds[l.when] : undefined
    return [turnOf(l, memory, now) ?? 0, -(deed && !deed.answered ? deed.at : 0), -(l.times ?? 1)]
  }
  const before = (a: number[], b: number[]) => a.map((x, i) => x - b[i]).find((d) => d !== 0) ?? 0
  const best = left.reduce((a, b) => (before(rank(b), rank(a)) < 0 ? b : a))
  const even = left.filter((l) => before(rank(l), rank(best)) === 0)
  const line = even[Math.floor(random() * even.length)]
  memory.said.add(line)
  memory.last = line
  memory.met = true
  memory.calm = line.when === "crack" ? 0 : memory.calm + 1
  if (isDeed(line.when)) memory.deeds[line.when]!.answered = true
  return line
}

/** The words as they are said today. `left` is how many lines are still unsaid. */
export const spoken = (line: Line, stairs: number, left = 0) => line.says.map((part) => part.replace("{stairs}", String(stairs)).replace("{left}", String(left)))

/** How many lines this one could still say now without repeating any. */
export const unsaid = (who: FolkId, memory: Memory, now: Now) => fitting(who, memory, now).filter((l) => !memory.said.has(l)).length

/** Milliseconds before the second part follows on its own: time to read the first, and a beat. A press brings it sooner. */
export const pauseAfter = (part: string) => 700 + part.length * 36

/* ------------------------------------------------------------ the bubble */

export type Box = { left: number; top: number; right: number; bottom: number }

/** The part of the screen a bubble may use: clear of the header, the map, the buttons under it, the thumbs and the list of places. */
export function clearOf(width: number, height: number, touch: boolean): Box {
  // Sideways on a phone the map and the stick are at the sides, and there is no room to spare above.
  if (height < 500) return { left: 196, right: width - 196, top: 64, bottom: height - (touch ? 76 : 66) }
  if (width < 640) return { left: 12, right: width - 12, top: 190, bottom: height - (touch ? 226 : 84) }
  // The dial stands on the left and the map on the right.
  return { left: 200, right: width - 160, top: 88, bottom: height - (touch ? 226 : 150) }
}

/**
 * Where a bubble of this size goes for a head at (x, y): above it, or as near as fits on the clear part.
 * `tail` is how far along its lower edge the point comes out, or null when it isn't above the head any more.
 */
export function bubbleSpot(x: number, y: number, width: number, height: number, clear: Box) {
  const inside = (at: number, from: number, to: number) => Math.max(from, Math.min(to, at))
  const left = inside(x - width / 2, clear.left, Math.max(clear.left, clear.right - width))
  const top = inside(y - height - TAIL, clear.top, Math.max(clear.top, clear.bottom - height))
  const along = x - left
  const above = top + height <= y + 2 && along > 24 && along < width - 24
  return { left, top, tail: above ? along : null }
}
/** The room round a name that also takes a press, in pixels. */
const PRESS = 10

/** Where a name of this size goes for a head at (x, y): right above it, or with `clear`, as near as fits on the clear part. */
export function plateSpot({ x, y, behind }: { x: number; y: number; behind: boolean }, width: number, height: number, clear: Box | null) {
  const left = x - width / 2
  const top = y - height + PRESS
  if (!clear) return { left, top }
  // Behind the lens everything is the other way round, and below.
  const [from, to] = behind ? [clear.left + clear.right - x - width / 2, Infinity] : [left, top]
  return {
    left: Math.max(clear.left, Math.min(clear.right - width, from)),
    top: Math.max(clear.top, Math.min(clear.bottom - height, to)),
  }
}

/** Height of the point under a bubble, in pixels. */
export const TAIL = 12
