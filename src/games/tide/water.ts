import { HIGH_WATER, LOW_WATER } from "./rules"

/**
 * The tide: four phases, round and round. `line` is how far down the beach the
 * water reaches, `speed` how fast it is moving (positive is coming in).
 */
export type TidePhase = "flood" | "high" | "ebb" | "low"

export type Water = {
  phase: TidePhase
  t: number
  length: number
  from: number
  to: number
  line: number
  speed: number
}

export type TideTimes = Record<TidePhase, number>

/** Later waves bring quicker tides, down to a floor a person can still read. */
export function tideTimes(wave: number, slack: number): TideTimes {
  const hurry = Math.max(0.66, 1 - (wave - 1) * 0.035)
  return { flood: 4.6 * hurry, high: 1.1, ebb: 1.9, low: 2.3 * hurry + slack }
}

const NEXT: Record<TidePhase, TidePhase> = { flood: "high", high: "ebb", ebb: "low", low: "flood" }

export const lowWater = (): Water => ({
  phase: "low",
  t: 0,
  length: 0.6,
  from: LOW_WATER,
  to: LOW_WATER,
  line: LOW_WATER,
  speed: 0,
})

/** Start a phase from wherever the water is now, so nothing ever jumps. */
export function turn(water: Water, phase: TidePhase, length: number) {
  water.phase = phase
  water.t = 0
  water.length = length
  water.from = water.line
  water.to = phase === "flood" || phase === "high" ? HIGH_WATER : LOW_WATER
}

const ease = (p: number) => p * p * (3 - 2 * p)

/** Moves the water on. Returns the phase it entered, if it entered one. */
export function stepWater(water: Water, times: TideTimes, dt: number): TidePhase | null {
  water.t += dt
  let entered: TidePhase | null = null
  if (water.t >= water.length) {
    water.line = water.to
    entered = NEXT[water.phase]
    turn(water, entered, times[entered])
  }
  const before = water.line
  water.line = water.from + (water.to - water.from) * ease(Math.min(1, water.t / water.length))
  water.speed = (water.line - before) / dt
  return entered
}
