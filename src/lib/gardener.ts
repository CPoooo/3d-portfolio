/**
 * The gardener's day (spec 30): a fixed round of five flowerbeds near its shed.
 * Pure: time in, position and pose out, so it is the same on every visit.
 * It stops its round and looks up while a visitor is close, so it never walks
 * into them. A heading of 0 faces +z. Nothing here imports three.js.
 */
import { attend, clamp01, easeInOutCubic, easeOutBack } from "./beats"
import { angleDelta, dist, type Vec2 } from "./walk"

export const SHED: Vec2 = [-7.5, -5.5]

/** Where it stands to water, and the bed it waters. In walking order, once around the shed. */
export const SPOTS: readonly { stand: Vec2; bed: Vec2 }[] = [
  { stand: [-6.6, -2.3], bed: [-6.4, -1.37] },
  { stand: [-10.05, -3.92], bed: [-10.86, -3.42] },
  { stand: [-10.16, -7.45], bed: [-10.93, -8.01] },
  { stand: [-6.86, -8.43], bed: [-6.66, -9.36] },
  // Clear of the pole as seen from the landing spot, and inside a phone's first view.
  { stand: [-4.75, -5.9], bed: [-4.35, -5.05] },
]

/** Where it sits when the last upkeep run is too old, beside the shed's door, facing the landing spot. */
export const REST = { position: [-7.75, -3.64] as Vec2, heading: Math.atan2(7.75, 3.64) }

/** How wide it is, for the explorer to walk around. */
export const GARDENER_RADIUS = 0.45
/** It notices a visitor this close. */
export const NOTICE = 3.2

/** Average walking pace, in units per second. */
const PACE = 0.95
/** Ground covered by one step. */
const STEP = 0.3
/** Seconds it takes to turn to a bed, to water it, to admire it, and to turn away. */
const TURN = 0.7
const POUR = 3.6
const ADMIRE = 2.2
/** On the last leg it stubs its toe on the path's stones, from this share of the leg to that one. */
const TRIP = { leg: SPOTS.length - 1, from: 0.3, to: 0.54 } as const
/** How thirsty a flower looks just before its turn: 0 flat, 1 upright. */
const THIRSTY = 0.35

const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to[0] - from[0], to[1] - from[1])

/** Each spot's visit starts at `at`; the walk to the next one starts at `leave`. */
const VISITS = (() => {
  let at = 0
  return SPOTS.map(({ stand, bed }, i) => {
    const next = SPOTS[(i + 1) % SPOTS.length].stand
    const before = SPOTS[(i + SPOTS.length - 1) % SPOTS.length].stand
    const leave = at + TURN + POUR + ADMIRE + TURN
    const length = dist(stand, next)
    const visit = {
      at,
      leave,
      end: leave + length / PACE,
      length,
      stand,
      next,
      arrive: headingTo(before, stand),
      face: headingTo(stand, bed),
      depart: headingTo(stand, next),
    }
    at = visit.end
    return visit
  })
})()

/** Seconds for one whole round. */
export const ROUND = VISITS[VISITS.length - 1].end

export type GardenerPose = {
  /** Seconds since the visitor arrived. Drives water, breath and blinks, also while it stands still. */
  time: number
  position: Vec2
  heading: number
  /** Where its feet are in their stride, in radians, and how much they lift (0 standing, 1 walking). */
  stride: number
  stepping: number
  /** Height of a hop off the ground. */
  hop: number
  /** Body lean: forward, and to its left. */
  pitch: number
  roll: number
  /** 0 on its feet, 1 sitting down. */
  sit: number
  /** The watering can: 0 carried, 1 held out over a bed. And how much water is coming out of it. */
  reach: number
  pour: number
  /** The free hand: 0 down, 1 up and waving. */
  wave: number
  /** The head, on top of the body: turned to its left, bowed, tipped to one side. */
  turn: number
  nod: number
  tilt: number
  /** The eye: 0 shut, 1 open. A smile of 1 shuts it in a happy arc, -1 in a sleepy one. */
  eye: number
  smile: number
  /** The two leaves on its head: -1 hanging, 0 easy, 1 pricked up. */
  leaves: number
  /** How upright each bed's flowers stand, from flat 0 to 1, a little past it when they spring up. */
  flowers: number[]
}

