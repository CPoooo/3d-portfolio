import { clamp, ease, lerp, wrap } from "./math"
import { EDGE, GAP, ROAD, type Track, at, beside, locate } from "./tracks"

/**
 * The race itself: fixed steps, plain numbers, no drawing and no clock.
 * The same inputs always give the same race.
 *
 * The one skill is the drift. Hold it and the paper folds. Let go inside the
 * gold window and the fold is crisp, which fires the kart forward. Too early
 * is soft, and too late is crumpled.
 */

/** One step of the race, in seconds. */
export const DT = 1 / 60
export const LAPS = 3
export const COUNTDOWN = 1.8

/** When a held drift turns gold, when the gold ends, and when the paper crumples. */
export const GOLD_FROM = 0.55
export const GOLD_TO = 0.9
export const CRUMPLE = 1.35

export const TOP_SPEED = 19
export const BOOST_SPEED = 25.5
const VERGE_SPEED = 11
const BOOST_VERGE_SPEED = 16
const GRAVITY = 26
const JUMP = 7.6
const GRIP_TURN = 1.85
const DRIFT_TURN = [1.15, 3.15] as const
/** How fast the wheels follow your thumb or keys, in full turns a second. */
const TURN_IN = 7
const STRAIGHTEN = 12
/** The most a road can turn a kart by itself. */
const ROAD_PULL = 0.7
/** How much of a drift's turn comes from the road, not the thumb. The rest is yours, so a good line still wins. */
const DRIFT_HELP = 0.4
/** The same for plain steering, but only near the edge of the road. */
const EDGE_HELP = 0.45
/** The slowest a kart can go and still start a drift. */
const DRIFT_SPEED = 9
/** The edge never slows a kart below this, so it's always moving again at once. */
const SCRAPE_SPEED = 7

export type Input = { /** -1 is full left, 1 is full right. */ steer: number; drift: boolean }
export type Fold = "soft" | "crisp" | "crumpled"

export type RaceEvent =
  | { type: "tick"; left: number }
  | { type: "go" }
  | { type: "drift" }
  | { type: "gold" }
  | { type: "fold"; fold: Fold; streak: number }
  | { type: "wall"; hard: number }
  | { type: "jump" }
  | { type: "land" }
  | { type: "lap"; lap: number; time: number }
  | { type: "finish"; time: number }

export type Kart = {
  x: number
  y: number
  /** Height above the ground, and how fast it is rising. */
  z: number
  vz: number
  /** Direction of travel. */
  dir: number
  /** How far the nose points away from the direction of travel. */
  slip: number
  speed: number
  /** Steering after smoothing, -1 to 1. */
  steer: number
  /** Which way it is drifting: -1, 0 or 1. */
  drift: -1 | 0 | 1
  /** How long this drift has been held. */
  held: number
  /** Seconds of boost left. */
  boost: number
  /** Crisp folds in a row. */
  streak: number
  /** Where it is on the centre line. */
  i: number
  along: number
  side: number
  offRoad: boolean
}

export type Race = {
  track: Track
  phase: "countdown" | "racing" | "done"
  /** Seconds since the start. Negative during the countdown. */
  clock: number
  kart: Kart
  /** Distance covered since the start line, counting every lap. */
  travelled: number
  /** When the current lap began. */
  lapStart: number
  laps: number[]
  crisp: number
  /** When the kart last hit the edge, so one long scrape is one bump. */
  lastBump: number
  /** Must be let go before a new drift can start. */
  driftLocked: boolean
  events: RaceEvent[]
}

/** The grid is just behind the line. */
const GRID = -6

export function createRace(track: Track): Race {
  const i = Math.round(GRID / track.step)
  const [x, y] = beside(track, i, 0)
  return {
    track,
    phase: "countdown",
    clock: -COUNTDOWN,
    kart: {
      x, y, z: 0, vz: 0, dir: at(track.angle, i), slip: 0, speed: 0, steer: 0, drift: 0, held: 0, boost: 0, streak: 0,
      i: (i + track.line2d.length) % track.line2d.length, along: track.length + GRID, side: 0, offRoad: false,
    },
    travelled: GRID,
    lapStart: 0,
    laps: [],
    crisp: 0,
    lastBump: -1,
    driftLocked: false,
    events: [],
  }
}

