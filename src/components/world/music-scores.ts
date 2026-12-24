/**
 * Three pieces for one island, written as notes (spec 33). Every melody,
 * chord and pattern here was made up for it (D11).
 *
 * How to read a piece: `bars` names a chord for each bar. A chord is its low
 * note, the notes the picking hand uses (0, 1, 2 and 3 in a pattern), the pad
 * behind them, and the high notes a stray sparkle may land on. A pattern has
 * one mark per half beat. A tune is "note:beats", with "-" for a rest.
 */
import { FORM, midi, type Layer, type Place, type Voice } from "@/lib/music"

import type { Score } from "./sound-scores"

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
  id: string
  name: string
  bpm: number
  /** Beats in a bar. */
  beats: number
  bars: readonly string[]
  chords: Record<string, Chord>
  /** Sound every note this many semitones higher than written. */
  up: number
  hand: Voice
  /** Two ways of picking for even times through, and two for odd ones. */
  patterns: readonly (readonly [string, string])[]
  tune: string
  /** Who has the tune in each place, who has it after dark, and how far they move it. */
  tunes: Record<Exclude<Place, "website"> | "night", { voice: Voice; up: number }>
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

/* ------------------------------------------------------------ the pieces */

export const LOW_TIDE: Piece = {
  id: "low-tide",
  name: "Low Tide",
  bpm: 76,
  beats: 4,
  up: 0,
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
  tunes: {
    beach: { voice: "kalimba", up: 0 },
    trees: { voice: "whistle", up: 0 },
    arcade: { voice: "toy", up: 0 },
    night: { voice: "bell", up: 0 },
  },
  toy: ["..3.2.31", ".3.2..1."],
  pulse: ["t.s.ts.s", "t.s..ts."],
  sparkle: "bell",
  parts: { pad: 0.2, pick: 0.42, low: 0.34, tune: 0.7, sparkle: 0.32, pulse: 0.42, toy: 0.26 },
  trim: { beach: [1.1, -0.4], trees: [2.6, 2.1], arcade: [1.8, 1.5], website: [2.1, 0.4] },
  scale: "D5 E5 F#5 A5 B5 D6 E6 F#6",
}

export const PAPER_BOATS: Piece = {
  id: "paper-boats",
  name: "Paper Boats",
  bpm: 112,
  beats: 3,
  up: 0,
  hand: "guitar",
  chords: {
    G: { low: "G2", pick: "G2 D4 G4 B4", pad: "B3 D4 G4", high: "D6 B5 G5" },
    "G/B": { low: "B2", pick: "B2 D4 G4 B4", pad: "B3 D4 G4", high: "D6 B5 G5" },
    C: { low: "C3", pick: "C3 E4 G4 C5", pad: "C4 E4 G4", high: "E6 C6 G5" },
    Cm: { low: "C3", pick: "C3 Eb4 G4 A4", pad: "C4 Eb4 G4", high: "C6 G5 A5" },
    Em: { low: "E3", pick: "E3 B3 G4 B4", pad: "B3 E4 G4", high: "E6 B5 G5" },
    Am: { low: "A2", pick: "A2 E4 G4 C5", pad: "C4 E4 G4", high: "E6 C6 A5" },
    Bm: { low: "B2", pick: "B2 D4 F#4 B4", pad: "B3 D4 F#4", high: "D6 F#5 B5" },
    Dsus: { low: "D3", pick: "D3 D4 G4 A4", pad: "A3 D4 G4", high: "D6 A5 G5" },
    D: { low: "D3", pick: "D3 D4 F#4 A4", pad: "A3 D4 F#4", high: "D6 A5 F#5" },
    "D/F#": { low: "F#2", pick: "F#2 D4 A4 D5", pad: "A3 D4 F#4", high: "D6 A5 F#5" },
  },
  bars: list("G G C G Em Am Dsus D G Bm C G/B Am D G D/F# Em Em C G Am Em C D C Cm G Em Am D G Dsus"),
  patterns: [
    ["012321", "0.2312"],
    ["01232.", "0.123."],
  ],
  tune: `-:1 B4:1 D5:1 | E5:2 D5:1 | E5:1.5 D5:.5 C5:1 | B4:2 -:1 | -:1 B4:1 E5:1 | G5:2 E5:1 | D5:1.5 E5:.5 G5:1 | F#5:2 -:1
    | -:1 B4:1 D5:1 | F#5:2 D5:1 | E5:1 G5:1 E5:1 | D5:2 B4:1 | C5:1 E5:1 C5:1 | A4:1.5 B4:.5 A4:1 | B4:2 -:1 | -:3
    | G5:2 F#5:1 | E5:1 B4:2 | E5:2 D5:1 | D5:1 B4:1 G4:1 | -:1 C5:1 E5:1 | G5:1.5 F#5:.5 E5:1 | E5:1 D5:1 C5:1 | D5:2 -:1
    | E5:1 G5:2 | Eb5:2 C5:1 | D5:2 B4:1 | -:1 B4:1 D5:1 | E5:1.5 D5:.5 C5:1 | A4:1 B4:1 A4:1 | G4:2 -:1 | -:3`,
  tunes: {
    beach: { voice: "whistle", up: 0 },
    trees: { voice: "guitar", up: 0 },
    arcade: { voice: "toy", up: 12 },
    night: { voice: "piano", up: 0 },
  },
  toy: ["..3.2.", "..2.3."],
  pulse: ["t.s.s.", "t.s.ss"],
  sparkle: "bell",
  parts: { pad: 0.17, pick: 0.38, low: 0.3, tune: 0.7, sparkle: 0.28, pulse: 0.4, toy: 0.26 },
  trim: { beach: [1.3, -0.6], trees: [0.3, 1.7], arcade: [0.7, 0.7], website: [2.1, 0.8] },
  scale: "D5 E5 G5 A5 B5 D6 E6 G6",
}

