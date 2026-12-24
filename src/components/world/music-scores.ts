/**
 * Slow Boat, the island's music, written as notes (spec 33). The tune, the
 * chords and the patterns were all made up for it (D11).
 *
 * The idea is the site's own: a real place with paper figures in it. Far away
 * there is something wide and nearly real, with a lot of air round it. Close
 * up there are small dry sounds, flat as a cut-out, that hop past and are
 * gone. There is room left between them.
 *
 * How to read a line: bars are split by "|", and "." is an empty bar. A mark
 * is "note:beats", "-:beats" is a rest, "D4+F#4:4" is a chord, and "D4:4/7"
 * takes four beats but rings for seven.
 */
import { FORM, midi, type Layer, type Place, type Voice } from "@/lib/music"
import type { SoundId } from "@/lib/sound"

/* ------------------------------------------------------------ the notation */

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
  /** Where an off-beat falls: 0.5 is straight, 0.66 is a skip in the step. */
  swing: number
  /** The high notes a stray sparkle may land on, for each group of bars. */
  high: readonly string[]
  /** The far things: slow chords, and the bass line under them. */
  pad: string
  low: string
  /** The near things: the hops and the plucks. */
  hand: Voice
  pick: string
  tune: string
  /** Who has the tune in each place, and who has it after dark. */
  tunes: Record<Exclude<Place, "website"> | "night", Voice>
  /** What the arcade adds. */
  riff: string
  /** Where the taps and shakes fall, one mark per half beat, bar after bar: d for a drum, t for a tap, s for a shake, . for nothing. */
  pulse: readonly string[]
  sparkle: Voice
  /** How loud each part is against the others. */
  parts: Record<"pad" | "pick" | "low" | "tune" | "sparkle" | "pulse" | "riff", number>
  /** Brings the whole piece to the level in lib/music.ts, in dB, at noon and at midnight. Measured. */
  trim: Record<Place, readonly [noon: number, midnight: number]>
  /** Eight notes that suit every chord, low to high. Transitions are made of these. */
  scale: string
}

const BARS = 16
const list = (notes: string) => notes.split(" ")

/* ------------------------------------------------------------ the piece */

/** The sunny one: a guitar on the off-beats, an upright bass, hand drums, and a steel pan that takes its time. */
export const SLOW_BOAT: Piece = {
  name: "Slow Boat",
  bpm: 92,
  beats: 4,
  swing: 0.57,
  high: ["D5 A5 B5", "E5 B5 G5", "A5 D5 E5", "D5 A5 G5"],
  pad: "G3+D4+A4:4/7 | . | G3+B3+E4:4/3.5 | A3+D4+F#4:4/3.5 | G3+D4+B4:4/7 | . | G3+B3+E4:4/3.5 | A3+D4+F#4:4/3.5 | A3+C4+E4:4/7 | . | G3+B3+D4:4/7 | . | G3+C4+E4:4/3.5 | G3+C4+Eb4:4/3.5 | A3+D4+F#4:4/3.5 | G3+D4+B4:4/3",
  low: `G2:1.5 D3:1.5 B2:1 | G2:1.5 D3:1 -:1.5 | C3:1.5 G2:1.5 E3:1 | D3:1.5 A2:1 -:1.5 | G2:1.5 D3:1.5 B2:1 | E3:1.5 B2:1 -:1.5 | C3:1.5 G2:1.5 E3:1 | D3:1.5 A2:1 D3:.5 E3:.5 F#3:.5
    | A2:1.5 E3:1.5 C3:1 | D3:1.5 A2:1 -:1.5 | G2:1.5 D3:1.5 B2:1 | E3:1.5 B2:1 -:1.5 | C3:1.5 G2:1.5 E3:1 | C3:1.5 G2:1 -:1.5 | D3:1.5 D3:1.5 F#3:1 | G3:1.5 D3:.5 G2:2`,
  hand: "guitar",
  pick: "-:1 B3+D4+G4:.5/.32 -:1 B3+D4+G4:.5/.32 -:1 | . | -:1 B3+E4+G4:.5/.32 -:2.5 | . | -:1 B3+D4+G4:.5/.32 -:1 B3+D4+G4:.5/.32 -:1 | . | -:1 B3+E4+G4:.5/.32 -:2.5 | . | -:1 A3+C4+G4:.5/.32 -:1 A3+C4+G4:.5/.32 -:1 | . | -:1 B3+D4+G4:.5/.32 -:2.5 | . | -:1 B3+E4+G4:.5/.32 -:2.5 | -:1 A3+C4+Eb4:.5/.32 -:2.5 | -:1 A3+C4+F#4:.5/.32 -:2.5 | .",
  tune: `-:1.5 B4:.5 D5:1 B4:.5 A4:.5 | -:.5 G4:1.5/2 -:2 | -:1.5 E5:.5 D5:.5 B4:1 G4:.5 | A4:2.5/3 -:1.5 | -:1.5 B4:.5 D5:.5 G5:1 F#5:.5 | E5:1 D5:.5 B4:1.5/2 -:1 | -:1.5 E4:.5 G4:.5 A4:.5 B4:.5 D5:.5 | A4:2.5/3 -:1.5
    | -:1 C5:.5 E5:1 D5:.5 C5:1 | -:.5 A4:1 F#4:.5 A4:2 | -:1 B4:.5 D5:1 B4:.5 A4:1 | G4:2.5/3 -:1.5 | -:1 E5:.5 G5:1 E5:.5 D5:1 | -:.5 Eb5:1 D5:.5 C5:1 A4:1 | B4:1 -:.5 D5:.5 -:.5 A4:1.5 | G4:2/2.5 -:2`,
  tunes: { beach: "pan", trees: "guitar", rocks: "guitar", arcade: "keys", night: "keys" },
  riff: ". | -:2.5 D4:.5 G4:.5 -:.5 | . | -:2.5 F#4:.5 D4:.5 A3:.5 | . | -:2.5 G4:.5 E4:.5 -:.5 | . | -:2.5 A3:.5 D4:.5 -:.5 | . | -:2.5 D4:.5 F#4:.5 -:.5 | . | -:2 B3:.5 D4:.5 E4:.5 G4:.5 | . | -:3 G4:.5 Eb4:.5 | . | -:2 D4:.5 G4:.5 -:1",
  pulse: ["d.s...st", "d..t..s.", "d.s...st", "d....dt."],
  sparkle: "piano",
  parts: { pad: 0.2, pick: 0.32, low: 0.55, tune: 0.6, sparkle: 0.18, pulse: 0.95, riff: 0.4 },
  trim: { beach: [-1.1, -2.9], trees: [-1.0, -2.0], rocks: [-1.1, -1.3], arcade: [-0.7, -2.0], website: [-1.8, -3.7] },
  scale: "D4 E4 G4 A4 B4 D5 E5 G5",
}