const lerpAngle = (a: number, b: number, t: number) => a + angleDelta(a, b) * t
/** Up over the first `edge` seconds of `length`, down over the last. */
const plateau = (t: number, length: number, edge: number) => easeInOutCubic(Math.min(t, length - t) / edge)

/** What it does at this second of its round. Rounds repeat for ever. */
function workingAt(clock: number, time: number): GardenerPose {
  const t = ((clock % ROUND) + ROUND) % ROUND
  const i = VISITS.findIndex((v) => t < v.end)
  const v = VISITS[i]
  const pose: GardenerPose = {
    ...standing(time),
    position: v.stand,
    heading: v.face,
    flowers: SPOTS.map((_, bed) => flowerAt(t, bed)),
  }

  if (t >= v.leave) {
    const share = (t - v.leave) / (v.end - v.leave)
    // Sets off and pulls up gently. The feet follow the ground covered, so they never slide.
    const along = share - (Math.sin(share * Math.PI * 2) / (Math.PI * 2)) * 0.85
    pose.position = [v.stand[0] + (v.next[0] - v.stand[0]) * along, v.stand[1] + (v.next[1] - v.stand[1]) * along]
    pose.heading = v.depart
    pose.stride = ((along * v.length) / STEP) * Math.PI
    pose.stepping = plateau(share, 1, 0.12)
    pose.roll = Math.sin(pose.stride) * 0.09 * pose.stepping
    pose.tilt = -pose.roll * 0.7
    if (i === TRIP.leg) {
      const trip = plateau(clamp01((share - TRIP.from) / (TRIP.to - TRIP.from)), 1, 0.42)
      pose.pitch = trip * 0.42
      pose.hop = trip * 0.1
      pose.wave = trip * 0.8
      pose.leaves = trip
      // Then a look back at the stone that did it.
      const look = plateau(clamp01((share - TRIP.to) / 0.4), 1, 0.4)
      pose.turn = look * 1.1
      pose.nod = trip * -0.3 + look * 0.25
      pose.eye = 1 - look * 0.35
    }
    return pose
  }

  const here = t - v.at
  const away = v.leave - t
  if (here < TURN) pose.heading = lerpAngle(v.arrive, v.face, easeInOutCubic(here / TURN))
  else if (away < TURN) pose.heading = lerpAngle(v.depart, v.face, easeInOutCubic(away / TURN))
  if (here < TURN || away < TURN) {
    const u = (here < TURN ? here : TURN - away) / TURN
    pose.stride = u * Math.PI * 2
    pose.stepping = Math.sin(u * Math.PI) * 0.7
  }

  const pouring = here - TURN
  if (pouring > 0 && pouring < POUR) {
    pose.reach = plateau(pouring, POUR, 0.6)
    pose.pour = plateau(clamp01((pouring - 0.5) / (POUR - 1)), 1, 0.12)
    pose.pitch = pose.reach * 0.14
    pose.nod = pose.reach * 0.3
    // The can is heavy: it sways as it empties.
    pose.roll = Math.sin(pouring * 3.1) * 0.03 * pose.reach
  }
  const admiring = pouring - POUR
  if (admiring > 0 && admiring < ADMIRE) {
    const fond = plateau(admiring, ADMIRE, 0.45)
    pose.smile = fond
    pose.leaves = fond * 0.7
    pose.nod = fond * 0.24
    pose.tilt = fond * (i % 2 ? 0.26 : -0.26)
    // Two small hops, because it worked.
    pose.hop = Math.abs(Math.sin(clamp01((admiring - 0.6) / 0.9) * Math.PI * 2)) * 0.11
  }
  return pose
}

/** A bed perks up while it is watered, then tires slowly until its next turn. */
function flowerAt(t: number, bed: number) {
  const since = (((t - VISITS[bed].at - TURN - 0.8) % ROUND) + ROUND) % ROUND
  const rise = POUR - 1
  if (since < rise) return THIRSTY + (1 - THIRSTY) * easeOutBack(since / rise, 2.4)
  return 1 - (1 - THIRSTY) * easeInOutCubic((since - rise) / (ROUND - rise))
}

