/**
 * Every sound on the island, written as a short score and turned into samples
 * by plain arithmetic. No audio files, and no WebAudio in here either: the same
 * numbers come out in a browser and in a unit test, so loudness, length and
 * brightness are measured rather than hoped for.
 *
 * The hand: soft attacks, warm mid tones, short tails. Nothing buzzes, nothing
 * plays a tune. All original (D11).
 */
import type { SoundId } from "@/lib/sound"
import { FOLK_VOICES } from "./folk/voices"

/* ------------------------------------------------------------ the notation */

/** What a struck thing is made of: [pitch ratio, loudness, how much faster it dies]. */
const BODY = {
  pure: [[1, 1, 1]],
  soft: [[1, 1, 1], [2, 0.14, 1.6]],
  wood: [[1, 1, 1], [3.9, 0.16, 4]],
  bell: [[1, 1, 1], [2.01, 0.3, 1.5], [3.02, 0.12, 2.4]],
} as const

type Shape = {
  /** Start and length, in seconds. */
  at: number
  len: number
  amp: number
  /** Seconds to swell in. */
  attack?: number
  /** How it dies: 3 is a pluck, under 1 holds on. It always ends at exactly zero. */
  fade?: number
}
type Tone = Shape & {
  /** Pitch in Hz, or a slide from one to another. */
  hz: number | readonly [from: number, to: number]
  body?: keyof typeof BODY
  /** Wavers this many times a second, by about a quarter tone. */
  wobble?: number
}
type Air = Shape & {
  /** Noise between these two pitches. */
  air: readonly [low: number, high: number]
}
export type Layer = Tone | Air
export type Score = readonly Layer[]

/** The same layer, several times over. */
const each = <T,>(items: readonly T[], make: (item: T, i: number) => Layer): Layer[] => items.map(make)

/* ------------------------------------------------------------ the scores */

