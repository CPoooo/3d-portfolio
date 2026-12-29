/**
 * The piano's sound, drawn by arithmetic: no recordings (D11). A struck string is a stack of
 * sines, each dying at its own speed, and what makes it a piano is how they are uneven:
 *
 *   - the strings are stiff, so every overtone sits a little sharper than it should
 *   - each note is two or three strings that don't quite agree, so it sways as it fades
 *   - it falls fast, then slowly: the first bloom goes into the wood, what is left rings on
 *   - the wood answers some pitches more than others, and knocks once when the hammer lands
 */
export const RATE = 32000

export type Tone = {
  /** How far up the overtones reach. 1 is an ordinary upright, less is felt in front of the strings. */
  bright: number
  /** The hammer landing, against the note. */
  knock: number
  /** How long notes ring. */
  ring: number
  /** How far apart the strings of one note are, in cents. */
  sway: number
  /** Milliseconds for the hammer to let go. Felt takes longer. */
  soft: number
  /** How much of the room is heard. */
  room: number
}

export const TONES = {
  warm: { bright: 1, knock: 0.8, ring: 1, sway: 0.7, soft: 2.2, room: 0.2 },
  felt: { bright: 0.6, knock: 1.5, ring: 0.85, sway: 0.9, soft: 6, room: 0.26 },
  bright: { bright: 1.75, knock: 0.7, ring: 1.05, sway: 1.1, soft: 1.2, room: 0.15 },
} as const satisfies Record<string, Tone>
export type ToneName = keyof typeof TONES

export const hzOf = (note: number) => 440 * 2 ** ((note - 69) / 12)

type Samples = Float32Array<ArrayBuffer>
export type Stereo = [Samples, Samples]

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

/** One dying sine, until nobody could hear it. */
function ring([left, right]: Stereo, hz: number, amp: number, fall: number, toLeft: number, toRight: number) {
  const r = Math.exp(-fall / RATE)
  const w = (2 * Math.PI * hz) / RATE
  const a = 2 * r * Math.cos(w)
  const b = r * r
  const end = Math.min(left.length, Math.ceil((Math.log(Math.abs(amp) / 2e-5) / fall) * RATE))
  let y1 = (-amp * Math.sin(w)) / r
  let y2 = (-amp * Math.sin(2 * w)) / b
  for (let i = 0; i < end; i++) {
    const y = a * y1 - b * y2
    left[i] += y * toLeft
    right[i] += y * toRight
    y2 = y1
    y1 = y
  }
}

/** How stiff a string is (Rauhala and Välimäki's fit): thick bass strings and short treble ones the most. */
const stiffness = (note: number) => Math.exp(0.0926 * note - 13.64) + Math.exp(-0.0847 * note - 3.73)

/** The soundboard: poor at the very bottom, and uneven everywhere else. The same board for every note. */
function board(hz: number) {
  const x = Math.log2(hz / 55)
  const uneven = 1.7 * Math.sin(x * 5.1 + 0.6) + 1.3 * Math.sin(x * 11.7 + 2.1) + 1 * Math.sin(x * 23.9 + 4)
  return ((hz * hz) / (hz * hz + 85 * 85)) * 10 ** (uneven / 20)
}

/** Seconds a note is drawn for. */
export const lengthOf = (note: number) => 7.5 * 2 ** (-Math.max(0, note - 48) / 22)

/** Where the case knocks when a hammer lands: pitch, strength, and seconds until it is gone. */
const KNOCKS = [[92, 1, 0.2], [147, 0.8, 0.16], [233, 0.6, 0.12], [371, 0.4, 0.09], [587, 0.22, 0.06], [940, 0.12, 0.04]] as const

