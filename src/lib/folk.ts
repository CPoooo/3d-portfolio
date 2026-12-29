/**
 * Where the islanders are and what they are doing, as plain numbers (spec 41, stage 5). The models
 * in components/world/folk only read these. Each `step` moves its own state on by one frame, in
 * place, so a frame makes no garbage. Nothing here imports three.js.
 */
import type { Noticed } from "@/content/folk"
import { STAIRS } from "./talk"
import { findRoute } from "./route"
import { angleDelta, approachSpeed, damp, dist, resolveCollisions, steerStep, WALK_SPEED, type Obstacle, type Vec2 } from "./walk"

/** What the islanders see of the visitor. */
export type Visitor = {
  pos: Vec2
  speed: number
  /** Height of their feet above their own ground. */
  height: number
}

export const newVisitor = (): Visitor => ({ pos: [0, 0], speed: 0, height: 0 })

/** Close enough to talk, and far enough to have walked off. */
export const TALK_REACH = 2.7
export const TALK_LEAVE = 4.2
/** How much room each of them takes up on the ground. */
export const FOLK_RADIUS = { pim: 0.6, mags: 0.65, otto: 0.9 } as const

/** Faster than this is running: over a walk, under the joystick's edge. */
const RUNNING = WALK_SPEED * 1.12
export const isRunning = (v: Visitor) => v.speed > RUNNING

const facing = (from: Vec2, to: Vec2) => Math.atan2(to[0] - from[0], to[1] - from[1])
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
/** Up and back down again over `length` seconds, starting `from` seconds in. 0 outside. */
const hump = (t: number, from: number, length: number) => (t <= from || t >= from + length ? 0 : Math.sin(((t - from) / length) * Math.PI))
/** Like hump, but it gets there quickly and stays a while. */
const hold = (t: number, from: number, length: number) => clamp(Math.min(t - from, from + length - t) / 0.35, 0, 1)

/* ------------------------------------------------------------- the stare */

/** Seconds of nobody moving before it happens, and seconds from then until it can again. */
export const STILL_FOR = 40
export const STARE_AGAIN = 240
/** How long two of them look at you, and how long Otto does, who is still on the way round when the others are done. */
export const STARE = 3.2
export const OTTO_STARE = 7

/** `at` is how far into a stare they are, or -1. */
export type Stare = { still: number; rest: number; at: number }
export const newStare = (): Stare => ({ still: 0, rest: 0, at: -1 })

/**
 * Stand about for long enough and all three stop in the middle of whatever it was and look at the lens:
 * not at the explorer, at whoever is holding the phone. Then nothing happened. True as it's over.
 * `quiet`: standing still, nothing said, nothing open. `seen`: one of them is close and on the screen.
 */
export function stare(s: Stare, quiet: boolean, seen: boolean, dt: number) {
  s.rest = Math.max(0, s.rest - dt)
  if (s.at >= 0) {
    s.at += dt
    const before = s.at - dt < STARE
    // A step breaks it off, for Otto as well.
    if (s.at < OTTO_STARE && quiet) return before && s.at >= STARE
    s.at = -1
    return before
  }
  s.still = quiet ? s.still + dt : 0
  if (s.still > STILL_FOR && seen && s.rest === 0) {
    s.at = s.still = 0
    s.rest = STARE_AGAIN
  }
  return false
}

/** Where the lens is from somebody's eyes: how far round from straight ahead, and how far up. */
export type Lens = { yaw: number; up: number }
/** They all look at it like this: as far round as it takes, with nothing else moving. */
const STARE_SNAP = 16
/** Nobody's neck goes further round than this. It's already too far. */
const NECK = 2.7

function look(o: { gaze: number; gazeYaw: number; gazeUp: number }, lens: Lens | null, dt: number) {
  o.gaze += ((lens ? 1 : 0) - o.gaze) * damp(lens ? STARE_SNAP : 9, dt)
  if (!lens) return
  o.gazeYaw = clamp(lens.yaw, -NECK, NECK)
  o.gazeUp = lens.up
}
const noGaze = { gaze: 0, gazeYaw: 0, gazeUp: 0 }

/* ------------------------------------------------------------------- Pim */

