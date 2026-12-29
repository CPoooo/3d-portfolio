/**
 * What the music box plays: a slow waltz made up from a seed, five notes to the
 * scale so that nothing can clash, with a left hand under it. The box runs
 * down like a real one, so the last bars come slower and slower. Pure numbers.
 */
export type Note = { at: number; hz: number; loud: number }

const BASE = 392 // G4
const SCALE = [0, 2, 4, 7, 9] as const
const hz = (semitones: number) => BASE * 2 ** (semitones / 12)
const step = (n: number) => 12 * Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5]

/** Bars of three beats. Each bass walks root, then two soft chord notes. */
const CHORDS = [
  [-24, -12, -8],
  [-15, -12, -8],
  [-20, -12, -5],
  [-17, -10, -5],
] as const
/** Which beats of a bar the melody plays, and for how long the shape is kept. */
const RHYTHMS = [
  [0, 2],
  [0, 1, 2],
  [0],
  [0, 1.5, 2],
] as const

export const BEAT = 0.42
export const BARS = 32

function dice(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Seconds into the tune at a beat, with the spring running down over the last eight bars. */
export function timeOf(beat: number) {
  const from = (BARS - 8) * 3
  const over = Math.max(0, beat - from)
  return BEAT * (beat + (over * over) / 34)
}

export function compose(seed: number): Note[] {
  const random = dice(seed)
  const notes: Note[] = []
  // Two four-bar phrases, played A A B A, so that by the second time round you know it.
  const phrase = () => {
    let at = 2 + Math.floor(random() * 3)
    return Array.from({ length: 4 }, (_, bar) =>
      RHYTHMS[bar === 3 ? 2 : Math.floor(random() * RHYTHMS.length)].map((beat) => {
        at += Math.floor(random() * 5) - 2
        at = Math.max(0, Math.min(8, at))
        // Phrases come to rest on the home note.
        if (bar === 3) at = at < 3 ? 0 : 5
        return { beat, at }
      })
    )
  }
  const [a, b] = [phrase(), phrase()]
  for (let bar = 0; bar < BARS; bar++) {
    const line = Math.floor(bar / 4) % 4 === 2 ? b : a
    CHORDS[bar % 4].forEach((semi, i) => notes.push({ at: timeOf(bar * 3 + i), hz: hz(semi), loud: i ? 0.16 : 0.34 }))
    for (const { beat, at } of line[bar % 4]) notes.push({ at: timeOf(bar * 3 + beat), hz: hz(step(at)), loud: beat ? 0.5 : 0.62 })
  }
  return notes.sort((x, y) => x.at - y.at)
}

/** Seconds until the last note has died away. */
export const TUNE_SECONDS = timeOf(BARS * 3) + 2.5