/** One note, struck firmly. A softer one is this through a filter, which is also what a softer hammer does. */
export function drawNote(note: number, tone: Tone): Stereo {
  const n = Math.ceil(lengthOf(note) * RATE)
  const out: Stereo = [new Float32Array(n), new Float32Array(n)]
  // Tuners stretch the ends of a piano a little, because of the stiffness.
  const f0 = hzOf(note + 0.0000016 * (note - 60) ** 3)
  const stiff = stiffness(note)
  const reach = (380 + 0.4 * f0) * tone.bright
  const falls = (0.8 * (f0 / 261) ** 0.72) / tone.ring
  const apart = 2 ** (tone.sway / 1200)
  // Low notes come from the left, as they do from the stool.
  const side = Math.max(-0.42, Math.min(0.42, (note - 62) / 60))
  const lean = noise(note + 5)
  for (let h = 1; h <= 44; h++) {
    const hz = f0 * h * Math.sqrt((1 + stiff * h * h) / (1 + stiff))
    if (hz > 10500) break
    const strike = 0.12 + 0.88 * Math.abs(Math.sin(Math.PI * h * 0.121))
    const amp = strike * Math.exp(-(((hz - f0) / reach) ** 0.88)) * board(hz) * (1 + 0.18 * lean())
    if (amp < 2e-4) continue
    const fall = falls + (0.95 * ((hz / 1000) ** 1.15 - (f0 / 1000) ** 1.15)) / tone.ring
    ring(out, hz / apart, amp * 0.5, fall, 0.86 - side, 0.42 - side * 0.4)
    ring(out, hz * apart, amp * 0.42, fall * 1.12, 0.42 - side * 0.4, 0.86 + side * 0.3)
    ring(out, hz * (1 + 0.00012 * lean()), amp * 0.17, fall * 0.27, 0.7 - side * 0.6, 0.7 + side * 0.6)
  }
  // Every note as loud as the last, going by its first third of a second. Then it eases off toward the top.
  let sum = 1e-9
  const heard = Math.min(n, Math.round(0.35 * RATE))
  for (let i = 0; i < heard; i++) sum += out[0][i] ** 2 + out[1][i] ** 2
  const level = (0.13 * 2 ** (-(note - 48) / 60)) / Math.sqrt(sum / heard / 2)
  for (const channel of out) for (let i = 0; i < n; i++) channel[i] *= level

  // The hammer: the case knocks, and there is a breath of felt.
  const high = Math.max(0, (note - 48) / 48)
  for (const [hz, amp, gone] of KNOCKS) ring(out, hz * (1 + 0.03 * lean()), amp * tone.knock * (0.02 + 0.018 * high), 6.9 / gone, 0.8, 0.8)
  const breath = noise(note + 90)
  const k = 1 - Math.exp((-2 * Math.PI * (900 + 1500 * tone.bright)) / RATE)
  let a = 0
  let b = 0
  for (let i = 0; i < 0.03 * RATE; i++) {
    a += (breath() - a) * k
    b += (a - b) * k
    const puff = b * tone.knock * 0.05 * Math.exp(-i / (0.005 * RATE))
    out[0][i] += puff
    out[1][i] += puff
  }
  const attack = Math.round((tone.soft / 1000) * RATE)
  const tail = Math.round(0.4 * RATE)
  for (const channel of out) {
    for (let i = 0; i < attack; i++) channel[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / attack)
    for (let i = 0; i < tail; i++) channel[n - 1 - i] *= i / tail
  }
  return out
}

/** A small wooden room, for a convolver, at the context's own rate. */
export function drawRoom(rate: number, seconds = 1.5): Stereo {
  const side = (seed: number) => {
    const next = noise(seed)
    const out = new Float32Array(Math.ceil(seconds * rate))
    let a = 0
    let b = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      const k = 1 - Math.exp((-2 * Math.PI * (500 + 3800 * Math.exp(-t * 5))) / rate)
      a += (next() - a) * k
      b += (a - b) * k
      out[i] = b * Math.min(1, t / 0.006) * 10 ** ((-3 * t) / seconds)
    }
    return out
  }
  return [side(31), side(32)]
}