/** Pim's own pace, and the one for when the shade has gone without them. Both slower than a visitor's walk. */
const AMBLE = 1.7
const HURRY = 4.6
/** Shade this far off is worth getting up for, and this far is an emergency. */
const GET_UP = 0.7
const FAR = 3.2
/** Seconds of walking into something before Pim looks for the way round, and how far from the middle that may go. */
const STUCK = 0.5
const ROAM = 90
/** A visitor running this close is something to go indoors for. */
export const STARTLE = 2.9
/** Seconds indoors, with the last part spent looking over the rim. */
const INDOORS = 3.4
const PEEK = 1.7
/** Somebody who stands still this near, for this long, is shade. */
const BORROW_NEAR = 5
const BORROW_AFTER = 3
/** How long a borrowed shadow is followed about before Pim remembers their manners. */
const BORROW_FOR = 14
const BORROW_REST = 25
/** How far along a visitor's shadow Pim stands. */
const IN_SHADOW = 1.35

export type Pim = {
  pos: Vec2
  heading: number
  speed: number
  /** Distance walked, for the legs. */
  walked: number
  /** 0 out and about, 1 inside the cup with the rim on the ground. */
  duck: number
  /** 0 to 1: eyes over the rim, having a look. */
  peek: number
  /** Seconds left indoors. */
  indoors: number
  /** How far the tea is from settling: 1 is all over the place. */
  slosh: number
  /** Out of breath, 1 to 0, after a long hurry. */
  puffed: number
  /** Seconds the visitor has stood still nearby, and seconds left of borrowing (below 0 it's a rest from it). */
  still: number
  borrow: number
  /** Off after the visitor's own shadow. */
  borrowing: boolean
  /** Seconds of getting nowhere, and the way round once that has gone on too long. */
  stuck: number
  route: Vec2[]
  /** 1 while staring at the lens, and where it is. */
  gaze: number
  gazeYaw: number
  gazeUp: number
  time: number
}

export const newPim = (home: Vec2): Pim => ({
  pos: [home[0], home[1]],
  heading: 0.3,
  speed: 0,
  walked: 0,
  duck: 0,
  peek: 0,
  indoors: 0,
  slosh: 0,
  puffed: 0,
  still: 0,
  borrow: 0,
  borrowing: false,
  stuck: 0,
  route: [],
  ...noGaze,
  time: 0,
})

export type PimSees = {
  visitor: Visitor
  /** Where the tower's shadow is. */
  shade: Vec2
  /** Which way shadows fall, as a unit vector, or null when there is no sun to hide from. */
  shadow: Vec2 | null
  hit: boolean
  talking: boolean
  obstacles: Obstacle[]
  lens?: Lens | null
}

