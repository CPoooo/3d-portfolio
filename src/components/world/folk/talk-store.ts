/**
 * Who is talking, and what they have said (spec 41, stage 5). Small and its own, so the rest of the
 * world doesn't hear about it. The page shows `talkStore`; the world tells it who is near and what happened.
 * No three.js imports.
 */
import { FOLK_IDS, type FolkId, type Noticed } from "@/content/folk"
import { hasNews, newMemory, nextLine, pauseAfter, remember, spoken, unsaid, type Memory, type Now } from "@/lib/talk"
import { ottoStairs } from "@/lib/folk"
import { phaseAt } from "@/lib/sky-time"
import { timeOfDay } from "@/lib/time-of-day"
import { now } from "../store"

type Snapshot = {
  /** Who is close enough to talk to. */
  near: FolkId | null
  /** Who is talking, and the parts said so far. */
  who: FolkId | null
  parts: readonly string[]
  /** There is a second part to come. */
  more: boolean
  /** Something is wrong with them: this is one of the lines about what they are. */
  crack: boolean
  /** Goes up with every line, so the same words twice still count as new. */
  count: number
}

const QUIET = { who: null, parts: [] as readonly string[], more: false, crack: false }
const listeners = new Set<() => void>()
let snapshot: Snapshot = { near: null, ...QUIET, count: 0 }
let waiting: { part: string; due: number } | null = null
const fresh = () => Object.fromEntries(FOLK_IDS.map((id) => [id, newMemory()])) as Record<FolkId, Memory>
let memories = fresh()
let heard: (who: FolkId) => void = () => {}

const nowIs = (): Now => ({ at: now(), phase: phaseAt(timeOfDay.get()), stairs: ottoStairs(new Date()) })

function set(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch }
  listeners.forEach((l) => l())
}

/** Something the visitor did. `who` is for what only one of them could notice, like a ball to the shell. */
export function noticed(what: Noticed, who?: FolkId) {
  for (const id of who ? [who] : FOLK_IDS) remember(memories[id], what, now())
}

export const talkStore = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
  get: () => snapshot,
}

export const nearest = () => snapshot.near

/** Say something, or go on if this one is already talking. */
export function talkTo(id: FolkId | null) {
  if (!id) return
  if (snapshot.who === id) return next()
  const at = nowIs()
  const line = nextLine(id, memories[id], at, Math.random)
  const [first, second] = spoken(line, at.stairs, unsaid(id, memories[id], at))
  waiting = second ? { part: second, due: now() + pauseAfter(first) } : null
  set({ who: id, parts: [first], more: !!second, crack: line.when === "crack", count: snapshot.count + 1 })
  // They go quiet for these. The words arrive without the voice.
  if (!snapshot.crack) heard(id)
}

/** The second part, now. With nothing left to say, that's goodbye. */
export function next() {
  if (!snapshot.who) return
  if (!waiting) return leave()
  const { part } = waiting
  waiting = null
  set({ parts: [...snapshot.parts, part], more: false })
  if (!snapshot.crack) heard(snapshot.who!)
}

export function leave() {
  waiting = null
  if (snapshot.who) set(QUIET)
}

/** Every frame, from the world: who is near, and the second part when it is due. */
export function talkTick(near: FolkId | null, talkerNear: boolean) {
  if (near !== snapshot.near) set({ near })
  if (snapshot.who && !talkerNear) leave()
  else if (waiting && now() >= waiting.due) next()
}

/** Is this one bursting to mention something? */
export const news = (id: FolkId) => snapshot.who !== id && hasNews(id, memories[id], nowIs())

/** Hear a voice with each part: `onVoice((who) => say(`voice:${who}`))`. */
export function onVoice(listen: (who: FolkId) => void) {
  heard = listen
}

/** As if they had never met. For tests, and for leaving the island. */
export function forget() {
  waiting = null
  memories = fresh()
  set({ near: null, ...QUIET })
}