/** One or more takes of each sound. Steps have four, so a walk never sounds like a loop. */
export const SCORES: Record<SoundId, readonly Score[]> = {
  "voice:pim": FOLK_VOICES.pim,
  "voice:mags": FOLK_VOICES.mags,
  "voice:otto": FOLK_VOICES.otto,
  // Blades brushing a boot, over a soft heel.
  "step:grass": [0, 1, 2, 3].map((i) => [
    { at: 0, len: 0.09 + i * 0.008, amp: 0.7, air: [500, 2300 + i * 180], attack: 0.012 },
    { at: 0.034 + i * 0.004, len: 0.07, amp: 0.4, air: [900, 3000], attack: 0.015 },
    { at: 0, len: 0.08, amp: 0.5, hz: [270 - i * 12, 190] },
  ]),
  // Longer and paler: grains pushed aside, then settling.
  "step:sand": [0, 1, 2, 3].map((i) => [
    { at: 0, len: 0.14 + i * 0.01, amp: 1, air: [700, 2300 + i * 120], attack: 0.03, fade: 2 },
    { at: 0.07 + i * 0.006, len: 0.09, amp: 0.4, air: [1000, 2900], attack: 0.02 },
    { at: 0, len: 0.07, amp: 0.3, hz: [250, 180] },
  ]),
  // A dry little tock.
  "step:rock": [0, 1, 2, 3].map((i) => [
    { at: 0, len: 0.06, amp: 0.8, hz: [430 + i * 24, 330], body: "wood", attack: 0.003 },
    { at: 0, len: 0.04, amp: 0.35, air: [900, 3000], attack: 0.003 },
    { at: 0.03 + i * 0.005, len: 0.05, amp: 0.18, air: [1400, 3600], attack: 0.006 },
  ]),
  // A shin through shallow water: a push, then what drips off it.
  "step:water": [0, 1, 2, 3].map((i) => [
    { at: 0, len: 0.15, amp: 0.8, air: [380, 1500 + i * 130], attack: 0.03, fade: 1.8 },
    { at: 0.05 + i * 0.008, len: 0.08, amp: 0.45, hz: [420 + i * 60, 760 + i * 70], attack: 0.01, fade: 2 },
    { at: 0.11, len: 0.06, amp: 0.25, hz: [900 + i * 90, 1250 + i * 90], attack: 0.008, fade: 2 },
  ]),
  // A round plop, the water it throws up, and the last drops coming down.
  splash: [[
    { at: 0, len: 0.2, amp: 0.8, hz: [460, 250], attack: 0.006 },
    { at: 0.01, len: 0.5, amp: 0.8, air: [420, 2400], attack: 0.03, fade: 2.2 },
    ...each([0.2, 0.29, 0.35, 0.46, 0.58], (at, i) => ({ at, len: 0.07, amp: 0.26 - i * 0.03, hz: [780 + ((i * 310) % 520), 1150 + ((i * 310) % 520)] as const, attack: 0.008, fade: 2 })),
  ]],
  // Thin plastic, full of air: a hollow bonk that wobbles.
  ball: [[
    { at: 0, len: 0.2, amp: 1, hz: [430, 300], body: "soft", attack: 0.004, fade: 2.4, wobble: 26 },
    { at: 0, len: 0.05, amp: 0.3, air: [700, 2400], attack: 0.003 },
  ]],
  // A coil let go: a boing that slides up, and the pad settling after it.
  spring: [[
    { at: 0, len: 0.34, amp: 1, hz: [230, 760], body: "soft", attack: 0.004, fade: 1.8, wobble: 19 },
    { at: 0, len: 0.06, amp: 0.4, air: [500, 1900], attack: 0.003 },
    { at: 0.2, len: 0.22, amp: 0.22, hz: [310, 260], body: "soft", attack: 0.01, wobble: 14 },
  ]],
  // Cloth filling with air, and the snap as it is full.
  glide: [[
    { at: 0, len: 0.42, amp: 0.9, air: [320, 1700], attack: 0.12, fade: 1.6 },
    { at: 0.13, len: 0.06, amp: 0.7, air: [900, 3200], attack: 0.004 },
  ]],
  // Two glassy notes, the second a fifth up.
  spark: [[
    { at: 0, len: 0.16, amp: 0.8, hz: [988, 988], attack: 0.004, fade: 2.2 },
    { at: 0.07, len: 0.42, amp: 1, hz: [1480, 1480], attack: 0.004, fade: 2.6 },
    { at: 0.07, len: 0.3, amp: 0.2, hz: [2960, 2960], attack: 0.004, fade: 2.8 },
  ]],
  land: [[
    { at: 0, len: 0.24, amp: 0.9, hz: [380, 190], attack: 0.006 },
    { at: 0, len: 0.32, amp: 0.6, air: [350, 1900], attack: 0.02 },
    { at: 0.14, len: 0.2, amp: 0.2, air: [900, 2800], attack: 0.05 },
  ]],

  // Three small birds, each with its own way of putting it.
  bird: [
    [
      { at: 0, len: 0.11, amp: 0.9, hz: [2500, 3000], attack: 0.02, fade: 1.4 },
      { at: 0.17, len: 0.09, amp: 0.7, hz: [2850, 2400], attack: 0.02, fade: 1.4 },
      { at: 0.31, len: 0.15, amp: 1, hz: [2600, 3150], attack: 0.03, fade: 1.6, wobble: 24 },
    ],
    each([0, 0.1, 0.2, 0.3, 0.41], (at, i) => ({ at, len: 0.07, amp: 1 - i * 0.14, hz: [3300 - i * 90, 2750 - i * 90], attack: 0.015, fade: 1.5 })),
    [
      { at: 0, len: 0.3, amp: 1, hz: [2200, 2360], attack: 0.07, fade: 1.2, wobble: 13 },
      { at: 0.42, len: 0.22, amp: 0.75, hz: [2750, 2300], attack: 0.05, fade: 1.4 },
    ],
  ],

  // A sheet folds open from its edge, and rests. Then it folds away.
  "card-open": [[
    { at: 0, len: 0.24, amp: 0.8, air: [700, 2700], attack: 0.07, fade: 1.6 },
    { at: 0.27, len: 0.1, amp: 0.4, air: [500, 1500], attack: 0.01 },
    { at: 0.27, len: 0.09, amp: 0.35, hz: [230, 180] },
  ]],
  "card-close": [[{ at: 0, len: 0.2, amp: 1, air: [600, 2200], attack: 0.03, fade: 1.8 }]],
  "arcade-out": [[
    { at: 0.1, len: 0.4, amp: 0.7, air: [400, 1600], attack: 0.12, fade: 1.4 },
    { at: 0.46, len: 0.1, amp: 0.45, hz: [200, 160], body: "wood", attack: 0.004 },
  ]],
  // Sheets slide over the page one after another, and lie down with a soft pat.
  "to-website": [[
    ...each([0, 0.065, 0.13, 0.195, 0.26, 0.325], (at, i) => ({ at, len: 0.1, amp: 0.5 + 0.06 * i, air: [1140 - i * 90, 3020 - i * 170], attack: 0.018, fade: 2 })),
    { at: 0.1, len: 0.5, amp: 0.7, air: [500, 2300], attack: 0.2, fade: 1.5 },
    { at: 0.42, len: 0.12, amp: 0.4, hz: [210, 160] },
  ]],
  "to-world": [[
    ...each([0, 0.065, 0.13, 0.195, 0.26, 0.325], (at, i) => ({ at, len: 0.1, amp: 0.5 + 0.06 * i, air: [600 + i * 90, 2000 + i * 170], attack: 0.018, fade: 2 })),
    { at: 0.1, len: 0.5, amp: 0.7, air: [500, 2300], attack: 0.2, fade: 1.5 },
  ]],

  // Paper lifting off its nail in the wind.
  "beat:pole": [
    each([0, 0.1, 0.19, 0.27, 0.38, 0.5], (at, i) => ({ at, len: 0.12 + i * 0.012, amp: 1 - i * 0.13, air: [500 + (i % 2) * 200, 2300 - i * 120], attack: 0.025, fade: 2 })),
  ],
  // The head shuttles across, the sheet rises, and pops free as it does on screen (at 70% of 1.1 s).
  "beat:printer": [[
    ...each([0, 0.15, 0.3, 0.45, 0.6], (at, i) => ({ at, len: 0.13, amp: 0.4, hz: i % 2 ? [262, 294] : [294, 262], body: "soft", attack: 0.03, fade: 0.8, wobble: 28 })),
    ...each([0, 0.15, 0.3, 0.45, 0.6], (at) => ({ at, len: 0.12, amp: 0.26, air: [700, 2200], attack: 0.03, fade: 1 })),
    { at: 0.77, len: 0.2, amp: 1, hz: [390, 660], body: "soft", attack: 0.006 },
  ]],
  // The lid drops, the letter hops.
  "beat:mailbox": [[
    { at: 0, len: 0.1, amp: 0.9, hz: [520, 430], body: "wood", attack: 0.003 },
    { at: 0, len: 0.06, amp: 0.3, air: [800, 2800], attack: 0.003 },
    { at: 0.16, len: 0.2, amp: 0.65, hz: [400, 740], attack: 0.03, fade: 1.6 },
    { at: 0.46, len: 0.14, amp: 0.4, hz: [700, 520], attack: 0.02, fade: 2 },
  ]],
  // A knock of wood, a breath of warm air, and the room lights up.
  "beat:house": [[
    { at: 0, len: 0.12, amp: 0.9, hz: [240, 200], body: "wood", attack: 0.004 },
    { at: 0.03, len: 0.4, amp: 0.4, air: [300, 1300], attack: 0.14, fade: 1.6 },
    { at: 0.2, len: 0.7, amp: 0.55, hz: 294, body: "soft", attack: 0.05 },
    { at: 0.26, len: 0.66, amp: 0.42, hz: 370, body: "soft", attack: 0.05 },
  ]],
  // Leaves: many small brushes, thinning out as they fall.
  "beat:tree": [
    each([0, 0.06, 0.11, 0.17, 0.22, 0.3, 0.36, 0.45, 0.56, 0.7], (at, i) => ({ at, len: 0.13, amp: 1 - i * 0.085, air: [550 + ((i * 370) % 600), 1900 + ((i * 530) % 900)], attack: 0.03, fade: 1.8 })),
  ],
  // The bud pops.
  "beat:cactus": [[
    { at: 0, len: 0.12, amp: 1, hz: [270, 620], attack: 0.006, fade: 1.8 },
    { at: 0.13, len: 0.3, amp: 0.4, hz: 880, body: "wood", attack: 0.006 },
    { at: 0.24, len: 0.34, amp: 0.3, hz: 740, body: "wood", attack: 0.006 },
  ]],
  // Blades going round: air, chopped, faster and then slower.
  "beat:windmill": [
    each([0, 0.13, 0.24, 0.33, 0.42, 0.53, 0.67], (at, i) => ({ at, len: 0.18, amp: 0.55 + 0.45 * Math.sin(((i + 1) / 8) * Math.PI), air: [280, 900 + Math.sin(((i + 1) / 8) * Math.PI) * 700], attack: 0.07, fade: 1.6 })),
  ],
  // One low bell, far off, with mist around it.
  "beat:lighthouse": [[
    { at: 0, len: 1.15, amp: 1, hz: 330, body: "bell", attack: 0.02 },
    { at: 0, len: 0.9, amp: 0.22, air: [300, 1100], attack: 0.3, fade: 1.6 },
  ]],
  // The door slides. The bulbs that follow are in the music's key.
  "beat:arcade": [[
    { at: 0, len: 0.4, amp: 0.7, air: [450, 1900], attack: 0.12, fade: 1.3 },
    { at: 0.32, len: 0.1, amp: 0.5, hz: [220, 170], body: "wood", attack: 0.004 },
  ]],
  // Paper climbs over its rod, tooth by tooth, and the stool takes a weight.
  "beat:piano": [[
    ...each([0, 0.08, 0.16, 0.24, 0.32], (at, i) => ({ at, len: 0.1, amp: 0.5 + i * 0.06, air: [600 + i * 70, 2100 + i * 120], attack: 0.02, fade: 1.8 })),
    ...each([0.04, 0.12, 0.2, 0.28], (at, i) => ({ at, len: 0.05, amp: 0.22, hz: [420 + i * 20, 380], body: "wood", attack: 0.003 }) as const),
    { at: 0.46, len: 0.14, amp: 0.6, hz: [250, 200], body: "wood", attack: 0.005 },
  ]],
  // Teeth of a ratchet, then the weight comes to rest.
  "beat:lever": [[
    ...each([0, 0.09, 0.17, 0.24], (at, i) => ({ at, len: 0.06, amp: 0.4 + i * 0.08, hz: [360 - i * 16, 290], body: "wood", attack: 0.003 }) as const),
    ...each([0, 0.09, 0.17, 0.24], (at) => ({ at, len: 0.03, amp: 0.14, air: [900, 2800], attack: 0.003 })),
    { at: 0.34, len: 0.34, amp: 1, hz: [350, 240], body: "wood", attack: 0.005 },
    { at: 0.34, len: 0.24, amp: 0.3, air: [300, 1200], attack: 0.02 },
  ]],
  "lever-stop": [[
    { at: 0, len: 0.07, amp: 1, hz: [390, 340], body: "wood", attack: 0.003 },
    { at: 0, len: 0.025, amp: 0.2, air: [900, 2800], attack: 0.003 },
  ]],
  // "Oh? Hello."
  "beat:gardener": [[
    { at: 0, len: 0.16, amp: 0.8, hz: [440, 590], body: "soft", attack: 0.02, fade: 1.2, wobble: 18 },
    { at: 0.24, len: 0.12, amp: 0.7, hz: [660, 620], body: "soft", attack: 0.02, fade: 1.2 },
    { at: 0.4, len: 0.28, amp: 0.9, hz: [540, 460], body: "soft", attack: 0.03, fade: 1.6, wobble: 14 },
  ]],
  // Drops on leaves, each its own size.
  "gardener-water": [[
    { at: 0, len: 1.25, amp: 0.4, air: [1100, 3400], attack: 0.25, fade: 0.9 },
    ...each([0.06, 0.17, 0.25, 0.39, 0.46, 0.6, 0.71, 0.8, 0.94, 1.03, 1.16], (at, i) => {
      const hz = 820 + ((i * 437) % 760)
      return { at, len: 0.06, amp: 0.55 + ((i * 3) % 4) * 0.12, hz: [hz, hz * 1.45], attack: 0.006, fade: 2 }
    }),
  ]],

  // Off it flies.
  "gate-send": [[
    { at: 0, len: 0.34, amp: 1, air: [400, 1700], attack: 0.16, fade: 1.3 },
    { at: 0, len: 0.3, amp: 0.35, hz: [290, 520], attack: 0.1, fade: 1.2 },
  ]],
  // Through: two warm bars, close together.
  "gate-pass": [[
    { at: 0, len: 0.3, amp: 0.8, hz: 392, body: "wood", attack: 0.005 },
    { at: 0.09, len: 0.5, amp: 1, hz: 494, body: "wood", attack: 0.005 },
  ]],
  // Bounced: rubber, not a buzzer. Being told no should make you smile.
  "gate-bounce": [[
    { at: 0, len: 0.24, amp: 1, hz: [360, 230], body: "soft", attack: 0.005, fade: 2, wobble: 22 },
    { at: 0.21, len: 0.17, amp: 0.55, hz: [330, 240], body: "soft", attack: 0.008, fade: 2, wobble: 22 },
    { at: 0.36, len: 0.12, amp: 0.28, hz: [310, 250], body: "soft", attack: 0.008, fade: 2 },
  ]],
}