export function stepPim(p: Pim, { visitor, shade, shadow, hit, talking, obstacles, lens = null }: PimSees, dt: number) {
  look(p, lens, dt)
  // Not even the legs. One of them may be in the air.
  if (lens) return
  p.time += dt
  const away = dist(p.pos, visitor.pos)
  if (hit || (away < STARTLE && isRunning(visitor))) p.indoors = INDOORS
  else p.indoors = Math.max(0, p.indoors - dt)
  const inside = p.indoors > 0
  p.duck += ((inside ? 1 : 0) - p.duck) * damp(inside ? 16 : 7, dt)
  p.peek += ((inside && p.indoors < PEEK ? 1 : 0) - p.peek) * damp(9, dt)

  // A visitor who stands about in the sun is throwing away good shade.
  p.still = visitor.speed < 0.1 && visitor.height < 0.05 && away < BORROW_NEAR ? p.still + dt : 0
  if (p.borrow > 0) p.borrow = !shadow || away > BORROW_NEAR * 1.6 || p.borrow - dt <= 0 ? -BORROW_REST : p.borrow - dt
  else p.borrow = Math.min(0, p.borrow + dt)
  if (shadow && !talking && p.borrow === 0 && p.still > BORROW_AFTER) p.borrow = BORROW_FOR
  p.borrowing = p.borrow > 0 && !!shadow

  const goal: Vec2 = p.borrowing ? [visitor.pos[0] + shadow![0] * IN_SHADOW, visitor.pos[1] + shadow![1] * IN_SHADOW] : shade
  // Shade inside a house is no use to anyone: the nearest place beside it, then.
  const to = resolveCollisions(goal, obstacles, FOLK_RADIUS.pim + 0.05)
  const left = dist(p.pos, to)
  const going = !inside && !(talking && left < FAR * 2) && left > (p.speed > 0.05 ? 0.12 : p.borrowing ? 0.3 : GET_UP)
  const pace = left > FAR ? HURRY : p.borrowing ? AMBLE * 1.5 : AMBLE
  // They amble in little bursts, with a stop to check on the sun.
  const burst = pace === HURRY || p.time % 2.6 < 1.9 ? 1 : 0.12
  p.speed = approachSpeed(p.speed, going ? Math.min(pace * burst, 0.35 + left * 2.2) : 0, dt, 9, 14)
  let next = p.pos
  if (p.speed > 0.01) {
    if (p.stuck > STUCK) {
      p.stuck = 0
      p.route = findRoute(p.pos, to, obstacles, ROAM)
    }
    // Shade that has moved on since is a different walk.
    const end = p.route.at(-1)
    if (end && dist(end, to) > 1.5) p.route = []
    while (p.route.length && dist(p.pos, p.route[0]) < 0.4) p.route.shift()
    next = steerStep(p.pos, p.route[0] ?? to, obstacles, p.speed, dt).pos
    if (dist(next, p.pos) > 1e-5) p.heading += angleDelta(p.heading, facing(p.pos, next)) * damp(9, dt)
  } else if (away < 7 && !inside) p.heading += angleDelta(p.heading, facing(p.pos, visitor.pos)) * damp(4, dt)
  // The visitor can shoulder Pim along, but never into a tree.
  const nudged = resolveCollisions(next, [{ position: visitor.pos, radius: 0.35 }], FOLK_RADIUS.pim)
  const at = resolveCollisions(nudged, obstacles, FOLK_RADIUS.pim)
  const moved = dist(at, p.pos)
  p.walked += moved
  p.stuck = p.speed > 0.5 && moved < p.speed * dt * 0.3 ? p.stuck + dt : 0
  p.pos[0] = at[0]
  p.pos[1] = at[1]
  const wild = hit ? 1 : clamp(p.speed / HURRY, 0, 1) * 0.7
  p.slosh = Math.max(wild, p.slosh - dt * 0.6)
  p.puffed = p.speed > AMBLE * 1.6 ? Math.min(1, p.puffed + dt * 0.4) : Math.max(0, p.puffed - dt * 0.16)
}

/* ------------------------------------------------------------------ Mags */

/** Nearer than this there is somebody about, and nobody was flapping. */
export const WATCHED = 9.5
/** One practice when nobody is about, in seconds: stand, crouch, flap, then a look round in case anyone saw. */
const PRACTICE = { every: 9, crouch: 4.2, flap: 4.8, flapFor: 2.6, look: 7.6 }
/** How long being caught at it takes: wings stuck up in the air, then a sudden interest in a cloud. */
const FROZEN = 0.8
const CLOUD = 2.6

export type Mags = {
  heading: number
  /** Where the head points, from straight ahead. */
  yaw: number
  pitch: number
  /** Wings: 0 folded, 1 right up. */
  wings: number
  /** One wing over the eyes, looking for gliders. */
  brow: number
  /** The other at the scarf. */
  scarf: number
  crouch: number
  /** Height off the ground. It is never much. */
  hop: number
  /** Seconds since somebody walked in on the flapping. */
  caught: number
  practice: number
  /** 1 while staring at the lens, and where it is. */
  gaze: number
  gazeYaw: number
  gazeUp: number
  time: number
}

export const newMags = (heading = 0.5): Mags => ({ heading, yaw: 0, pitch: 0, wings: 0, brow: 0, scarf: 0, crouch: 0, hop: 0, caught: 99, practice: 0, ...noGaze, time: 0 })

export type MagsSees = {
  visitor: Visitor
  at: Vec2
  talking: boolean
  /** The awkward part has been said, so it's time to look at something else. */
  finished: boolean
  lens?: Lens | null
}

