/**
 * The band. Each instrument is drawn note by note with plain arithmetic, the
 * way sound-scores.ts draws the effects: no samples, no audio files, the same
 * numbers in a browser and in a test.
 */
import { hzOf, type Voice } from "@/lib/music"

import { peakOf, RATE } from "./sound-scores"

type Samples = Float32Array<ArrayBuffer>

/** Seconds a struck note may ring. Voices that are held (`HELD`) last as long as they are asked to. */
const RING: Partial<Record<Voice, number>> = { kalimba: 2.6, guitar: 2.4, bell: 3.6, bass: 1.5, toy: 0.55, shaker: 0.13, tap: 0.22, piano: 4, keys: 2.6, pluck: 0.9, pan: 1.8, drum: 0.4 }
export const HELD: ReadonlySet<Voice> = new Set(["pad", "whistle"])
/** How long a held note takes to die away after its time is up. */
const TAIL: Partial<Record<Voice, number>> = { pad: 1.4, whistle: 0.16 }

/** Evens the band out: the same strength sounds equally loud from any of them. Measured, in LUFS. */
export const EVEN: Record<Voice, number> = { kalimba: 1, guitar: 1.8, whistle: 0.33, bell: 1, pad: 1, bass: 1, toy: 1.35, shaker: 1, tap: 1, piano: 1, keys: 1, pluck: 1.5, pan: 1.15, drum: 1.5 }

/** Pseudo-random, -1 to 1, the same every time for the same seed. */
function noise(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 2147483648 - 1
  }
}

/** Adds one dying sine: a tuned resonator that is struck once and left alone. */
function ring(out: Samples, hz: number, amp: number, t60: number) {
  if (hz > RATE * 0.45) return
  const r = 10 ** (-3 / (t60 * RATE))
  const w = (2 * Math.PI * hz) / RATE
  const a = 2 * r * Math.cos(w)
  const b = r * r
  let y1 = -amp * Math.sin(w) / r
  let y2 = -amp * Math.sin(2 * w) / b
  for (let i = 0; i < out.length; i++) {
    const y = a * y1 - b * y2
    out[i] += y
    y2 = y1
    y1 = y
  }
}

/** A soft knock: noise through a low-pass, dying in a few ms. */
function knock(out: Samples, hz: number, amp: number, t60: number, seed: number) {
  const next = noise(seed)
  const k = 1 - Math.exp((-2 * Math.PI * hz) / RATE)
  const r = 10 ** (-3 / (t60 * RATE))
  let a = 0, b = 0, level = amp
  for (let i = 0; i < out.length && level > 1e-5; i++) {
    a += (next() - a) * k
    b += (a - b) * k
    out[i] += b * level
    level *= r
  }
}

/** Rounds the first and last moments, so nothing clicks. */
function shape(out: Samples, attack: number, release: number) {
  const a = Math.max(1, Math.round(attack * RATE))
  const z = Math.max(1, Math.round(release * RATE))
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, x))
  for (let i = 0; i < a && i < out.length; i++) out[i] *= ease(i / a)
  for (let i = 0; i < z && i < out.length; i++) out[out.length - 1 - i] *= ease(i / z)
}

type Drawer = (out: Samples, hz: number, note: number) => void

/** Higher strings and tines die sooner. */
const dies = (t60: number, hz: number) => t60 * (330 / hz) ** 0.45