function standing(time: number): GardenerPose {
  return {
    time,
    position: SPOTS[0].stand,
    heading: 0,
    stride: 0,
    stepping: 0,
    hop: 0,
    pitch: 0,
    roll: 0,
    sit: 0,
    reach: 0,
    pour: 0,
    wave: 0,
    turn: 0,
    nod: 0,
    tilt: 0,
    eye: blink(time),
    smile: 0,
    leaves: 0,
    flowers: [],
  }
}

/** Shut for a moment every few seconds, twice every other time. */
function blink(time: number) {
  const t = time % 7.4
  return [2.1, 5.6, 5.9].some((at) => t > at && t < at + 0.13) ? 0.08 : 1
}

/** Sitting by its shed, dozing beside flowers nobody has watered. */
function restingAt(time: number): GardenerPose {
  return {
    ...standing(time),
    ...REST,
    sit: 1,
    nod: 0.3 + Math.sin(time * 0.9) * 0.04,
    tilt: 0.12,
    smile: -1,
    leaves: -1,
    flowers: SPOTS.map(() => THIRSTY),
  }
}

export type GardenerState = {
  /** Seconds of the visit. */
  time: number
  /** Seconds of its round. Stands still while it looks at you. */
  clock: number
  /** How much of its attention you have, 0..1. */
  attention: number
  /** Seconds since it noticed you, for the wave. */
  seen: number
}

/** The round starts at the bed nearest the landing spot, which is in view on a phone too. */
export const GARDENER_START: GardenerState = { time: 0, clock: VISITS[TRIP.leg].at, attention: 0, seen: 0 }

export type GardenerInput = {
  /** The explorer's position. */
  visitor: Vec2
  /** True when the last upkeep run is too old (isFresh in upkeep.ts). */
  resting: boolean
}

/** Longest step it takes in one frame, so a slow frame can't jump. */
const MAX_STEP = 0.1

/** One frame later. */
export function stepGardener(s: GardenerState, dt: number, { visitor, resting }: GardenerInput): GardenerState {
  const step = Math.min(Math.max(dt, 0), MAX_STEP)
  const at = resting ? REST.position : workingAt(s.clock, s.time).position
  const near = dist(visitor, at) < NOTICE
  const attention = attend(s.attention, near, step)
  return {
    time: s.time + step,
    // Slows as it notices you and has stopped before it has turned all the way.
    clock: s.clock + step * clamp01(1 - attention * 1.4),
    attention,
    seen: attention < 0.05 ? 0 : s.seen + step,
  }
}

/** How far its head turns before its feet have to help. */
const HEAD_TURN = 0.9
/** One wave hello. */
const WAVE_SECONDS = 2.4

/** Where it is and what it's doing, with its eye on you if you're close. */
export function gardenerPose(s: GardenerState, { visitor, resting }: GardenerInput): GardenerPose {
  const pose = resting ? restingAt(s.time) : workingAt(s.clock, s.time)
  const a = easeInOutCubic(s.attention)
  if (a === 0) return pose
  const busy = 1 - a
  const to = angleDelta(pose.heading, headingTo(pose.position, visitor))
  const head = Math.min(HEAD_TURN, Math.max(-HEAD_TURN, to))
  // Sitting down, only the head turns.
  const feet = resting ? 0 : (to - head) * a
  const mix = (from: number, target: number) => from * busy + target * a
  return {
    ...pose,
    heading: pose.heading + feet,
    stepping: pose.stepping * busy + (Math.abs(to) > HEAD_TURN && !resting ? Math.sin(a * Math.PI) * 0.6 : 0),
    stride: pose.stride + feet * 3,
    hop: pose.hop * busy,
    pitch: pose.pitch * busy,
    roll: pose.roll * busy,
    reach: pose.reach * busy,
    pour: pose.pour * busy,
    turn: mix(pose.turn, head),
    nod: mix(pose.nod, -0.32),
    tilt: mix(pose.tilt, 0.14),
    smile: pose.smile * busy,
    leaves: mix(pose.leaves, 1),
    wave: Math.max(pose.wave * busy, plateau(Math.min(s.seen, WAVE_SECONDS), WAVE_SECONDS, 0.4) * a),
  }
}

/** Distance from a point to the round it walks and the beds it waters, so scenery can keep clear of both. */
export function gardenDistance([x, z]: Vec2) {
  let best = Infinity
  for (const { stand: a, next: b } of VISITS) {
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t))
  }
  for (const { bed } of SPOTS) best = Math.min(best, dist([x, z], bed))
  return best
}