/* ------------------------------------------------------------ from score to samples */

/** White noise that is the same every time (a plain LCG: quick, and its flaws can't be heard here). */
function noise(seed: number) {
  let s = (seed * 2654435761 + 1013904223) >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2147483648 - 1
  }
}

/** How much of the way a one-pole filter moves toward its input each sample. */
const pole = (hz: number, rate: number) => 1 - Math.exp((-2 * Math.PI * Math.min(hz, rate * 0.45)) / rate)

const isAir = (l: Layer): l is Air => "air" in l

/** 0 to 1 and back to 0 over the layer, smooth at the start and exactly 0 at both ends. */
function envelope(t: number, { len, attack = 0.005, fade = 3 }: Shape) {
  if (t <= 0 || t >= len) return 0
  if (t < attack) return 0.5 - 0.5 * Math.cos((Math.PI * t) / attack)
  return (1 - (t - attack) / (len - attack)) ** fade
}

/** Loudest sample. */
export function peakOf(samples: Float32Array) {
  let peak = 0
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]))
  return peak
}

function scale(samples: Float32Array, by: number) {
  for (let i = 0; i < samples.length; i++) samples[i] *= by
  return samples
}

function drawTone(l: Tone, rate: number) {
  const out = new Float32Array(Math.ceil(l.len * rate))
  const [from, to] = typeof l.hz === "number" ? [l.hz, l.hz] : l.hz
  for (const [ratio, loud, quicker] of BODY[l.body ?? "pure"]) {
    let turn = 0
    let pitch = (from * ratio) / rate
    const slide = (to / from) ** (1 / out.length)
    const shape = { ...l, fade: (l.fade ?? 3) * quicker }
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      const waver = l.wobble ? 1 + 0.015 * Math.sin(2 * Math.PI * l.wobble * t) : 1
      turn += pitch * waver
      pitch *= slide
      out[i] += Math.sin(2 * Math.PI * turn) * loud * envelope(t, shape)
    }
  }
  return out
}