const DRAW: Record<Voice, Drawer> = {
  // A steel tine over a wooden box: nearly a pure tone, with a tink that is gone at once.
  kalimba(out, hz, note) {
    const t = dies(2.6, hz)
    ring(out, hz, 1, t)
    ring(out, hz * 2.003, 0.15, t * 0.6)
    ring(out, hz * 5.92, 0.11, 0.18)
    knock(out, 900, 0.9, 0.05, note)
    shape(out, 0.004, 0.3)
  },
  // Karplus and Strong's string: a pluck going round a loop a little duller each time.
  guitar(out, hz, note) {
    const period = RATE / hz - 0.5
    const n = Math.floor(period - 0.1)
    const f = period - n
    const tune = (1 - f) / (1 + f)
    const next = noise(note + 40)
    const loop = new Float32Array(n)
    // Softened twice for the flesh of a thumb, and combed for where it plucks: a fifth of the way along.
    let a = 0, b = 0, mean = 0
    const k = 0.36
    for (let i = -64; i < n; i++) {
      a += (next() - a) * k
      b += (a - b) * k
      if (i >= 0) loop[i] = b
    }
    const from = Math.max(1, Math.round(n / 5))
    const comb = loop.map((x, i) => x - loop[(i + n - from) % n])
    for (const x of comb) mean += x / n
    comb.forEach((x, i) => (loop[i] = x - mean))
    const keep = 10 ** (-3 / (dies(2.2, hz) * hz))
    let last = 0, inWas = 0, outWas = 0
    for (let i = 0, j = 0; i < out.length; i++, j = (j + 1) % n) {
      const x = loop[j]
      out[i] = x
      const dull = keep * 0.5 * (x + last)
      last = x
      outWas = tune * dull + inWas - tune * outWas
      inWas = dull
      loop[j] = outWas
    }
    // The box: two low, wide resonances.
    knock(out, 220, peakOf(out) * 0.5, 0.09, note + 7)
    shape(out, 0.003, 0.35)
  },
  // Hammers with a strip of felt in front: few overtones, two strings not quite agreeing.
  piano(out, hz, note) {
    const t = dies(4.6, hz)
    for (let h = 1; h <= 7; h++) {
      const at = hz * h * Math.sqrt(1 + 0.0004 * h * h)
      const amp = h ** -1.95 * (h === 7 ? 0.4 : 1)
      const long = t / (1 + 0.55 * (h - 1))
      ring(out, at, amp * 0.6, long)
      ring(out, at * 1.0007, amp * 0.4, long * 0.7)
    }
    knock(out, 420, 1.1, 0.07, note + 3)
    shape(out, 0.009, 0.5)
  },
  // An old electric piano played softly: round, with a tine that speaks once at the front and a slow sway.
  keys(out, hz) {
    const t = dies(3.4, hz)
    ring(out, hz, 1, t)
    ring(out, hz * 2.0006, 0.2, t * 0.5)
    ring(out, hz * 3.001, 0.06, t * 0.3)
    ring(out, hz * 7.04, 0.05, 0.12)
    for (let i = 0; i < out.length; i++) out[i] *= 1 + 0.12 * Math.sin((2 * Math.PI * 3.6 * i) / RATE)
    shape(out, 0.007, 0.4)
  },
  // A steel pan played with soft sticks: the octave blooms a moment after the note does.
  pan(out, hz, note) {
    const t = dies(1.7, hz)
    ring(out, hz, 1, t)
    ring(out, hz * 2.002, 0.42, t * 0.7)
    ring(out, hz * 2.012, 0.16, t * 0.5)
    ring(out, hz * 3.01, 0.14, t * 0.4)
    ring(out, hz * 4.03, 0.07, t * 0.25)
    for (let i = 0; i < out.length && i < 0.05 * RATE; i++) out[i] *= 0.72 + (0.28 * i) / (0.05 * RATE)
    knock(out, 1100, 0.6, 0.03, note + 51)
    shape(out, 0.004, 0.3)
  },
  // The flat of a hand on a skin: the pitch falls as it lands.
  drum(out, _hz, note) {
    let phase = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE
      phase += (2 * Math.PI * (132 + 70 * Math.exp(-t / 0.022))) / RATE
      out[i] = (Math.sin(phase) + 0.25 * Math.sin(phase * 1.59)) * 10 ** ((-3 * t) / 0.3)
    }
    knock(out, 900, 0.8, 0.03, note + 61)
    shape(out, 0.003, 0.1)
  },
  // A string pinched and let go: it starts bright, a hair sharp, and is over at once.
  pluck(out, hz, note) {
    const t = dies(0.8, hz)
    for (let h = 1; h <= 8; h++) {
      const amp = (Math.abs(Math.sin(Math.PI * h * 0.22)) / h ** 1.25) * 1.5
      ring(out, hz * h * (1 + 0.00012 * h * h), amp, t / (1 + 0.42 * (h - 1)))
    }
    knock(out, 520, 1, 0.045, note + 29)
    shape(out, 0.003, 0.15)
  },
  // Breath over a hole, a touch flat at first, wavering once it has settled.
  whistle(out, hz, note) {
    const next = noise(note + 90)
    const k = 1 - Math.exp((-2 * Math.PI * hz * 1.6) / RATE)
    const turn = (2 * Math.PI) / RATE
    let phase = 0, a = 0, b = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE
      const settle = Math.min(1, t / 0.45)
      const cents = -18 * Math.exp(-t / 0.045) + 9 * settle * settle * Math.sin(2 * Math.PI * 4.9 * t)
      phase += turn * hz * (1 + cents / 1731)
      a += (next() - a) * k
      b += (a - b) * k
      out[i] = Math.sin(phase) + 0.1 * Math.sin(2 * phase) + 0.05 * Math.sin(3 * phase) + (a - b) * 0.09
      out[i] *= 0.86 + 0.14 * settle
    }
    shape(out, 0.05, TAIL.whistle!)
  },
  // Thin glass, tapped with a fingernail.
  bell(out, hz) {
    const t = dies(5, hz)
    ring(out, hz, 0.8, t)
    ring(out, hz * 1.0016, 0.5, t * 0.8)
    ring(out, hz * 2.001, 0.16, t * 0.45)
    ring(out, hz * 4.02, 0.05, 0.3)
    shape(out, 0.006, 0.6)
  },
  // Three slow bows, a hair apart.
  pad(out, hz, note) {
    const next = noise(note + 11)
    const turn = (2 * Math.PI * hz) / RATE
    for (const cents of [-5, 0.7, 6]) {
      for (let h = 1; h <= 5; h++) {
        const w = turn * h * 2 ** (cents / 1200)
        const start = next() * Math.PI
        const a = 2 * Math.cos(w)
        const amp = h ** -1.8 / 3
        let y1 = amp * Math.sin(start - w), y2 = amp * Math.sin(start - 2 * w)
        for (let i = 0; i < out.length; i++) {
          const y = a * y1 - y2
          out[i] += y
          y2 = y1
          y1 = y
        }
      }
    }
    shape(out, 0.9, TAIL.pad!)
  },
  // Round, with enough above it to be heard on a phone.
  bass(out, hz, note) {
    ring(out, hz, 1, 1.7)
    ring(out, hz * 2, 0.55, 1.1)
    ring(out, hz * 3, 0.2, 0.7)
    ring(out, hz * 4, 0.07, 0.4)
    knock(out, 300, 0.5, 0.05, note)
    shape(out, 0.012, 0.3)
  },
  // A wind-up toy: hollow, short, and cheerful about it.
  toy(out, hz) {
    ring(out, hz, 1, 0.55)
    ring(out, hz * 3, 0.16, 0.3)
    ring(out, hz * 5, 0.05, 0.16)
    shape(out, 0.004, 0.12)
  },
  // Sand in a paper cup.
  shaker(out, _hz, note) {
    const next = noise(note)
    const k = 1 - Math.exp((-2 * Math.PI * 5200) / RATE)
    const low = 1 - Math.exp((-2 * Math.PI * 2400) / RATE)
    let a = 0, b = 0
    for (let i = 0; i < out.length; i++) {
      a += (next() - a) * k
      b += (a - b) * low
      out[i] = a - b
    }
    shape(out, 0.035, 0.09)
  },
  // Two fingers on a wooden box.
  tap(out, _hz, note) {
    ring(out, 196, 1, 0.16)
    ring(out, 392, 0.4, 0.1)
    ring(out, 610, 0.16, 0.06)
    knock(out, 1200, 0.9, 0.04, note)
    shape(out, 0.003, 0.08)
  },
}