export const LANTERN_HOUR: Piece = {
  id: "lantern-hour",
  name: "Lantern Hour",
  bpm: 68,
  beats: 4,
  // Written in white notes, played in E flat.
  up: 3,
  hand: "piano",
  chords: {
    F: { low: "F2", pick: "F3 C4 E4 A4", pad: "C4 E4 A4", high: "E6 C6 A5" },
    "G/F": { low: "F2", pick: "F3 B3 D4 G4", pad: "B3 D4 G4", high: "D6 B5 G5" },
    Em: { low: "E2", pick: "E3 B3 D4 G4", pad: "B3 D4 G4", high: "D6 B5 G5" },
    Am: { low: "A2", pick: "A2 E4 G4 B4", pad: "B3 E4 G4", high: "E6 B5 G5" },
    Dm: { low: "D3", pick: "D3 A3 C4 F4", pad: "A3 C4 F4", high: "C6 A5 D6" },
    Gsus: { low: "G2", pick: "G2 C4 D4 G4", pad: "C4 D4 G4", high: "D6 G5 C6" },
    "C/E": { low: "E2", pick: "E3 G3 D4 G4", pad: "G3 D4 E4", high: "E6 G5 D6" },
    G: { low: "G2", pick: "G2 D4 G4 B4", pad: "B3 D4 G4", high: "D6 B5 G5" },
  },
  bars: list("F F G/F G/F Em Am Dm Gsus F Em Dm C/E F G Am Gsus"),
  patterns: [
    ["0.1.2.3.", "0..1.2.."],
    ["0..2.1..", "0.1...2."],
  ],
  tune: `-:1 C5:1 E5:1 G5:1 | A5:2 E5:2 | -:1 B4:1 D5:1 G5:1 | A5:1.5 G5:.5 D5:2
    | -:1 B4:1 E5:1 D5:1 | E5:1 B4:3 | -:1 A4:1 C5:1 E5:1 | D5:3 -:1
    | A5:2 G5:1 E5:1 | G5:1 D5:3 | F5:2 E5:1 C5:1 | D5:1 G4:3
    | -:1 A4:1 B4:1 E5:1 | D5:1 E5:1 B4:2 | E5:1 B4:1 A4:2 | -:4`,
  tunes: {
    beach: { voice: "piano", up: 0 },
    trees: { voice: "kalimba", up: 0 },
    arcade: { voice: "toy", up: 0 },
    night: { voice: "bell", up: 0 },
  },
  toy: ["..2...3.", "...3.2.."],
  pulse: ["t...s...", "t...s.s."],
  sparkle: "bell",
  parts: { pad: 0.24, pick: 0.42, low: 0.3, tune: 0.7, sparkle: 0.34, pulse: 0.4, toy: 0.26 },
  trim: { beach: [0.6, 0.1], trees: [2.5, 2.4], arcade: [1.1, 2.1], website: [0.6, -1.0] },
  scale: "C5 D5 E5 G5 A5 C6 D6 E6",
}

export const PIECES = [LOW_TIDE, PAPER_BOATS, LANTERN_HOUR] as const

/* ------------------------------------------------------------ from score to notes */

export const beatsIn = (p: Piece) => p.bars.length * p.beats
export const secondsIn = (p: Piece) => (beatsIn(p) * 60) / p.bpm

/** The high notes a sparkle may use at a beat. */
export const highAt = (p: Piece, beat: number) =>
  list(p.chords[p.bars[Math.floor(beat / p.beats) % p.bars.length]].high).map((n) => midi(n) + p.up)