function drawAir(l: Air, rate: number, seed: number) {
  const out = new Float32Array(Math.ceil(l.len * rate))
  const next = noise(seed)
  const kLow = pole(l.air[0], rate)
  const kHigh = pole(l.air[1], rate)
  let a = 0, b = 0, c = 0, d = 0
  for (let i = 0; i < out.length; i++) {
    // Two gentle poles off the top, two off the bottom.
    a += (next() - a) * kHigh
    b += (a - b) * kHigh
    c += (b - c) * kLow
    d += (b - c - d) * kLow
    out[i] = (b - c - d) * envelope(i / rate, l)
  }
  return scale(out, 1 / (peakOf(out) || 1))
}

/** Samples a second. Nothing here reaches past 10 kHz, so this is plenty, costs a phone half the work, and sounds the same on every device. */
export const RATE = 24000

/** Seconds a score lasts. */
export const lengthOf = (score: Score) => Math.max(...score.map((l) => l.at + l.len))

/** A score as samples, its loudest at exactly 1. */
export function render(score: Score, rate = RATE): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.ceil(lengthOf(score) * rate) + 1)
  score.forEach((l, i) => {
    const part = isAir(l) ? drawAir(l, rate, i + 1) : drawTone(l, rate)
    const start = Math.round(l.at * rate)
    for (let j = 0; j < part.length && start + j < out.length; j++) out[start + j] += part[j] * l.amp
  })
  scale(out, 1 / (peakOf(out) || 1))
  return out
}

