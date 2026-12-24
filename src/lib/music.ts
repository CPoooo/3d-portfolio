/**
 * The island's music rules (spec 33): which places there are, what is heard in
 * each, and in what order the tune comes and goes. Pure, with no WebAudio.
 */

import type { Biome } from "./world"

/* ------------------------------------------------------------ notes */

export const VOICES = ["kalimba", "guitar", "whistle", "bell", "pad", "bass", "toy", "shaker", "tap", "piano", "keys", "pluck", "pan", "drum"] as const
export type Voice = (typeof VOICES)[number]

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "F#4" as a MIDI number: 60 is middle C. */
export function midi(name: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!m) throw new Error(`Not a note: "${name}"`)
  return STEPS[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12 * (Number(m[3]) + 1)
}
export const hzOf = (note: number) => 440 * 2 ** ((note - 69) / 12)

/* ------------------------------------------------------------ places */

/** Where the listener is. "beach" is also the clearing in the middle. "website" is the thinnest: words come first there. */
export const PLACES = ["beach", "trees", "rocks", "arcade", "website"] as const
export type Place = (typeof PLACES)[number]

/** Every piece is written in these layers. They always run in step, so changing place only fades them. */
export const LAYERS = ["pad", "pick", "low", "tune-beach", "tune-trees", "tune-rocks", "tune-arcade", "tune-night", "sparkle", "pulse", "toy"] as const
export type Layer = (typeof LAYERS)[number]

export type Mix = {
  layers: Partial<Record<Layer, number>>
  /** Everything above this many Hz is softened. */
  bright: number
}

/** Each place at noon and at midnight. Every hour between is a blend of the two (`mixAt`). */
export const MIXES: Record<Place, { day: Mix; night: Mix }> = {
  // The whole band. At night half of it has gone to bed.
  beach: {
    day: { layers: { pad: 0.6, pick: 1, low: 0.9, "tune-beach": 1, sparkle: 0.5, pulse: 0.7 }, bright: 9500 },
    night: { layers: { pad: 1, pick: 0.4, low: 0.55, "tune-night": 0.8, sparkle: 1, pulse: 0.22 }, bright: 3400 },
  },
  // Fewer players, and more air between them.
  trees: {
    day: { layers: { pad: 0.7, pick: 0.6, low: 0.75, "tune-trees": 1, sparkle: 0.8, pulse: 0.4 }, bright: 7500 },
    night: { layers: { pad: 1, pick: 0.3, low: 0.4, "tune-night": 0.7, sparkle: 1 }, bright: 3000 },
  },
  // Dry and wide: a plucked string, a drum, and not much behind them.
  rocks: {
    day: { layers: { pad: 0.35, pick: 0.8, low: 1, "tune-rocks": 1, sparkle: 0.3, pulse: 0.85 }, bright: 8500 },
    night: { layers: { pad: 0.85, pick: 0.3, low: 0.6, "tune-rocks": 0.4, "tune-night": 0.55, sparkle: 0.8, pulse: 0.2 }, bright: 3200 },
  },
  // Everybody is in, and the doors are shut. It stays open late, more quietly.
  arcade: {
    day: { layers: { pad: 0.2, pick: 0.8, low: 1, "tune-arcade": 0.9, pulse: 1, toy: 0.8 }, bright: 10000 },
    night: { layers: { pad: 0.7, pick: 0.45, low: 0.8, "tune-night": 0.7, pulse: 0.55, toy: 0.45, sparkle: 0.5 }, bright: 4400 },
  },
  website: {
    day: { layers: { pad: 0.9, pick: 0.4 }, bright: 4200 },
    night: { layers: { pad: 1, pick: 0.25 }, bright: 2600 },
  },
}

/** How dark it is, 0 to 1, at a point on the day's wheel: 0 is noon, 0.25 sunset, 0.5 midnight, 0.75 sunrise, and 1 is noon again. */
export function darkness(turn: number) {
  const x = 0.5 - 0.5 * Math.cos(2 * Math.PI * turn)
  // Noon and midnight last a while. The change happens around the horizon.
  return x * x * (3 - 2 * x)
}

const between = (a: number, b: number, k: number) => a + (b - a) * k

/** What is heard somewhere at some time. Loudness is blended, not level, so nothing dips on the way. */
export function mixAt(place: Place, dark: number): Mix {
  const { day, night } = MIXES[place]
  const layers: Mix["layers"] = {}
  for (const id of LAYERS) {
    const level = Math.sqrt(between((day.layers[id] ?? 0) ** 2, (night.layers[id] ?? 0) ** 2, dark))
    if (level > 0.004) layers[id] = level
  }
  return { layers, bright: day.bright * (night.bright / day.bright) ** dark }
}

/**
 * How much of each layer goes round the open air before it is heard. Far things
 * are mostly air and near things have next to none: that is what makes the
 * middle feel empty. Low notes stay out of it, or it booms.
 */
export const HALL: Record<Layer, number> = {
  pad: 0.9, pick: 0.16, low: 0.04, "tune-beach": 0.42, "tune-trees": 0.6, "tune-rocks": 0.4, "tune-arcade": 0.14, "tune-night": 0.8, sparkle: 1.2, pulse: 0.1, toy: 0.08,
}

/** Each edge has two sides, one to cross going in and one coming out, so walking along it doesn't flicker. */
const EDGE = {
  /** Distance to the arcade, in world units. */
  arcade: { into: 7, outOf: 9 },
  /** Distance to the middle of the clearing, which has the beach's version wherever its biomes meet. */
  clearing: { into: 4.5, outOf: 6 },
  /** How much of the ground has to be one biome. */
  biome: { into: 0.7, outOf: 0.45 },
} as const

/** What to play at a spot on the island, given what is playing now. */
export function placeAt(spot: { biomes: Record<Biome, number>; beach: number; toArcade: number; toMiddle: number }, now: Place): Place {
  if (spot.toArcade < (now === "arcade" ? EDGE.arcade.outOf : EDGE.arcade.into)) return "arcade"
  if (spot.toMiddle < (now === "beach" ? EDGE.clearing.outOf : EDGE.clearing.into)) return "beach"
  const enough = (biome: Biome, place: Place) => spot.biomes[biome] * (1 - spot.beach) > (now === place ? EDGE.biome.outOf : EDGE.biome.into)
  if (enough("meadow", "trees")) return "trees"
  if (enough("mesa", "rocks")) return "rocks"
  return "beach"
}

/* ------------------------------------------------------------ the form */

/** Whether the tune plays in the first and second half of each time through. Then it starts again. */
export const FORM = [
  [true, true],
  [false, true],
  [true, false],
  [false, false],
] as const

/** How likely a stray high note is on any one beat. */
export const SPARKLE_CHANCE = 0.05

/* ------------------------------------------------------------ level */

/**
 * Finished, the music measures about -33 LUFS by day and -34 by night, 5 less on
 * the website, and never peaks above -17 dB. That sits just behind the footsteps.
 * This is where it starts from, before each place's trim in music-scores.ts.
 */
export const MUSIC_DB = -22
