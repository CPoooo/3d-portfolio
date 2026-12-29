/**
 * The rolls in the drawer. All made up for this site (D11): Slow Boat is the island's own music,
 * and Lantern Hour was written to stand beside it.
 *
 * How to read a line: bars are split by "|", "note:beats" is a note, "-:beats" is a rest,
 * "C4+E4:1" is a chord, "D4:4/7" takes four beats but rings for seven, and "." is an empty bar.
 */
import type { Hole } from "./roll"

export type Tune = {
  id: string
  name: string
  line: string
  /** Every hole, and which of them are the tune: the part to learn. The piano plays the rest. */
  holes: Hole[]
  tune: Hole[]
}

type Score = { id: string; name: string; line: string; bpm: number; beats: number; swing?: number; right: string; left: string; soft?: number }

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const SHARP: Record<string, number> = { "": 0, "#": 1, b: -1 }

export function midi(name: string) {
  const [, letter, sharp, octave] = /^([A-G])([#b]?)(\d)$/.exec(name) ?? []
  if (!letter) throw new Error(`"${name}" is not a note`)
  return 12 * (Number(octave) + 1) + STEPS[letter] + SHARP[sharp]
}

/** A line as holes. Throws on a bar that doesn't add up. */
export function read(line: string, { bpm, beats, swing = 0.5 }: { bpm: number; beats: number; swing?: number }, force: number): Hole[] {
  const beat = 60 / bpm
  return line.split("|").flatMap((bar, b) => {
    if (bar.trim() === ".") return []
    let at = b * beats
    const holes = bar.trim().split(/\s+/).flatMap((mark) => {
      const [names, length] = mark.split(":")
      const [takes, rings = takes] = length.split("/").map(Number)
      const start = at % 1 === 0.5 ? Math.floor(at) + swing : at
      const strong = force * (start % beats === 0 ? 1.08 : start % 1 ? 0.88 : 1)
      at += takes
      return names === "-" ? [] : names.split("+").map((name) => ({ note: midi(name), at: start * beat, long: rings * beat * 0.92, force: strong }))
    })
    if (at !== (b + 1) * beats) throw new Error(`Bar ${b + 1} of "${line.slice(0, 20)}" doesn't add up`)
    return holes
  })
}

/** Left hands that are the same shape in every bar: [chord, then which of its notes falls where]. */
const broken = (chords: string, shapes: readonly string[]) =>
  chords
    .split("|")
    .map((chord, b) => {
      const notes = chord.trim().split(" ")
      const shape = shapes[b % shapes.length]
      return [...shape].map((mark, i) => (mark === "." ? "-:.5" : `${notes[Number(mark)]}:.5/${(shape.length - i) / 2}`)).join(" ")
    })
    .join("|")

/** Oom-pah: a low note, a chord, the other low note, the chord. */
const stride = (bars: string) =>
  bars
    .split("|")
    .map((bar) => {
      const [low, chord, other = low, last = chord] = bar.trim().split(" ")
      return `${low}:1/.8 ${chord}:1/.5 ${other}:1/.8 ${last}:1/.5`
    })
    .join("|")

const SCORES: readonly Score[] = [
  {
    id: "slow-boat",
    name: "Slow Boat",
    line: "The island's own tune, in no hurry.",
    bpm: 92,
    beats: 4,
    swing: 0.57,
    right: `-:1.5 B4:.5 D5:1 B4:.5 A4:.5 | -:.5 G4:1.5/2 -:2 | -:1.5 E5:.5 D5:.5 B4:1 G4:.5 | A4:2.5/3 -:1.5 | -:1.5 B4:.5 D5:.5 G5:1 F#5:.5 | E5:1 D5:.5 B4:1.5/2 -:1 | -:1.5 E4:.5 G4:.5 A4:.5 B4:.5 D5:.5 | A4:2.5/3 -:1.5
      | -:1 C5:.5 E5:1 D5:.5 C5:1 | -:.5 A4:1 F#4:.5 A4:2 | -:1 B4:.5 D5:1 B4:.5 A4:1 | G4:2.5/3 -:1.5 | -:1 E5:.5 G5:1 E5:.5 D5:1 | -:.5 Eb5:1 D5:.5 C5:1 A4:1 | B4:1 -:.5 D5:.5 -:.5 A4:1.5 | G4:2/3 -:2`,
    left: `G2:1.5/2 B3+D4:1 -:.5 B3+D4:1/.5 | G2:1.5/2 D3:1 -:1.5 | C3:1.5/2 G3+B3:1 -:.5 E3:1 | D3:1.5/2 A3+C4:1 -:1.5 | G2:1.5/2 B3+D4:1 -:.5 B3+D4:1/.5 | E3:1.5/2 G3+B3:1 -:1.5 | C3:1.5/2 G3+B3:1 -:.5 E3:1 | D3:1.5/2 A3+C4:1 D3:.5 E3:.5 F#3:.5
      | A2:1.5/2 G3+C4:1 -:.5 G3+C4:1/.5 | D3:1.5/2 A3+C4:1 -:1.5 | G2:1.5/2 B3+D4:1 -:.5 D3:1 | E3:1.5/2 G3+B3:1 -:1.5 | C3:1.5/2 G3+B3:1 -:.5 E3:1 | C3:1.5/2 G3+Eb4:1 -:1.5 | D3:1.5/2 A3+C4:1 -:.5 F#3:1 | G3:1.5 D3:.5 G2:2/3`,
  },
  {
    id: "lantern-hour",
    name: "Lantern Hour",
    line: "Sleepy, and nearly all on the white keys.",
    bpm: 68,
    beats: 4,
    soft: 0.8,
    right: `-:1 C5:1 E5:1 G5:1 | A5:2 E5:2 | -:1 B4:1 D5:1 G5:1 | A5:1.5 G5:.5 D5:2 | -:1 B4:1 E5:1 D5:1 | E5:1 B4:3 | -:1 A4:1 C5:1 E5:1 | D5:3 -:1
      | A5:2 G5:1 E5:1 | G5:1 D5:3 | F5:2 E5:1 C5:1 | D5:1 G4:3 | -:1 A4:1 B4:1 E5:1 | D5:1 E5:1 B4:2 | E5:1 B4:1 A4:2 | -:4`,
    left: broken(
      "F3 C4 E4 A4 | F3 C4 E4 A4 | F3 B3 D4 G4 | F3 B3 D4 G4 | E3 B3 D4 G4 | A2 E4 G4 B4 | D3 A3 C4 F4 | G2 C4 D4 G4 | F3 C4 E4 A4 | E3 B3 D4 G4 | D3 A3 C4 F4 | E3 G3 D4 G4 | F3 C4 E4 A4 | G2 D4 G4 B4 | A2 E4 G4 B4 | G2 C4 D4 G4",
      ["0.1.2.3.", "0..1.2.."]
    ),
  },
  {
    id: "crab-walk",
    name: "Crab Walk",
    line: "A quick rag that goes sideways.",
    bpm: 176,
    beats: 4,
    swing: 0.55,
    right: `E5:.5 G5:1 E5:.5 C5:.5 D5:.5 E5:1 | C#5:.5 E5:1 C#5:.5 A4:1.5 -:.5 | D5:.5 F#5:1 D5:.5 C5:.5 A4:.5 F#4:1 | G4:.5 B4:.5 D5:.5 F5:1 E5:.5 D5:1
      | E5:.5 G5:1 E5:.5 C5:.5 E5:.5 G5:1 | A5:1.5 F5:.5 C5:1 -:.5 A4:.5 | G4:.5 C5:.5 E5:1 D5:.5 B4:.5 G4:.5 B4:.5 | C5:1 G4:.5 E4:.5 C5:1 -:1
      | A4:.5 C5:.5 E5:1.5 C5:.5 A4:1 | G#4:.5 B4:.5 E5:1.5 B4:.5 G#4:1 | A4:.5 C5:.5 E5:.5 A5:1 G5:.5 E5:1 | F5:1 -:.5 A4:.5 C5:.5 Eb5:1 C5:.5
      | E5:.5 G5:.5 C5:1 E5:.5 D5:.5 C5:1 | C#5:.5 E5:.5 G5:1 E5:.5 C#5:.5 A4:1 | F#4:.5 A4:.5 C5:1 B4:.5 D5:.5 F5:1 | E5:.5 C5:1 G4:.5 C5+E5:1 -:1`,
    left: stride(
      `C3 G3+C4 G2 | A2 G3+C#4 E3 | D3 F#3+C4 A2 | G2 F3+B3 D3 | C3 G3+C4 G2 | F2 A3+C4 C3 | G2 G3+C4 G2 F3+B3 | C3 G3+C4 G2
      | A2 A3+C4 E3 | E2 G#3+D4 B2 | A2 A3+C4 E3 | F2 A3+C4 F#2 A3+Eb4 | G2 G3+C4 E3 | A2 G3+C#4 E3 | D3 F#3+C4 G2 F3+B3 | C3 G3+C4 C2`
    ),
  },
]

export const TUNES: readonly Tune[] = SCORES.map(({ id, name, line, right, left, soft = 1, ...time }) => {
  const tune = read(right, time, 0.82 * soft)
  return { id, name, line, tune, holes: [...tune, ...read(left, time, 0.56 * soft)].sort((a, b) => a.at - b.at) }
})