export function stepMags(m: Mags, { visitor, at, talking, finished, lens = null }: MagsSees, dt: number) {
  look(m, lens, dt)
  // Mid hop, if that's how it falls. Nobody comes down until it's over.
  if (lens) return
  m.time += dt
  m.caught += dt
  const away = dist(at, visitor.pos)
  const alone = away > WATCHED
  let wings = 0
  let crouch = 0
  let hop = 0
  let yaw = Math.sin(m.time * 0.42) * 0.7
  let pitch = 0
  let quick = 5
  if (alone) {
    const t = (m.practice = (m.practice + dt) % PRACTICE.every)
    crouch = hump(t, PRACTICE.crouch, 0.7) * 0.8
    const flapping = t - PRACTICE.flap
    if (flapping > 0 && flapping < PRACTICE.flapFor) {
      const beat = flapping * 13
      wings = 0.55 + Math.sin(beat) * 0.45
      // Four hops, each a little better than the last. None of them is flying.
      const n = Math.floor(flapping / 0.65)
      hop = Math.sin(((flapping % 0.65) / 0.65) * Math.PI) * (0.16 + n * 0.07)
      yaw = 0
      pitch = -0.35
      quick = 30
    } else if (t > PRACTICE.look) {
      yaw = Math.sin((t - PRACTICE.look) * 5) * 1.15
      quick = 12
    }
  } else {
    if (m.practice > PRACTICE.crouch && m.practice < PRACTICE.look) m.caught = 0
    m.practice = 0
    const look = clamp(angleDelta(m.heading, facing(at, visitor.pos)), -1.3, 1.3)
    if (m.caught < FROZEN) {
      wings = 0.95
      yaw = look
      quick = 24
    } else if (m.caught < FROZEN + CLOUD || (finished && talking)) {
      // Is that a cloud?
      yaw = look > 0 ? look - 1.5 : look + 1.5
      pitch = -0.5
      quick = 6
    } else {
      yaw = look
      // Following somebody up in the air.
      pitch = -clamp(Math.atan2(visitor.height * 1.1, Math.max(1, away)), 0, 1)
      if (Math.abs(look) > 0.5 || talking) m.heading += angleDelta(m.heading, facing(at, visitor.pos)) * damp(2.2, dt)
    }
  }
  const idle = m.time % 19
  const busy = wings > 0 || m.caught < FROZEN + CLOUD
  m.wings += (wings - m.wings) * damp(alone ? 40 : wings ? 30 : 3.5, dt)
  m.brow += ((busy ? 0 : hold(idle, 2, 3.2)) - m.brow) * damp(8, dt)
  m.scarf += ((busy ? 0 : hold(idle, 11, 1.8)) - m.scarf) * damp(8, dt)
  m.crouch += (crouch - m.crouch) * damp(18, dt)
  m.hop = alone ? hop : Math.max(0, m.hop - dt * 1.6)
  m.yaw += (yaw - m.yaw) * damp(quick, dt)
  m.pitch += (pitch - m.pitch) * damp(quick, dt)
}

/* ------------------------------------------------------------------ Otto */

/** The day Otto set off, by the visitor's own calendar. */
export const OTTO_SET_OFF = { year: 2026, month: 11, day: 28 }
/** How far along a stair Otto gets in a day: from one edge to the next. */
export const STAIR_RUN = 0.9
/** Seconds to get all the way into the shell, and out. It's a commitment. */
const GOING_IN = 80
const COMING_OUT = 30
const HIDES_FOR = 60
/** How fast the eyes come round, in radians a second. By then you've usually gone. */
const EYES = 0.42

/** Stairs climbed by this date: one for each midnight since setting off, until there are no more. */
export function ottoStairs(date: Date) {
  // Through UTC, so a day the clocks change is still one day.
  const days = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(OTTO_SET_OFF.year, OTTO_SET_OFF.month, OTTO_SET_OFF.day)) / 86_400_000
  return clamp(Math.round(days), 0, STAIRS)
}

/** How much of today's stair is behind them, 0 to 1. At the top there is nowhere left to go. */
export function ottoToday(date: Date) {
  return ottoStairs(date) >= STAIRS ? 0 : (date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600) / 24
}

export type Otto = {
  /** Where the eyes point, from straight ahead. */
  yaw: number
  /** 0 out, 1 in the shell. */
  hidden: number
  hiding: number
  /** 1 while staring at the lens, or on the way round to it, and how high it is. */
  gaze: number
  gazeYaw: number
  gazeUp: number
  time: number
}

export const newOtto = (): Otto => ({ yaw: 0, hidden: 0, hiding: 0, ...noGaze, time: 0 })

type OttoSees = { visitor: Visitor; at: Vec2; heading: number; hit: boolean; lens?: Lens | null }