/** Seconds of sound for a note asked to last `held` seconds. */
export const soundsFor = (voice: Voice, held: number) => (HELD.has(voice) ? held + TAIL[voice]! : RING[voice]!)

/** One note, its loudest sample at 1. */
export function drawNote(voice: Voice, note: number, held = 1): Samples {
  const out = new Float32Array(Math.ceil(soundsFor(voice, held) * RATE))
  DRAW[voice](out, hzOf(note), note)
  const peak = peakOf(out) || 1
  for (let i = 0; i < out.length; i++) out[i] /= peak
  return out
}

/**
 * The air over a wide, open place, as [left, right], for a convolver. It has to
 * be drawn at the context's own rate. High notes die in it first.
 */
export function drawRoom(rate: number, seconds = 2.8): [Samples, Samples] {
  const side = (seed: number) => {
    const next = noise(seed)
    const out = new Float32Array(Math.ceil(seconds * rate))
    let a = 0, b = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      const k = 1 - Math.exp((-2 * Math.PI * (700 + 4200 * Math.exp(-t * 3.2))) / rate)
      a += (next() - a) * k
      b += (a - b) * k
      out[i] = b * Math.min(1, t / 0.03) * 10 ** ((-3 * t) / seconds)
    }
    return out
  }
  return [side(21), side(22)]
}
