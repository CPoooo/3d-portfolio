/**
 * How the paper glider flies. No drawing, no clock, no randomness.
 *
 * Open wings climb gently and catch the wind. Folded wings dive and cut
 * straight through it. The longer the dive, the harder the swoop out of it.
 */

/** Every step of the simulation is this long, whatever the screen does. */
export const STEP = 1 / 120

/** The sky is this many units tall. The ground is 0. The glider is drawn about 2 long. */
export const FIELD = 12

/** Radius used for collisions. Smaller than the drawing, so a scrape is a scrape. */
export const GLIDER_R = 0.24

const CLIMB = 3.1
const DIVE = 7.4
const DIVE_PULL = 27
const LIFT_PULL = 17
/** A full dive adds this much climb and pull on the way out. */
const SWOOP_CLIMB = 2
const SWOOP_PULL = 15
const SWOOP_FILL = 0.42
const SWOOP_FADE = 0.45
const FOLD_TIME = 0.07
const OPEN_TIME = 0.11

/** What rising and sinking air adds to an open wing, in units a second. */
const RISE = 3.2
const SINK = 5
/** Open wings in a tailwind go this much faster. */
const TAIL = 0.42

export const START_SPEED = 5.2
const TOP_SPEED = 8.4

export type Wind = "rise" | "sink" | "tail"

export type Body = {
  x: number
  y: number
  vy: number
  /** 0 is wings open, 1 is folded flat. */
  fold: number
  /** 0 to 1, what the last dive is still worth. */
  swoop: number
  /** 0 to 1, how much of the tailwind has taken hold. */
  push: number
}

export function newBody(): Body {
  return { x: 0, y: 6.4, vy: 0, fold: 0, swoop: 0, push: 0 }
}

/** The course gets a notch harder every time this many metres go by. */
export const LEVEL_LENGTH = 300
/** After this many notches it stays as hard as it is. */
export const TOP_LEVEL = 7
/** Each notch arrives over this many metres, so nobody hits a wall. */
const LEVEL_EASE = 40
const LEVEL_SPEED = 0.08

/** 0 for the first stretch, then 1, 2, 3, with a short ramp into each. */
export function levelAt(x: number): number {
  const passed = Math.floor(Math.max(0, x) / LEVEL_LENGTH)
  if (passed < 1) return 0
  if (passed > TOP_LEVEL) return TOP_LEVEL
  return passed - 1 + Math.min(1, (x - passed * LEVEL_LENGTH) / LEVEL_EASE)
}

/** Speed grows with distance only, so the course and the player always agree on it. */
export function speedAt(x: number): number {
  return START_SPEED + (TOP_SPEED - START_SPEED) * (1 - Math.exp(-Math.max(0, x) / 520)) + levelAt(x) * LEVEL_SPEED
}

function toward(from: number, to: number, by: number): number {
  return from < to ? Math.min(to, from + by) : Math.max(to, from - by)
}

/** Move one glider by one step. */
export function fly(b: Body, held: boolean, wind: Wind | null): void {
  b.fold = toward(b.fold, held ? 1 : 0, STEP / (held ? FOLD_TIME : OPEN_TIME))
  b.swoop = held
    ? Math.min(1, b.swoop + STEP / SWOOP_FILL)
    : // Pulling out of the dive is free. The swoop is spent once the nose is up.
      Math.max(0, b.swoop - (b.vy > 0 ? STEP / SWOOP_FADE : 0))
  const open = 1 - b.fold
  b.push = toward(b.push, wind === "tail" ? open : 0, STEP / 0.25)

  let aim = open * (CLIMB + SWOOP_CLIMB * b.swoop) - b.fold * DIVE
  if (wind === "rise") aim += open * RISE
  if (wind === "sink") aim -= open * SINK
  const pull = held ? DIVE_PULL : LIFT_PULL + SWOOP_PULL * b.swoop
  b.vy = toward(b.vy, aim, pull * STEP)

  // Thin air near the top: the climb eases off, and there is nothing to hit.
  b.vy = Math.min(b.vy, Math.max(0, FIELD - 0.5 - b.y) * 4)

  b.y += b.vy * STEP
  b.x += speedAt(b.x) * (1 + TAIL * b.push) * STEP
}
