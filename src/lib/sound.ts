/**
 * The island's sound rules (spec 09): which sound answers which event, how
 * loud, how often, and what is underfoot. Pure, with no WebAudio, so all of it
 * is unit tested and costs a silent visitor almost nothing.
 *
 * The world calls `say("card-open")` and knows nothing more. The engine
 * (components/world/sound-engine.ts) listens, and exists only once sound is on.
 *
 * To add a sound: one line in SOUNDS here, one score in sound-scores.ts. The
 * types refuse one without the other.
 */
import { browserStorage, readChoice, storeChoice, type StorageLike } from "./storage"
import type { Biome, Landmark } from "./world"

/* ------------------------------------------------------------ the list */

export type Ground = "grass" | "sand" | "rock" | "water"

export type SoundRule = {
  /** Loudest sample, in dB below full scale. Matched by ear-weighted loudness, not by peak alone. */
  db: number
  /** The same sound again sooner than this is dropped. */
  gapMs: number
  /** "world" is turned down behind an open card or game. "ui" belongs to the card, so it isn't. */
  bus: "world" | "ui"
}

const beat = (db: number): SoundRule => ({ db, gapMs: 400, bus: "world" })

export const SOUNDS = {
  "step:grass": { db: -21, gapMs: 120, bus: "world" },
  "step:sand": { db: -24, gapMs: 120, bus: "world" },
  "step:rock": { db: -20, gapMs: 120, bus: "world" },
  /** Wading, and each stroke of a swim. */
  "step:water": { db: -24, gapMs: 120, bus: "world" },
  /** Into the sea from a jump. */
  splash: { db: -18, gapMs: 400, bus: "world" },
  /** The beach ball, off a foot or under one. */
  ball: { db: -19, gapMs: 180, bus: "world" },
  /** A spring pad throws the explorer up. */
  spring: { db: -17, gapMs: 300, bus: "world" },
  /** The glider opens. */
  glide: { db: -20, gapMs: 300, bus: "world" },
  /** A spark is found. */
  spark: { db: -19, gapMs: 80, bus: "world" },
  /** The islanders, a few blips with each thing they say. */
  "voice:pim": { db: -25, gapMs: 60, bus: "world" },
  "voice:mags": { db: -25, gapMs: 60, bus: "world" },
  "voice:otto": { db: -24, gapMs: 60, bus: "world" },
  /** The explorer lands after the drop from the sky. */
  land: { db: -17, gapMs: 400, bus: "world" },
  bird: { db: -39, gapMs: 2000, bus: "world" },

  /** A sheet of paper moving. The music adds notes in its own key (CHIMES in music-scores.ts). */
  "card-open": { db: -27, gapMs: 120, bus: "ui" },
  "card-close": { db: -28, gapMs: 120, bus: "ui" },
  "arcade-out": { db: -28, gapMs: 400, bus: "ui" },
  "to-website": { db: -27, gapMs: 400, bus: "ui" },
  "to-world": { db: -27, gapMs: 400, bus: "ui" },

  "beat:pole": beat(-20),
  "beat:printer": beat(-20),
  "beat:mailbox": beat(-19),
  "beat:house": beat(-18),
  "beat:tree": beat(-20),
  "beat:cactus": beat(-21),
  "beat:windmill": beat(-21),
  "beat:lighthouse": beat(-20),
  /** The arcade's door slides and its sign lights up (spec 21). */
  "beat:arcade": beat(-27),
  /** The paper leaps out of the lid (spec 44). */
  "beat:piano": beat(-24),
  /** The lever is pulled (spec 26). */
  "beat:lever": beat(-18),
  /** One notch of the rewind slider. A fast drag passes many, so its gap is short. */
  "lever-stop": { db: -21, gapMs: 70, bus: "ui" },
  /** The robot looks up (spec 30). */
  "beat:gardener": beat(-24),
  "gardener-water": { db: -27, gapMs: 1500, bus: "world" },

  /** A request flies to the gate, then goes through or bounces off (spec 27). */
  "gate-send": { db: -24, gapMs: 150, bus: "ui" },
  "gate-pass": { db: -21, gapMs: 150, bus: "ui" },
  "gate-bounce": { db: -20, gapMs: 150, bus: "ui" },
} as const satisfies Record<string, SoundRule>

export type SoundId = keyof typeof SOUNDS

/** What the world may say. A step doesn't name its ground here: see `Said`. */
export type SoundEvent = Exclude<SoundId, `step:${Ground}`> | "step"

