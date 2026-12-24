/**
 * The island's music rules (spec 33): which places there are, what is heard in
 * each, and in what order the tune comes and goes. Pure, with no WebAudio.
 */

/* ------------------------------------------------------------ notes */

export const VOICES = ["kalimba", "guitar", "piano", "whistle", "bell", "pad", "bass", "toy", "shaker", "tap"] as const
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

/** Where the listener is. "website" is the thinnest: words come first there. */
export const PLACES = ["beach", "trees", "arcade", "website"] as const
export type Place = (typeof PLACES)[number]

/** Every piece is written in these layers. They always run in step, so changing place only fades them. */
export const LAYERS = ["pad", "pick", "low", "tune-beach", "tune-trees", "tune-arcade", "tune-night", "sparkle", "pulse", "toy"] as const
export type Layer = (typeof LAYERS)[number]

export type Mix = {
  layers: Partial<Record<Layer, number>>
  /** Everything above this many Hz is softened. */
  bright: number
}

/** Each place at noon and at midnight. Every hour between is a blend of the two (`mixAt`). */
export const MIXES: Record<Place, { day: Mix; night: Mix }> = {
  // The whole band, with room around it. At night half of it has gone to bed.
  beach: {
    day: { layers: { pad: 0.7, pick: 1, low: 0.8, "tune-beach": 1, sparkle: 0.5 }, bright: 9000 },
    night: { layers: { pad: 1, pick: 0.42, low: 0.45, "tune-night": 0.8, sparkle: 1 }, bright: 3200 },
  },
  // Closer and drier: the pads step back, and wood carries the tune.
  trees: {
    day: { layers: { pad: 0.28, pick: 0.85, low: 0.4, "tune-trees": 1, sparkle: 0.7 }, bright: 7000 },
    night: { layers: { pad: 0.7, pick: 0.3, low: 0.3, "tune-trees": 0.35, "tune-night": 0.6, sparkle: 1 }, bright: 2800 },
  },
  // The same bars with a bounce in them. It stays open late, more quietly.
  arcade: {
    day: { layers: { pad: 0.3, pick: 0.6, low: 1, "tune-arcade": 0.9, pulse: 1, toy: 0.75 }, bright: 10000 },
    night: { layers: { pad: 0.7, pick: 0.4, low: 0.8, "tune-night": 0.7, pulse: 0.55, toy: 0.45, sparkle: 0.5 }, bright: 4200 },
  },
  website: {
    day: { layers: { pad: 0.8, pick: 0.4 }, bright: 3800 },
    night: { layers: { pad: 0.9, pick: 0.25 }, bright: 2400 },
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

/** How much of each layer goes round the room before it is heard. Low notes stay out of it, or it booms. */
export const HALL: Record<Layer, number> = {
  pad: 0.5, pick: 0.28, low: 0.04, "tune-beach": 0.42, "tune-trees": 0.4, "tune-arcade": 0.2, "tune-night": 0.6, sparkle: 0.9, pulse: 0.1, toy: 0.25,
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
export const SPARKLE_CHANCE = 0.13

/* ------------------------------------------------------------ level */

/** What the finished music measures: loudness over time, and its loudest sample. */
export const MUSIC_LUFS = -33
export const MUSIC_PEAK_DB = -17
/** The website is quieter still: nobody asked for a concert while they read. */
export const WEBSITE_LUFS = -38
/** Where every piece starts from, before its own trim. */
export const MUSIC_DB = -22
