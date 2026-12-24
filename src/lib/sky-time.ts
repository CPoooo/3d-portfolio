/**
 * What part of the day it is. Pure: no three.js, no React, and never a location.
 * Sunrise really depends on where you are and the season, and asking for that
 * would need a permission, so every visitor's clock gets the same gentle day:
 * light by eight, sunset around half past six.
 *
 * The colours of each phase live with the world (components/world/sky/looks.ts).
 */

export const PHASES = ["night", "dawn", "day", "dusk"] as const
export type Phase = (typeof PHASES)[number]

/**
 * The day as one turn of a wheel, 0 to 1 and round again: 0 is noon, 0.25
 * sunset, 0.5 midnight, 0.75 sunrise. Everything that changes with the hour
 * reads this one number (time-of-day.ts), wherever it comes from.
 *
 * Each phase holds for a while, given on the clock (`from` and `to`, in hours)
 * and on the wheel. Between two holds the sky blends. The wheel shares its turn
 * out evenly, so something always changes under a finger. The clock doesn't:
 * the plain day lasts from eight to five.
 */
export const HOLDS: readonly { phase: Phase; from: number; to: number; turn: readonly [from: number, to: number] }[] = [
  { phase: "night", from: 20.25, to: 4.75, turn: [0.46, 0.54] },
  { phase: "dawn", from: 6.25, to: 6.75, turn: [0.735, 0.765] },
  { phase: "day", from: 8, to: 17, turn: [0.97, 0.03] },
  { phase: "dusk", from: 18.25, to: 19, turn: [0.235, 0.265] },
]

/** The hour on the visitor's clock as a decimal: half past six in the evening is 18.5. */
export function localHour(now: Date) {
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
}

/** Any number, wrapped onto 0 up to `size`. */
const wrap = (n: number, size: number) => ((n % size) + size) % size

/** Any number of turns, forwards or back, as a place on the wheel. */
export const wrapTurn = (turn: number) => wrap(turn, 1)

/**
 * The stretch that `at` falls in: the hold that started last, and how far past its
 * start. Looking for the nearest start, not for a stretch that contains `at`, leaves
 * no crack between two stretches for a rounding error to fall through.
 */
function stretch(at: number, size: number, start: (hold: (typeof HOLDS)[number]) => number) {
  const past = HOLDS.map((hold) => wrap(at - start(hold), size))
  const i = past.indexOf(Math.min(...past))
  return { hold: HOLDS[i], next: HOLDS[(i + 1) % HOLDS.length], past: past[i] }
}

/** Where the wheel stands at an hour on the clock. */
export function turnAt(hour: number) {
  // A broken clock gets the default look, never a black screen.
  if (!Number.isFinite(hour)) return 0
  const { hold, next, past } = stretch(hour, 24, (h) => h.from)
  const held = wrap(hold.to - hold.from, 24)
  const [from, to] = hold.turn
  if (past <= held) return wrapTurn(from + (past / held) * wrapTurn(to - from))
  return wrapTurn(to + ((past - held) / wrap(next.from - hold.to, 24)) * wrapTurn(next.turn[0] - to))
}

export type Blend = { from: Phase; to: Phase; t: number }

/** Which two phases the sky is between, and how far along (0..1, eased). While a phase holds, t is 0. */
export function blendAt(turn: number): Blend {
  if (!Number.isFinite(turn)) return { from: "day", to: "day", t: 0 }
  const { hold, next, past } = stretch(turn, 1, (h) => h.turn[0])
  const into = past - wrapTurn(hold.turn[1] - hold.turn[0])
  if (into <= 1e-9) return { from: hold.phase, to: hold.phase, t: 0 }
  const t = Math.min(1, into / wrapTurn(next.turn[0] - hold.turn[1]))
  return { from: hold.phase, to: next.phase, t: t * t * (3 - 2 * t) }
}

/** The one phase nearest this place on the wheel. The still picture shows only whole phases: skyScript has to pick the same one in the page head, and is tested against this. */
export function phaseAt(turn: number): Phase {
  const { from, to, t } = blendAt(turn)
  return t < 0.5 ? from : to
}

/* ------------------------------------------------------------------ colour */

export type Oklch = readonly [lightness: number, chroma: number, hue: number]
type Triple = readonly [number, number, number]

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

function hexToLinear(hex: string): Triple {
  const n = parseInt(hex.slice(1), 16)
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)]
}

function linearToHex(rgb: Triple) {
  const byte = (v: number) =>
    Math.round(fromLinear(Math.min(1, Math.max(0, v))) * 255)
      .toString(16)
      .padStart(2, "0")
  return `#${rgb.map(byte).join("")}`
}

// OKLab (Björn Ottosson). Blending here keeps a sunset clean: orange to blue doesn't pass through mud.
function linearToOklab([r, g, b]: Triple): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToLinear([L, a, b]: Triple): Triple {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

export function oklchToHex([l, c, h]: Oklch) {
  const a = (h * Math.PI) / 180
  return linearToHex(oklabToLinear([l, c * Math.cos(a), c * Math.sin(a)]))
}

/** `a` at t = 0, `b` at t = 1, both returned untouched at the ends. */
export function mixHex(a: string, b: string, t: number) {
  if (t <= 0) return a
  if (t >= 1) return b
  const p = linearToOklab(hexToLinear(a))
  const q = linearToOklab(hexToLinear(b))
  return linearToHex(oklabToLinear([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]))
}

/** WCAG contrast between two colours, 1 to 21. Body text needs 4.5, and the unit tests hold every still sky to it. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = hexToLinear(hex)
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/* --------------------------------------------------------------- direction */

export type Direction = readonly [x: number, y: number, z: number]

/** A unit direction from a compass bearing (0 is straight ahead of the landing view, +90 to the right) and a height above the horizon, in degrees. */
export function direction(bearing: number, elevation: number): Direction {
  const b = (bearing * Math.PI) / 180
  const e = (elevation * Math.PI) / 180
  return [Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e)]
}

/** Turn from one unit direction to another at an even speed, along the shortest arc. */
export function between(a: Direction, b: Direction, t: number): Direction {
  if (t <= 0) return a
  if (t >= 1) return b
  const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])))
  if (angle < 1e-6) return a
  const p = Math.sin((1 - t) * angle) / Math.sin(angle)
  const q = Math.sin(t * angle) / Math.sin(angle)
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]
}

/* ------------------------------------------------------------ before paint */

/** The attribute on <html> that picks the still sky. Missing means day. */
export const SKY_ATTR = "data-sky"

/**
 * A head script that marks the page with the visitor's phase before anything
 * paints, so a loading screen at night is never a white flash first. Plain ES5
 * that never throws: on any error the page keeps the day. A unit test runs it
 * for every minute of a day against phaseAt, so the two can't drift apart.
 */
export function skyScript() {
  // The hour each phase takes over, which is halfway through the blend before it.
  const starts = HOLDS.map((hold, i) => {
    const before = HOLDS[(i + HOLDS.length - 1) % HOLDS.length]
    return [wrap(before.to + wrap(hold.from - before.to, 24) / 2, 24), hold.phase] as const
  }).sort((a, b) => a[0] - b[0])
  // Before the first change of the day it is still the last one of the day before.
  return `(function(){try{var d=new Date(),h=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600,s=${JSON.stringify(starts)},p=s[s.length-1][1];for(var i=0;i<s.length;i++)if(h>=s[i][0])p=s[i][1];if(p!=="day")document.documentElement.setAttribute(${JSON.stringify(SKY_ATTR)},p)}catch(e){}})()`
}