export type Said = { event: Exclude<SoundEvent, "step"> } | { event: "step"; ground: Ground }

export function soundFor(said: Said): SoundId {
  return said.event === "step" ? `step:${said.ground}` : said.event
}

/** The sound of a place's moment. Every landmark needs one: a unit test holds this list to BEAT_MS. */
export const beatEvent = (landmark: Landmark) => `beat:${landmark}` as const

/* ------------------------------------------------------------ loudness */

/** Nothing the engine plays, alone or together, may pass this. */
export const CEILING_DB = -12
export const WAVES_DB = -33
export const LEVER_DB = -27
/** What is left of the world behind an open card or game. */
export const DUCKED = 0.25

export const gainOf = (db: number) => 10 ** (db / 20)

/**
 * The last thing every sound passes: untouched up to 70% of the ceiling, then
 * bent so that it gets close to the ceiling and never reaches it.
 */
export function softCeiling(x: number, ceiling = gainOf(CEILING_DB)) {
  const knee = ceiling * 0.7
  const a = Math.abs(x)
  if (a <= knee) return x
  return Math.sign(x) * (knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)) * 0.98)
}

/* ------------------------------------------------------------ timing */

/** No two sounds start closer together than this, so a fast runner doesn't rattle. */
export const MIN_APART_MS = 60
/** A sound that would have to wait longer than this has missed its moment. */
const MAX_WAIT_MS = 180

/**
 * Decides when a sound may start. A repeat inside its own gap is dropped. A
 * different sound waits for a free slot, so a card's pop isn't lost to a footstep.
 */
export function createPacer() {
  const last = new Map<SoundId, number>()
  let lastStart = -Infinity
  /** The start time in ms, or null to stay silent. Call with a clock that never goes back. */
  return (id: SoundId, now: number): number | null => {
    const at = Math.max(now, lastStart + MIN_APART_MS)
    if (at - now > MAX_WAIT_MS) return null
    if (at - (last.get(id) ?? -Infinity) < SOUNDS[id].gapMs) return null
    last.set(id, at)
    lastStart = at
    return at
  }
}

/** Seconds until the next bird: now and then, never on a beat. `random` is 0..1. */
export function birdWait(random: number) {
  return 6 + random * 14
}

/** One of `count` variants, never the same twice in a row. */
export function pickVariant(count: number, last: number, random: number) {
  if (count < 2) return 0
  const i = Math.floor(random * (count - 1))
  return i >= last && last >= 0 ? i + 1 : i
}

/* ------------------------------------------------------------ underfoot */

const GROUND: Record<Biome, Ground> = { meadow: "grass", mesa: "rock", coast: "sand" }

/** The ground at a point, from terrain.ts: `groundUnder(biomeWeights(x, z), beachAt(x, z))`. The beach rings the whole island. */
export function groundUnder(weights: Record<Biome, number>, beach = 0): Ground {
  if (beach > 0.5) return "sand"
  const biomes = Object.keys(GROUND) as Biome[]
  return GROUND[biomes.reduce((best, b) => (weights[b] > weights[best] ? b : best))]
}

/* ------------------------------------------------------------ the rewind lever */

const LEVER_LOW_HZ = 196
const LEVER_HIGH_HZ = 587

/** The slider's tone: 0 is the bare plaza (low), 1 is today (high). Equal moves sound like equal steps. */
export function leverHz(position: number) {
  const p = position > 0 ? Math.min(1, position) : 0
  return LEVER_LOW_HZ * (LEVER_HIGH_HZ / LEVER_LOW_HZ) ** p
}

/* ------------------------------------------------------------ who is listening */

const ears = new Set<(said: Said) => void>()

/** The world says what happened. With sound off nobody listens, and this does nothing. */
export function say(...said: [event: "step", ground: Ground] | [event: Exclude<SoundEvent, "step">]) {
  if (!ears.size) return
  const s: Said = said[0] === "step" ? { event: "step", ground: said[1] } : { event: said[0] }
  ears.forEach((ear) => ear(s))
}

export function listen(ear: (said: Said) => void) {
  ears.add(ear)
  return () => void ears.delete(ear)
}

/* ------------------------------------------------------------ the choice */

export const SOUND_KEY = "cp-sound"

/** Off until the visitor turns it on. */
export function readSound(s: StorageLike | null = browserStorage()) {
  return readChoice(SOUND_KEY, ["on", "off"], s) === "on"
}

export function storeSound(on: boolean, s: StorageLike | null = browserStorage()) {
  storeChoice(SOUND_KEY, on ? "on" : "off", s)
}