/* ------------------------------------------------------------ from score to notes */

export const beatsIn = (p: Piece) => BARS * p.beats
export const secondsIn = (p: Piece) => (beatsIn(p) * 60) / p.bpm

/** The high notes a sparkle may use at a beat. */
export const highAt = (p: Piece, beat: number) => list(p.high[Math.floor((beat / beatsIn(p)) * p.high.length)]).map((n) => midi(n))

export const scaleOf = (p: Piece) => list(p.scale).map((n) => midi(n))

/** How far apart the strings of a strum are, in beats. */
const STRUM = 0.045

/** Off-beats fall where the piece's step puts them. */
const skipOf = (p: Piece, at: number) => (at % 1 === 0.5 ? Math.floor(at) + p.swing : at)

/** A line as notes, bar by bar. Throws on a bar that doesn't add up. */
export function readLine(p: Piece, line: string) {
  const bars = line.split("|")
  if (bars.length !== BARS) throw new Error(`${p.name}: ${bars.length} bars, not ${BARS}`)
  return bars.flatMap((bar, b) => {
    if (bar.trim() === ".") return []
    let at = b * p.beats
    const notes = bar.trim().split(/\s+/).flatMap((mark) => {
      const [names, length] = mark.split(":")
      const [takes, rings = takes] = length.split("/").map(Number)
      const start = skipOf(p, at)
      at += takes
      return names === "-" ? [] : names.split("+").map((name, i) => ({ note: midi(name), at: start, held: rings, string: i }))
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
  const { parts } = p

  for (const n of readLine(p, p.pad)) add("pad", "pad", n.note, n.at, n.held, parts.pad)
  for (const n of readLine(p, p.low)) add("low", "pluck", n.note, n.at, n.held * 0.8, parts.low)
  for (const n of readLine(p, p.pick)) add("pick", p.hand, n.note, n.at + n.string * STRUM, n.held + (n.held > 1 ? LINGER : 0), parts.pick * (n.at % 1 ? 0.8 : 1))
  for (const n of readLine(p, p.riff)) add("riff", "pluck", n.note, n.at, 0.5, parts.riff)
  for (let b = 0; b < BARS; b++)
    [...p.pulse[b % p.pulse.length]].forEach((mark, i) => {
      if (mark === "t") add("pulse", "tap", 1 + (i % 3), b * p.beats + skipOf(p, i / 2), 0.5, parts.pulse)
      if (mark === "d") add("pulse", "drum", 1, b * p.beats + skipOf(p, i / 2), 0.5, parts.pulse)
      if (mark === "s") add("pulse", "shaker", 1 + (i % 4), b * p.beats + skipOf(p, i / 2), 0.5, parts.pulse * 0.6)
    })

  const half = beatsIn(p) / 2
  for (const n of readLine(p, p.tune)) {
    if (!(n.at < half ? first : second)) continue
    const weight = n.held > 1 ? 1 : 0.84
    for (const [place, voice] of Object.entries(p.tunes)) {
      add(`tune-${place as keyof typeof p.tunes}`, voice, n.note, n.at, n.held + LINGER, parts.tune * weight)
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
    { at: 0.36, step: 0, amp: 0.7, voice: "keys" },
    { at: 0.47, step: 2, amp: 0.75, voice: "keys" },
    { at: 0.58, step: 3, amp: 0.8, voice: "keys" },
    { at: 0.69, step: 5, amp: 0.9, voice: "keys" },
    { at: 0.82, step: 7, amp: 0.55, voice: "piano" },
  ],
  "arcade-out": [{ at: 0, step: 5, amp: 0.7, voice: "keys" }, { at: 0.12, step: 3, amp: 0.65, voice: "keys" }, { at: 0.24, step: 0, amp: 0.7, voice: "keys" }],
  "to-website": [5, 4, 3, 2, 1, 0].map((step, i) => ({ at: 0.02 + i * 0.065, step, amp: 0.75 - i * 0.05 })),
  "to-world": [
    ...[0, 1, 2, 3, 4, 5].map((step, i) => ({ at: 0.02 + i * 0.065, step, amp: 0.55 + i * 0.05 })),
    { at: 0.5, step: 7, amp: 0.45, voice: "piano" },
  ],
}
