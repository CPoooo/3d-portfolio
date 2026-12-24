/**
 * Low Tide, the island's music, written as notes (spec 33). The melody, the
 * chords and the patterns were all made up for it (D11).
 *
 * How to read it: `bars` names a chord for each bar. A chord is its low
 * note, the notes the picking hand uses (0, 1, 2 and 3 in a pattern), the pad
 * behind them, and the high notes a stray sparkle may land on. A pattern has
 * one mark per half beat. A tune is "note:beats", with "-" for a rest.
 */
import { FORM, midi, type Layer, type Place, type Voice } from "@/lib/music"
import type { SoundId } from "@/lib/sound"

/* ------------------------------------------------------------ the notation */

type Chord = { low: string; pick: string; pad: string; high: string }

export type Note = {
  layer: Layer
  voice: Voice
  note: number
  /** Beats from the start of this time through, and how long it is held. */
  at: number
  held: number
  /** 0 to 1, before the layer's own level. */
  amp: number
}

export type Piece = {
  name: string
  bpm: number
  /** Beats in a bar. */
  beats: number
  bars: readonly string[]
  chords: Record<string, Chord>
  hand: Voice
  /** Two ways of picking for even times through, and two for odd ones. */
  patterns: readonly (readonly [string, string])[]
  tune: string
  /** Who has the tune in each place, and who has it after dark. */
  tunes: Record<Exclude<Place, "website"> | "night", Voice>
  toy: readonly [string, string]
  /** Where the taps and shakes fall, one mark per half beat: t for a tap, s for a shake, . for nothing. */
  pulse: readonly [string, string]
  sparkle: Voice
  /** How loud each part is against the others. */
  parts: Record<"pad" | "pick" | "low" | "tune" | "sparkle" | "pulse" | "toy", number>
  /** Brings the whole piece to the level in lib/music.ts, in dB, at noon and at midnight. Measured. */
  trim: Record<Place, readonly [noon: number, midnight: number]>
  /** Eight notes that suit every chord, low to high. Transitions are made of these. */
  scale: string
}

const list = (notes: string) => notes.split(" ")

/* ------------------------------------------------------------ the piece */

export const LOW_TIDE: Piece = {
  name: "Low Tide",
  bpm: 76,
  beats: 4,
  hand: "kalimba",
  chords: {
    D: { low: "D3", pick: "D4 F#4 A4 E5", pad: "A3 D4 F#4", high: "A5 E6 D6" },
    G: { low: "G2", pick: "D4 F#4 B4 D5", pad: "B3 D4 F#4", high: "B5 D6 A5" },
    Bm: { low: "B2", pick: "D4 F#4 B4 D5", pad: "B3 D4 F#4", high: "B5 F#5 D6" },
    "F#m": { low: "F#2", pick: "C#4 E4 A4 C#5", pad: "A3 C#4 E4", high: "A5 E6 C#6" },
    Asus: { low: "A2", pick: "E4 A4 B4 E5", pad: "A3 D4 E4", high: "E6 A5 B5" },
    A: { low: "A2", pick: "C#4 E4 A4 E5", pad: "A3 C#4 E4", high: "E6 A5 C#6" },
    Em: { low: "E2", pick: "D4 G4 B4 D5", pad: "G3 B3 D4", high: "B5 D6 G5" },
    "D/A": { low: "A2", pick: "D4 F#4 A4 D5", pad: "A3 D4 F#4", high: "A5 D6 F#5" },
  },
  bars: list("D D G G Bm F#m G Asus G A F#m Bm Em G D/A Asus"),
  patterns: [
    ["0.21.3.2", "0..2.13."],
    ["0.2.1.32", "0.1.3..2"],
  ],
  tune: `-:2 F#5:1 A5:1 | B5:1.5 A5:.5 E5:2 | -:1 D5:1 F#5:1 A5:1 | B5:1 A5:1 F#5:2
    | -:1 D5:.5 E5:.5 F#5:1 B5:1 | A5:1.5 E5:.5 C#5:2 | -:1 B4:1 D5:1 F#5:1 | E5:3 -:1
    | B5:1 A5:.5 F#5:.5 D5:2 | -:1 E5:1 A5:.5 E5:.5 C#5:1 | A5:1.5 E5:.5 C#5:2 | -:1 D5:1 E5:.5 D5:.5 F#5:1
    | G5:1.5 F#5:.5 D5:1 B4:1 | -:1 D5:1 E5:1 F#5:1 | A5:3 -:1 | -:2 E5:1 -:1`,
  tunes: { beach: "kalimba", trees: "whistle", rocks: "guitar", arcade: "toy", night: "bell" },
  toy: ["..3.2.31", ".3.2..1."],
  pulse: ["t.s.ts.s", "t.s..ts."],
  sparkle: "bell",
  parts: { pad: 0.2, pick: 0.42, low: 0.34, tune: 0.7, sparkle: 0.32, pulse: 0.42, toy: 0.26 },
  trim: { beach: [0.1, -1.6], trees: [1.2, 0.9], rocks: [1.4, 0.4], arcade: [1.9, 0.2], website: [1.8, 0] },
  scale: "D5 E5 F#5 A5 B5 D6 E6 F#6",
}

/* ------------------------------------------------------------ from score to notes */

export const beatsIn = (p: Piece) => p.bars.length * p.beats
export const secondsIn = (p: Piece) => (beatsIn(p) * 60) / p.bpm