/* ------------------------------------------------------------ the two that go on for ever */

export const WAVES_SECONDS = 19
/** When each wave breaks, how big it is, and where it lands from left (-1) to right (1). Uneven, so the loop doesn't tick. */
const WAVES = [
  { at: 3.1, size: 0.8, side: -0.35 },
  { at: 8.9, size: 1, side: 0.3 },
  { at: 15.2, size: 0.65, side: 0.05 },
]

/** One wave: it gathers for 2.6 s, breaks, and drains for 5. Both ends meet at 0. */
function swell(since: number) {
  if (since < -2.6 || since > 5) return 0
  return since < 0 ? (0.5 + 0.5 * Math.cos((Math.PI * since) / 2.6)) ** 1.6 : (1 - since / 5) ** 2.2
}

/**
 * Soft surf in stereo, as [left, right]. The noise and the swells both repeat
 * after exactly WAVES_SECONDS, and the filters get a run-up, so the end runs
 * into the start with no seam.
 */
export function renderWaves(rate = RATE): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const n = WAVES_SECONDS * rate
  const runUp = rate >> 1
  // The swell moves slowly, so it is worked out every 64 samples.
  const channel = (side: -1 | 1) => {
    const out = new Float32Array(n)
    const table = new Float32Array(n)
    const next = noise(side + 5)
    for (let i = 0; i < n; i++) table[i] = next()
    const kLow = pole(260, rate)
    let a = 0, b = 0, c = 0, d = 0, level = 0, k = 0
    for (let i = -runUp; i < n; i++) {
      if (i === -runUp || (i & 63) === 0) {
        const t = (((i + n) % n) / n) * WAVES_SECONDS
        let water = 0
        for (const w of WAVES) {
          const since = ((t - w.at + WAVES_SECONDS * 1.5) % WAVES_SECONDS) - WAVES_SECONDS / 2
          water += swell(since) * w.size * (1 + side * w.side * 0.5)
        }
        level = 0.16 + water
        // A breaking wave is brighter than the sea behind it.
        k = pole(650 + 1900 * Math.min(1, water), rate)
      }
      a += (table[(i + n) % n] - a) * k
      b += (a - b) * k
      c += (b - c) * kLow
      d += (b - c - d) * kLow
      if (i >= 0) out[i] = (b - c - d) * level
    }
    return out
  }
  const pair: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] = [channel(-1), channel(1)]
  const peak = Math.max(peakOf(pair[0]), peakOf(pair[1]))
  pair.forEach((c) => scale(c, 1 / peak))
  return pair
}

/** The pitch the lever's loop is drawn at. Playing it faster or slower makes the others. */
export const LEVER_LOOP_HZ = 330

/** The rewind tone: one second of a soft hum with a slow shimmer. Whole turns only, so it loops with no seam. */
export function renderLever(rate = RATE): Float32Array<ArrayBuffer> {
  const out = new Float32Array(rate)
  const turn = (2 * Math.PI) / rate
  for (let i = 0; i < rate; i++) {
    const w = turn * i
    out[i] =
      Math.sin(w * LEVER_LOOP_HZ) + 0.45 * Math.sin(w * (LEVER_LOOP_HZ + 2)) + 0.22 * Math.sin(w * LEVER_LOOP_HZ * 2) + 0.07 * Math.sin(w * LEVER_LOOP_HZ * 3)
  }
  scale(out, 1 / peakOf(out))
  return out
}