export function foldAt(held: number): Fold {
  if (held >= CRUMPLE) return "crumpled"
  return held >= GOLD_FROM && held <= GOLD_TO ? "crisp" : "soft"
}

function endDrift(race: Race, fold: Fold) {
  const k = race.kart
  if (fold === "crisp") {
    k.streak++
    race.crisp++
    k.boost = Math.max(k.boost, 0.75 + 0.1 * Math.min(k.streak, 4))
  } else {
    k.streak = 0
    if (fold === "crumpled") k.speed *= 0.8
    // A real but unfinished fold still gives a nudge. A twitch gives nothing.
    else if (k.held > 0.25) k.boost = Math.max(k.boost, 0.2)
  }
  k.drift = 0
  race.events.push({ type: "fold", fold, streak: k.streak })
}

/** The turn, in radians a second, that would take the kart round the road just ahead and back towards its middle. */
function roadTurn(race: Race) {
  const { kart: k, track } = race
  const ahead = Math.round((3 + k.speed * 0.2) / track.step)
  const back = clamp(k.side / ROAD, -1.2, 1.2) * 0.35
  return clamp(wrap(at(track.angle, k.i + ahead) - back - k.dir) * (k.speed / (ahead * track.step)), -DRIFT_TURN[1], DRIFT_TURN[1])
}

/** 0 in the middle of the road, up to 1 when the kart is at the edge and still heading out. */
const edgeRisk = (k: Kart) => clamp((Math.abs(k.side) - ROAD * 0.45) / (ROAD * 0.55), 0, 1)

function drive(race: Race, input: Input) {
  const k = race.kart
  const steer = clamp(input.steer, -1, 1)
  // Slow to turn in and quick to straighten, so a tap on a key is a small correction.
  const rate = Math.abs(steer) > Math.abs(k.steer) && steer * k.steer >= 0 ? TURN_IN : STRAIGHTEN
  k.steer += clamp(steer - k.steer, -rate * DT, rate * DT)
  if (!input.drift) race.driftLocked = false
  const flying = k.z > 0

  if (!k.drift && input.drift && !race.driftLocked && !flying && Math.abs(steer) > 0.2 && k.speed > DRIFT_SPEED) {
    k.drift = steer > 0 ? 1 : -1
    k.held = 0
    race.driftLocked = true
    race.events.push({ type: "drift" })
  } else if (k.drift && !flying) {
    const before = k.held
    k.held += DT
    if (before < GOLD_FROM && k.held >= GOLD_FROM) race.events.push({ type: "gold" })
    if (k.held >= CRUMPLE) endDrift(race, "crumpled")
    else if (!input.drift) endDrift(race, foldAt(k.held))
  }

  // Turning.
  const grip = GRIP_TURN * Math.min(1, k.speed / 9)
  let turn = k.steer * grip
  if (k.drift) {
    turn = lerp(k.drift * lerp(DRIFT_TURN[0], DRIFT_TURN[1], (k.steer * k.drift + 1) / 2), roadTurn(race), DRIFT_HELP)
    // A drift that runs into the edge follows it, slowly. A first try started too soon can still turn gold.
    if (k.side * k.drift > EDGE - 0.3) turn = clamp(wrap(at(race.track.angle, k.i + 2) - k.dir) * 8, -4, 4)
  } else {
    // With the wheel let go, the road gently leads the kart, so a lifted thumb never sends it off.
    turn += clamp(wrap(at(race.track.angle, k.i + 4) - k.dir) * 1.6, -ROAD_PULL, ROAD_PULL) * (1 - Math.abs(k.steer))
    turn = lerp(turn, roadTurn(race), EDGE_HELP * edgeRisk(k))
  }
  if (flying) turn *= 0.35
  k.dir = wrap(k.dir + turn * DT)
  k.slip += ((k.drift ? k.drift * 0.6 : k.steer * 0.14) - k.slip) * ease(k.drift ? 12 : 8, DT)

  // Speed.
  k.boost = Math.max(0, k.boost - DT)
  let top = k.boost > 0 ? BOOST_SPEED : TOP_SPEED * (k.drift ? 0.95 : 1 - 0.17 * Math.abs(k.steer))
  let slowing = 14
  if (k.offRoad && !flying) {
    // A boost carries you over rough ground, which is worth saving one for.
    top = k.boost > 0 ? BOOST_VERGE_SPEED : VERGE_SPEED
    slowing = 30
  }
  if (!flying) k.speed += clamp(top - k.speed, -slowing * DT, (k.boost > 0 ? 45 : 15) * DT)

  k.x += Math.cos(k.dir) * k.speed * DT
  k.y += Math.sin(k.dir) * k.speed * DT
}