/** The high notes a sparkle may use at a beat. */
export const highAt = (p: Piece, beat: number) =>
  list(p.chords[p.bars[Math.floor(beat / p.beats) % p.bars.length]].high).map((n) => midi(n))

export const scaleOf = (p: Piece) => list(p.scale).map((n) => midi(n))

/** A tune as notes, bar by bar. Throws on a bar that doesn't add up. */
export function readTune(p: Piece) {
  const bars = p.tune.split("|")
  if (bars.length !== p.bars.length) throw new Error(`${p.name}: ${bars.length} bars of tune over ${p.bars.length} chords`)
  return bars.flatMap((bar, b) => {
    let at = b * p.beats
    const notes = bar.trim().split(/\s+/).flatMap((mark) => {
      const [name, length] = mark.split(":")
      const held = Number(length)
      const start = at
      at += held
      return name === "-" ? [] : [{ note: midi(name), at: start, held }]
    })
    if (at !== (b + 1) * p.beats) throw new Error(`${p.name}: bar ${b + 1} doesn't add up`)
    return notes
  })
}

/** Struck notes ring a little past their time, like a finger that is in no hurry. */
const LINGER = 0.6

/** Every note of one time through, in order. `pass` counts from 0. */
export function notesFor(p: Piece, pass: number): Note[] {
  const out: Note[] = []
  const add = (layer: Layer, voice: Voice, note: number, at: number, held: number, amp: number) => out.push({ layer, voice, note, at, held, amp })
  const [first, second] = FORM[pass % FORM.length]
  const patterns = p.patterns[pass % p.patterns.length]
  const { parts } = p

  p.bars.forEach((name, b) => {
    const chord = p.chords[name]
    const at = b * p.beats
    const pick = list(chord.pick).map((n) => midi(n))
    ;[...patterns[b % 2]].forEach((mark, i) => {
      if (mark === ".") return
      // The first of the bar leans in, the off-beats step back.
      const weight = i === 0 ? 1 : i % 2 ? 0.7 : 0.84
      add("pick", p.hand, pick[Number(mark)], at + i / 2, p.beats - i / 2, parts.pick * weight)
    })
    add("low", "bass", midi(chord.low), at, p.beats * 0.8, parts.low)
    ;[...p.pulse[b % 2]].forEach((mark, i) => {
      if (mark === "t") add("pulse", "tap", 1 + (i % 3), at + i / 2, 0.5, parts.pulse)
      if (mark === "s") add("pulse", "shaker", 1 + (i % 4), at + i / 2, 0.5, parts.pulse * 0.6)
    })
    ;[...p.toy[b % 2]].forEach((mark, i) => {
      if (mark !== ".") add("toy", "toy", pick[Number(mark)] + 12, at + i / 2, 0.5, parts.toy)
    })
    // The same pad under two bars running is one long note, not two.
    if (b % 2 && p.chords[p.bars[b - 1]].pad === chord.pad) return
    const long = b % 2 === 0 && p.chords[p.bars[b + 1]]?.pad === chord.pad ? 2 : 1
    for (const n of list(chord.pad)) add("pad", "pad", midi(n), at, long * p.beats, parts.pad)
  })

  const half = beatsIn(p) / 2
  for (const n of readTune(p)) {
    if (!(n.at < half ? first : second)) continue
    const weight = n.held > 1 ? 1 : 0.86
    for (const [place, voice] of Object.entries(p.tunes)) {
      add(`tune-${place as keyof typeof p.tunes}`, voice, n.note, n.at, voice === "whistle" ? n.held * 0.94 : n.held + LINGER, parts.tune * weight)
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

/* ------------------------------------------------------------ transitions */

/**
 * The notes that go with a sheet of paper moving (its own sound is in
 * sound-scores.ts). They come from the piece's scale, so they are always in
 * key: `step` 0 to 7, `at` in seconds.
 */
export const CHIMES: Partial<Record<SoundId, readonly { at: number; step: number; amp: number; voice?: Voice }[]>> = {
  "card-open": [{ at: 0.06, step: 1, amp: 0.7 }, { at: 0.2, step: 4, amp: 1 }],
  "card-close": [{ at: 0.02, step: 4, amp: 0.7 }, { at: 0.13, step: 1, amp: 0.8 }],
  // The bulbs come on one by one.
  "beat:arcade": [
    { at: 0.36, step: 0, amp: 0.7, voice: "toy" },
    { at: 0.47, step: 2, amp: 0.75, voice: "toy" },
    { at: 0.58, step: 3, amp: 0.8, voice: "toy" },
    { at: 0.69, step: 5, amp: 0.9, voice: "toy" },
    { at: 0.82, step: 7, amp: 0.55, voice: "bell" },
  ],
  "arcade-out": [{ at: 0, step: 5, amp: 0.7, voice: "toy" }, { at: 0.12, step: 3, amp: 0.65, voice: "toy" }, { at: 0.24, step: 0, amp: 0.7, voice: "toy" }],
  "to-website": [5, 4, 3, 2, 1, 0].map((step, i) => ({ at: 0.02 + i * 0.065, step, amp: 0.75 - i * 0.05 })),
  "to-world": [
    ...[0, 1, 2, 3, 4, 5].map((step, i) => ({ at: 0.02 + i * 0.065, step, amp: 0.55 + i * 0.05 })),
    { at: 0.5, step: 7, amp: 0.45, voice: "bell" },
  ],
}