export function stepOtto(o: Otto, { visitor, at, heading, hit, lens = null }: OttoSees, dt: number) {
  look(o, lens, dt)
  // Everyone else is already looking. Otto is doing what they can.
  if (lens) {
    o.yaw += clamp(o.gazeYaw - o.yaw, -EYES * dt, EYES * dt)
    return
  }
  o.time += dt
  o.hiding = hit ? HIDES_FOR : Math.max(0, o.hiding - dt)
  o.hidden = clamp(o.hidden + (o.hiding > 0 ? dt / GOING_IN : -dt / COMING_OUT), 0, 1)
  const near = dist(at, visitor.pos) < 9
  const to = near ? clamp(angleDelta(heading, facing(at, visitor.pos)), -1.7, 1.7) : 0
  o.yaw += clamp(to - o.yaw, -EYES * dt, EYES * dt)
}

/* ---------------------------------------------------------- what they notice */

/** What the watcher needs to see each frame. */
export type Scene = {
  visitor: Visitor
  wet: number
  /** 1 as somebody lands on the beach ball. */
  squash: number
  /** The wheel of the day, and whether a hand is turning it. */
  turn: number
  byHand: boolean
}

export type Watch = {
  height: number
  peak: number
  squash: number
  turn: number
  spun: number
  /** Seconds afloat since they were last dry. */
  afloat: number
}

export const newWatch = (): Watch => ({ height: 0, peak: 0, squash: 0, turn: 0, spun: 0, afloat: 0 })

/** Wet enough to call it the sea, and dry enough to be out of it. */
const IN = 0.2
const OUT = 0.05
/** Off the ground by this much before a landing in the sea counts as one. */
const LEAP = 0.5
/** Seconds of floating that make a swim. */
const SWIM = 2.5
/** This much of a day, spun by hand within a few seconds, is a spin. Finding an evening is not. */
const SPIN = 0.7
const SPIN_FADES = 0.09

/** What the visitor did this frame that everybody can see, one thing at most. */
export function watch(w: Watch, { visitor, wet, squash, turn, byHand }: Scene, dt: number): Noticed | null {
  let saw: Noticed | null = null
  w.peak = visitor.height > 0 ? Math.max(w.peak, visitor.height) : w.peak
  if (visitor.height <= 0 && w.height > 0) {
    if (wet > IN && w.peak > LEAP) saw = "landed-in-sea"
    w.peak = 0
  }
  w.height = visitor.height
  if (squash > w.squash) saw = "bounced"
  w.squash = squash
  if (wet >= 0.95) w.afloat += dt
  else if (wet < OUT) {
    if (w.afloat > SWIM) saw = "swam"
    w.afloat = 0
  }
  const step = Math.abs(turn - w.turn)
  w.turn = turn
  // The clock on its own wraps round at noon. That isn't a spin.
  w.spun = Math.max(0, w.spun - SPIN_FADES * dt) + (byHand && step < 0.5 ? step : 0)
  if (w.spun > SPIN) {
    saw = "clock-spun"
    w.spun = 0
  }
  return saw
}

/** The same thing noticed again sooner than this is still the same time, in seconds. */
const AGAIN = 5

export type Bother = { ran: number; hit: number }
export const newBother = (): Bother => ({ ran: 0, hit: 0 })

/** Did the visitor just run right past this one? Once each time. */
export function ranPast(b: Bother, at: Vec2, visitor: Visitor, dt: number) {
  b.ran = Math.max(0, b.ran - dt)
  if (!isRunning(visitor) || visitor.height > 1.5 || dist(at, visitor.pos) > STARTLE) return false
  const first = b.ran === 0
  b.ran = AGAIN
  return first
}

/** Did the beach ball just hit this one? Once each time. A ball that rolls up and stops is only visiting. */
export function ballHit(b: Bother, at: Vec2, radius: number, ball: { pos: readonly number[]; vel: readonly number[] } | null, ballRadius: number, ground: number, dt: number) {
  b.hit = Math.max(0, b.hit - dt)
  if (!ball || Math.hypot(ball.vel[0], ball.vel[2]) < 1.5) return false
  const dx = ball.pos[0] - at[0]
  const dz = ball.pos[2] - at[1]
  if (Math.hypot(dx, dz) > radius + ballRadius + 0.12 || ball.pos[1] - ground > 2.6) return false
  const first = b.hit === 0
  b.hit = AGAIN
  return first
}