/** The fold at the edge of the road's paper: karts slide along it and always end up facing forwards. */
function keepIn(race: Race) {
  const { kart: k, track } = race
  const over = Math.abs(k.side) - EDGE
  if (over <= 0) return
  const out = Math.sign(k.side)
  const a = at(track.angle, k.i)
  k.x += Math.sin(a) * out * over
  k.y -= Math.cos(a) * out * over
  k.side = out * EDGE
  const off = wrap(k.dir - a)
  const into = Math.sin(off) * out
  if (into <= 0 && Math.cos(off) > 0) return
  const hard = Math.max(0, into) * k.speed
  if (hard > 2 && race.clock - race.lastBump > 0.35) {
    race.events.push({ type: "wall", hard })
    race.lastBump = race.clock
  }
  k.speed = Math.max(Math.min(k.speed, SCRAPE_SPEED), k.speed * (1 - 0.35 * Math.max(0, into)))
  // Turn along the wall, a little inwards.
  k.dir = wrap(k.dir + clamp(wrap(a - out * 0.1 - k.dir), -9 * DT, 9 * DT))
}

function fly(race: Race, from: number) {
  const { kart: k, track } = race
  if (k.z > 0 || k.vz > 0) {
    k.z += k.vz * DT
    k.vz -= GRAVITY * DT
    if (k.z <= 0) {
      k.z = k.vz = 0
      race.events.push({ type: "land" })
    }
  } else if (track.rampAt >= 0 && crossed(track, from, k.along, track.rampAt) && Math.abs(k.side) < ROAD + 0.6 && k.speed > 8) {
    k.vz = JUMP
    k.z = 0.01
    race.events.push({ type: "jump" })
  }
}

/** True when a kart moving forward passed a place on the lap in this step. */
function crossed(track: Track, from: number, to: number, place: number) {
  const moved = lapWrap(track, to - from)
  const gap = (place - from + track.length) % track.length
  return moved > 0 && gap > 0 && gap <= moved
}

const lapWrap = (track: Track, d: number) => d - track.length * Math.round(d / track.length)

export function inWater(track: Track, along: number) {
  if (track.rampAt < 0) return false
  const past = (along - track.rampAt + track.length) % track.length
  return past > GAP[0] && past < GAP[1]
}

/** Moves the race on by one step. `race.events` holds what happened in it. */
export function step(race: Race, input: Input) {
  race.events = []
  const { kart: k, track } = race
  if (race.phase === "countdown") {
    const before = Math.ceil(-race.clock / (COUNTDOWN / 3))
    race.clock += DT
    const left = Math.ceil(-race.clock / (COUNTDOWN / 3))
    if (race.clock >= 0) {
      race.clock = 0
      race.phase = "racing"
      race.events.push({ type: "go" })
    } else if (left < before) race.events.push({ type: "tick", left })
    return
  }

  const from = k.along
  drive(race, input)
  const spot = locate(track, k.x, k.y, k.i)
  k.i = spot.i
  k.along = spot.along
  k.side = spot.side
  keepIn(race)
  fly(race, from)
  k.offRoad = Math.abs(k.side) > ROAD || inWater(track, k.along)

  const moved = lapWrap(track, k.along - from)
  const before = race.travelled
  race.travelled += moved
  race.clock += DT
  if (race.phase === "done") return

  const line = (race.laps.length + 1) * track.length
  if (before < line && race.travelled >= line) {
    // The line is crossed part-way through a step, so times aren't rounded to a frame.
    const when = race.clock - DT * ((race.travelled - line) / moved)
    const time = when - race.lapStart
    race.laps.push(time)
    race.lapStart = when
    race.events.push({ type: "lap", lap: race.laps.length, time })
    if (race.laps.length === LAPS) {
      race.phase = "done"
      race.events.push({ type: "finish", time: when })
    }
  }
}