export const scaleOf = (p: Piece) => list(p.scale).map((n) => midi(n) + p.up)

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
      return name === "-" ? [] : [{ note: midi(name) + p.up, at: start, held }]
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
    const pick = list(chord.pick).map((n) => midi(n) + p.up)
    ;[...patterns[b % 2]].forEach((mark, i) => {
      if (mark === ".") return
      // The first of the bar leans in, the off-beats step back.
      const weight = i === 0 ? 1 : i % 2 ? 0.7 : 0.84
      add("pick", p.hand, pick[Number(mark)], at + i / 2, p.beats - i / 2, parts.pick * weight)
    })
    add("low", "bass", midi(chord.low) + p.up, at, p.beats * 0.8, parts.low)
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
    for (const n of list(chord.pad)) add("pad", "pad", midi(n) + p.up, at, long * p.beats, parts.pad)
  })

  const half = beatsIn(p) / 2
  for (const n of readTune(p)) {
    if (!(n.at < half ? first : second)) continue
    const weight = n.held > 1 ? 1 : 0.86
    for (const [place, { voice, up }] of Object.entries(p.tunes)) {
      add(`tune-${place as keyof typeof p.tunes}`, voice, n.note + up, n.at, voice === "whistle" ? n.held * 0.94 : n.held + LINGER, parts.tune * weight)
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

/* ------------------------------------------------------------ transitions */

export type TransitionId = "card-open" | "card-close" | "arcade-in" | "arcade-out" | "to-website" | "to-world"

export type Transition = {
  /** How long the picture moves. Never over 1200. */
  ms: number
  /** The paper itself. */
  air: Score
  /** Notes from the scale of the piece that is playing: `step` 0 to 7, `at` in seconds. */
  notes: readonly { at: number; step: number; amp: number; voice?: Voice }[]
}

/** Sheets folding one after another. */
const flaps = (from: number, count: number, gap: number, up: boolean): Score =>
  Array.from({ length: count }, (_, i) => {
    const bright = up ? i : count - i
    return { at: from + i * gap, len: 0.1, amp: 0.5 + 0.06 * i, air: [600 + bright * 90, 2000 + bright * 170], attack: 0.018, fade: 2 } as const
  })

export const TRANSITIONS: Record<TransitionId, Transition> = {
  // A sheet folds down from its top edge, and rests.
  "card-open": {
    ms: 480,
    air: [
      { at: 0, len: 0.24, amp: 0.8, air: [700, 2700], attack: 0.07, fade: 1.6 },
      { at: 0.27, len: 0.1, amp: 0.4, air: [500, 1500], attack: 0.01 },
      { at: 0.27, len: 0.09, amp: 0.35, hz: [230, 180] },
    ],
    notes: [{ at: 0.06, step: 1, amp: 0.7 }, { at: 0.2, step: 4, amp: 1 }],
  },
  "card-close": {
    ms: 320,
    air: [{ at: 0, len: 0.2, amp: 1, air: [600, 2200], attack: 0.03, fade: 1.8 }],
    notes: [{ at: 0.02, step: 4, amp: 0.7 }, { at: 0.13, step: 1, amp: 0.8 }],
  },
  // Two paper doors slide, you step through, and the bulbs come on one by one.
  "arcade-in": {
    ms: 1150,
    air: [
      { at: 0, len: 0.42, amp: 0.7, air: [450, 1900], attack: 0.14, fade: 1.3 },
      { at: 0.38, len: 0.1, amp: 0.5, hz: [220, 170], body: "wood", attack: 0.004 },
    ],
    notes: [
      { at: 0.46, step: 0, amp: 0.7, voice: "toy" },
      { at: 0.58, step: 2, amp: 0.75, voice: "toy" },
      { at: 0.7, step: 3, amp: 0.8, voice: "toy" },
      { at: 0.82, step: 5, amp: 0.9, voice: "toy" },
      { at: 0.96, step: 7, amp: 0.55, voice: "bell" },
    ],
  },
  "arcade-out": {
    ms: 700,
    air: [
      { at: 0.1, len: 0.4, amp: 0.7, air: [400, 1600], attack: 0.12, fade: 1.4 },
      { at: 0.46, len: 0.1, amp: 0.45, hz: [200, 160], body: "wood", attack: 0.004 },
    ],
    notes: [{ at: 0, step: 5, amp: 0.7, voice: "toy" }, { at: 0.12, step: 3, amp: 0.65, voice: "toy" }, { at: 0.24, step: 0, amp: 0.7, voice: "toy" }],
  },
  // The island folds flat, far pieces last, and the page slides over it.
  "to-website": {
    ms: 1100,
    air: [
      ...flaps(0, 6, 0.065, false),
      { at: 0.4, len: 0.5, amp: 0.75, air: [500, 2300], attack: 0.2, fade: 1.5 },
      { at: 0.88, len: 0.12, amp: 0.4, hz: [210, 160] },
    ],
    notes: [5, 4, 3, 2, 1, 0].map((step, i) => ({ at: 0.02 + i * 0.065, step, amp: 0.75 - i * 0.05 })),
  },
  // The page lifts away, and everything stands up again.
  "to-world": {
    ms: 1150,
    air: [{ at: 0, len: 0.42, amp: 0.75, air: [500, 2300], attack: 0.1, fade: 1.5 }, ...flaps(0.42, 7, 0.07, true)],
    notes: [
      ...[0, 1, 2, 3, 4, 5].map((step, i) => ({ at: 0.44 + i * 0.07, step, amp: 0.55 + i * 0.05 })),
      { at: 0.98, step: 7, amp: 0.45, voice: "bell" as const },
    ],
  },
}
