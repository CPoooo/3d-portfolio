/**
 * Place interactions (spec 08): pure curves for how each place notices the
 * explorer (attention, 0..1) and plays its short arrival beat (t, 0..1).
 * No three.js here, so every curve is unit tested.
 */
import type { Landmark } from "./world"

/** How long each place's arrival beat plays before its card opens (ms). */
export const BEAT_MS: Record<Landmark, number> = {
  printer: 1100,
  pole: 800,
  mailbox: 750,
  house: 800,
  tree: 850,
  cactus: 650,
  windmill: 700,
  lighthouse: 800,
  arcade: 900,
  piano: 900,
}

/** The card waits for the beat, unless the visitor prefers reduced motion. */
export function openDelay(landmark: Landmark, reducedMotion: boolean) {
  return reducedMotion ? 0 : BEAT_MS[landmark]
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

export function beatT(elapsedMs: number, landmark: Landmark) {
  return clamp01(elapsedMs / BEAT_MS[landmark])
}

export const easeOutCubic = (t: number) => 1 - (1 - clamp01(t)) ** 3
export const easeInOutCubic = (t: number) => {
  t = clamp01(t)
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}
/** Overshoots a little past 1, then settles: the toy "boing". */
export const easeOutBack = (t: number, s = 1.70158) => {
  t = clamp01(t)
  if (t === 0 || t === 1) return t
  return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2
}

/** The shared envelope: 0 -> 1 -> 0 over a beat, quick to rise and slower to settle. */
export function hump(t: number) {
  t = clamp01(t)
  if (t === 0 || t === 1) return 0
  // Peak near t = 0.3.
  return Math.sin(Math.PI * Math.pow(t, 0.58))
}

/** Attention eases up quickly when the explorer is near and fades slower when they leave. */
export function attend(current: number, near: boolean, dt: number) {
  const target = near ? 1 : 0
  const rate = near ? 5 : 3
  const k = 1 - Math.exp(-rate * Math.max(0, dt))
  return clamp01(current + (target - current) * k)
}

/* ------------------------------------------------------------ house */

/** Door swing in radians: shut at rest, open near, flung wider in the beat. */
export function doorAngle(attention: number, t: number) {
  return easeOutBack(attention, 1.2) * 1.25 + hump(t) * 0.55
}
/** Emissive strength of the windows and the room light. */
export function windowGlow(attention: number, t: number) {
  return 0.25 + clamp01(attention) * 0.9 + hump(t) * 0.8
}
/** A soft squash of the whole house as the door flings open (negative = squash). */
export function houseSquash(t: number) {
  t = clamp01(t)
  if (t === 0 || t === 1) return 0
  return -Math.sin(t * Math.PI * 2) * 0.05 * (1 - t)
}

/* ------------------------------------------------------------ printer */

/**
 * The printed sheet. `out` is how far it has risen out of the top slot (0 hidden,
 * 1 fully out), `tip` how far it leans toward the visitor, `blink` the light's rate.
 * `held` (0..1) keeps a printed sheet out after the beat until the visitor leaves.
 */
export function printerSheet(attention: number, t: number, held: number) {
  const peek = 0.12
  const feed = t > 0 ? easeInOutCubic(t / 0.7) : 0
  const pop = t > 0.7 ? hump((t - 0.7) / 0.3) * 0.12 : 0
  const out = Math.max(peek + (1 - peek) * feed, peek + (1 - peek) * clamp01(held)) + pop
  const tip = t > 0.7 ? easeOutBack((t - 0.7) / 0.3) * 0.35 : clamp01(held) * 0.35
  return { out: Math.min(out, 1.12), tip, blink: 1.4 + clamp01(attention) * 5 + (t > 0 && t < 1 ? 6 : 0) }
}

/* ------------------------------------------------------------ pole */

/** The note pivots at its nail: `tilt` lifts its bottom toward the visitor. */
export function noteLift(attention: number, t: number) {
  const tilt = easeOutCubic(attention) * 0.32 + hump(t) * 0.75
  const flutter = 0.05 + clamp01(attention) * 0.04 + hump(t) * 0.12
  return { tilt, flutter }
}

/* ------------------------------------------------------------ mailbox */

/** How far into the beat's envelope the lid has to be before the letter starts, and the letter clear of the door before it rises. */
const LID_OPEN = 0.25
const LETTER_OUT = 0.6
/** The front lid drops open in the beat (radians), ahead of the letter. */
export function lidAngle(t: number) {
  return easeOutCubic(hump(t) / LID_OPEN) * 1.35
}
/** A letter slides out through the door (`out`), hops up and spins once, then goes back the way it came. */
export function letterHop(t: number) {
  const h = hump(t)
  const up = clamp01((h - LETTER_OUT) / (1 - LETTER_OUT))
  return {
    out: clamp01((h - LID_OPEN) / (LETTER_OUT - LID_OPEN)) * 0.8,
    y: up * 0.55,
    spin: easeInOutCubic((t - 0.1) / 0.5) * Math.PI * 2,
    show: h > LID_OPEN,
  }
}

/* ------------------------------------------------------------ tree */

/** Crown shake (radians): a fast wobble inside the beat's envelope. */
export function shake(t: number, time: number) {
  return hump(t) * Math.sin(time * 38) * 0.07
}
/** One falling leaf, by index: drops, drifts sideways, spins, fades in then out. */
export function leafFall(t: number, i: number) {
  t = clamp01(t)
  const y = -t * t * 2.6
  const x = Math.sin(t * 5 + i * 1.7) * 0.35 * t
  const spin = t * (3 + (i % 3)) + i
  const fade = t === 0 || t === 1 ? 0 : Math.sin(Math.PI * t)
  return { x, y, spin, fade }
}

/* ------------------------------------------------------------ cactus, windmill, lighthouse */

/** The cactus flower opens near and pops in the beat. */
export function bloomScale(attention: number, t: number) {
  return 0.75 + easeOutBack(attention, 2) * 0.45 + hump(t) * 0.45
}
/** Rotor speed in radians a second. */
export function rotorSpeed(attention: number, t: number) {
  return 1.1 + clamp01(attention) * 2.4 + hump(t) * 7
}
/** Beam opacity, sweep speed and lamp brightness. */
export function beamPower(attention: number, t: number) {
  const a = clamp01(attention)
  return { opacity: 0.16 + a * 0.12 + hump(t) * 0.22, speed: 0.8 + a * 0.9, lamp: 1.4 + a * 0.8 + hump(t) * 3 }
}

/* ------------------------------------------------------------ arcade */

/** Where the sliding door wants to be, 0 shut to 1 open: ajar when you come near, wide while you're going in. */
export function arcadeDoor(attention: number, goingIn: boolean) {
  return goingIn ? 1 : easeOutCubic(attention) * 0.25
}

/* ------------------------------------------------------------ piano */

/** How far the paper has climbed out of the lid beyond its rest: up when you come near, and a leap as you sit down. */
export function paperClimb(attention: number, t: number) {
  return easeOutBack(attention, 1.4) * 0.4 + hump(t) * 0.5
}

/** The white keys it walks over by itself, counted from the left, and how long it stays on each. */
const STROLL = [4, 6, 8, 9, 8, 6, 5, 2]
const STEP_S = 0.32
/** Which white key the piano is pressing while you stand near, and how far down it is, 0 to 1. */
export function strolling(time: number, attention: number) {
  const step = Math.max(0, time) / STEP_S
  return { key: STROLL[Math.floor(step) % STROLL.length], down: clamp01(attention) * Math.sin(Math.PI * (step % 1)) }
}
