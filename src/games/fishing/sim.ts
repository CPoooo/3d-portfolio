/**
 * The fishing itself: no drawing, no sound, no clock of its own. Call `step` sixty
 * times for each second of play. The same seed and the same input give the same day.
 *
 * The bay is measured in its own units. `x` runs left and right of the jetty, `v`
 * runs from the jetty (0) to the horizon (10).
 */
import { FISH, rippleOf } from "./fish"

export const STEP = 1 / 60
/** Seconds from first light to last. The sun waits while a catch is on show. */
export const DAY = 120
export const FAR = 10
export const NEAR = 1
/** Seconds for the marker to slide from the jetty to the horizon. */
export const SWEEP = 1.7
export const FLIGHT = 0.55
/** Land this close to a ripple and the fish comes quicker and tires sooner. */
export const PERFECT = 0.6
/** Land inside this and it still comes. */
export const REACH = 1.45
/** The part of the gauge where the reel works best. */
export const GOOD: readonly [number, number] = [0.2, 0.82]
/** Too long at full tension snaps the line. Too long with none frees the hook. */
export const SNAP_AFTER = 0.3
export const SLIP_AFTER = 1.9
const LANDED = 0.7
const BONUS_NEW = 40

export type Sign = {
  id: number
  fish: number
  x: number
  v: number
  vx: number
  /** Counts down to the next hop, for the fish that pop. */
  hop: number
  age: number
  life: number
  /** 0 to 1 between the fish's shortest and longest. */
  size: number
}

export type Mode = "tired" | "pull" | "tell" | "dash" | "leap"

export type Fight = {
  mode: Mode
  /** Seconds left in this mode, and how long it lasts in all. */
  left: number
  span: number
  /** What a "tell" is warning about. */
  next: "dash" | "leap"
  tension: number
  stamina: number
  hot: number
  loose: number
  /** Reeled at any moment of this leap. */
  yanked: boolean
  side: number
  time: number
}

export type Phase = "look" | "aim" | "fly" | "wait" | "fight" | "back" | "show" | "over"

/** What the hooked or curious fish is doing while the float sits there. */
export type Curious = { fish: number; size: number; x: number; v: number; stage: "come" | "nibble" | "bite" | "shy"; left: number; nibbles: number; scares: number; perfect: boolean }

export type Catch = { fish: number; cm: number; points: number; isNew: boolean; wish: boolean; perfect: boolean; record: boolean }

export type Event =
  | { type: "cast" | "nibble" | "bite" | "early" | "missed" | "hooked" | "dash" | "leap" | "splash" | "bow" | "snap" | "slip" | "back" | "evening" | "lastLight" | "over" }
  | { type: "plop"; quality: "perfect" | "good" | "empty" }
  | { type: "tell"; next: "dash" | "leap" }
  | { type: "caught"; catch: Catch }

export type Game = {
  rng: number
  /** Half the width of the bay. The view sets it. */
  half: number
  phase: Phase
  /** Seconds in this phase. */
  t: number
  /** 0 at first light, 1 at last. */
  day: number
  /** The sun doesn't move until the first cast. */
  started: boolean
  signs: Sign[]
  nextId: number
  spawnIn: number
  bag: number[]
  aimX: number
  power: number
  float: { x: number; v: number; fromX: number; fromV: number }
  curious: Curious | null
  fight: Fight | null
  held: boolean
  queued: boolean
  /** Best size in cm for each fish, 0 if never caught. Kept by the journal. */
  best: number[]
  wish: number
  score: number
  catches: Catch[]
  last: Catch | null
  events: Event[]
}

export type Input = { hold: boolean; aimX: number }

export function random(g: { rng: number }) {
  g.rng = (g.rng + 0x6d2b79f5) | 0
  let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const between = (g: Game, a: number, b: number) => a + (b - a) * random(g)
const whole = (g: Game, a: number, b: number) => Math.floor(between(g, a, b + 1))
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))

export const hourOf = (day: number) => (day < 0.36 ? 0 : day < 0.72 ? 1 : 2)

export function newGame(seed: number, half: number, best: readonly number[] = []): Game {
  const g: Game = {
    rng: seed | 0, half, phase: "look", t: 0, day: 0, started: false, signs: [], nextId: 1, spawnIn: 0, bag: [],
    aimX: 0, power: 0, float: { x: 0, v: 0, fromX: 0, fromV: 0 }, curious: null, fight: null, held: false, queued: false,
    best: FISH.map((_, i) => best[i] ?? 0), wish: 0, score: 0, catches: [], last: null, events: [],
  }
  newDay(g)
  return g
}

/** Another day in the same bay. The journal stays, the tally doesn't. */
export function newDay(g: Game) {
  Object.assign(g, { phase: "look", t: 0, day: 0, started: false, signs: [], spawnIn: 1.2, bag: [], aimX: 0, power: 0, curious: null, fight: null, queued: false, score: 0, catches: [], last: null })
  g.wish = whole(g, 0, 3)
  // The first ripple is always an easy one, straight ahead.
  g.signs.push(sign(g, 0, between(g, -0.8, 0.8), between(g, 4.4, 5.4)))
}

function sign(g: Game, fish: number, x: number, v: number): Sign {
  const way = x > 0 ? -1 : 1
  return {
    id: g.nextId++, fish, x, v, vx: rippleOf(fish) === 2 ? way * between(g, 0.7, 1.05) : 0,
    hop: 1.2, age: 0, life: between(g, 11, 18), size: random(g),
  }
}

/** Each of the four ripples comes round in turn, and big fish keep to deep water. */
function spawn(g: Game) {
  if (!g.bag.length) {
    g.bag = [0, 1, 2, 3]
    for (let i = 3; i > 0; i--) {
      const j = whole(g, 0, i)
      ;[g.bag[i], g.bag[j]] = [g.bag[j], g.bag[i]]
    }
  }
  const ripple = g.bag.pop()!
  let x = 0
  let v = 0
  for (let tries = 0; tries < 12; tries++) {
    x = between(g, -g.half + 0.5, g.half - 0.5)
    v = between(g, 2.6, 9.2)
    if (g.signs.every((s) => Math.hypot(s.x - x, s.v - v) > 2.4)) break
  }
  const deep = (v - 2.6) / 6.6
  const roll = random(g)
  let rarity = roll < 0.06 + deep * 0.3 ? 2 : roll < 0.38 + deep * 0.34 ? 1 : 0
  const hour = hourOf(g.day)
  const lives = (r: number) => FISH[ripple * 3 + r].hours.includes(hour)
  // Now and then the bay is kind to an unfinished journal.
  if (random(g) < 0.3) {
    const missing = [0, 1, 2].filter((r) => lives(r) && !g.best[ripple * 3 + r])
    if (missing.length) rarity = missing[whole(g, 0, missing.length - 1)]
  }
  while (!lives(rarity)) rarity--
  g.signs.push(sign(g, ripple * 3 + rarity, x, v))
}

function water(g: Game) {
  for (const s of g.signs) {
    s.age += STEP
    const ripple = rippleOf(s.fish)
    if (ripple === 2) {
      s.x += s.vx * STEP
      if (Math.abs(s.x) > g.half - 0.4) s.vx = -Math.sign(s.x) * Math.abs(s.vx)
    } else if (ripple === 1 && (s.hop -= STEP) <= 0) {
      s.hop = between(g, 1.25, 1.7)
      const turn = between(g, 0, Math.PI * 2)
      s.x = clamp(s.x + Math.cos(turn) * 1.1, -g.half + 0.5, g.half - 0.5)
      s.v = clamp(s.v + Math.sin(turn) * 0.9, 2.2, 9.4)
    }
  }
  g.signs = g.signs.filter((s) => s.age < s.life)
  const room = g.half > 5 ? 4 : 3
  if (g.day < 1 && g.signs.length < room && (g.spawnIn -= STEP) <= 0) {
    spawn(g)
    g.spawnIn = between(g, 0.8, 2)
  }
}

function go(g: Game, phase: Phase) {
  g.phase = phase
  g.t = 0
}

function pullIn(g: Game) {
  g.curious = null
  g.fight = null
  g.queued = false
  g.float.fromX = g.float.x
  g.float.fromV = g.float.v
  g.events.push({ type: "back" })
  go(g, "back")
}

function land(g: Game) {
  let near: Sign | null = null
  let gap = REACH
  for (const s of g.signs) {
    const d = Math.hypot(s.x - g.float.x, s.v - g.float.v)
    if (d < gap) [near, gap] = [s, d]
  }
  const perfect = gap <= PERFECT
  g.events.push({ type: "plop", quality: near ? (perfect ? "perfect" : "good") : "empty" })
  go(g, "wait")
  if (!near) return
  g.signs = g.signs.filter((s) => s !== near)
  const [lo, hi] = FISH[near.fish].nibbles
  g.curious = { fish: near.fish, size: near.size, x: near.x, v: near.v, stage: "come", left: 0, nibbles: perfect ? lo : whole(g, lo, hi), scares: 0, perfect }
}

function wait(g: Game, press: boolean) {
  const c = g.curious
  if (!c) {
    if (press || (g.day >= 1 && g.t > 0.6)) pullIn(g)
    return
  }
  const fish = FISH[c.fish]
  if (press && c.stage === "bite") {
    g.events.push({ type: "hooked" })
    g.curious = c
    g.fight = { mode: "tired", left: 0.9, span: 0.9, next: "dash", tension: 0.35, stamina: c.perfect ? 0.85 : 1, hot: 0, loose: 0, yanked: false, side: random(g) < 0.5 ? -1 : 1, time: 0 }
    go(g, "fight")
    return
  }
  if (press) {
    g.events.push({ type: "early" })
    if (++c.scares > 1) return pullIn(g)
    c.stage = "shy"
    c.left = 1
    return
  }
  if (c.stage === "come") {
    const dx = g.float.x - c.x
    const dv = g.float.v - c.v
    const d = Math.hypot(dx, dv)
    if (d > 0.12) {
      const move = Math.min(d, 2 * STEP)
      c.x += (dx / d) * move
      c.v += (dv / d) * move
      return
    }
    c.stage = "nibble"
    c.left = between(g, 0.45, 0.9)
    return
  }
  if ((c.left -= STEP) > 0) {
    // A shy fish drops back a little before it dares again.
    if (c.stage === "shy") c.v += 0.5 * STEP
    return
  }
  if (c.stage === "shy") c.stage = "come"
  else if (c.stage === "nibble") {
    if (c.nibbles-- > 0) {
      g.events.push({ type: "nibble" })
      c.left = between(g, 0.55, 1.15)
    } else {
      g.events.push({ type: "bite" })
      c.stage = "bite"
      c.left = fish.window
    }
  } else {
    g.events.push({ type: "missed" })
    pullIn(g)
  }
}

/** How hard the fish pulls in each mode, before its own strength. */
const FORCE: Record<Mode, number> = { tired: 0.12, pull: 0.45, tell: 0.3, dash: 0.95, leap: 0.2 }

function turn(g: Game, f: Fight, mode: Mode, span: number) {
  f.mode = mode
  f.left = f.span = span
}

function fight(g: Game, hold: boolean) {
  const f = g.fight!
  const c = g.curious!
  const fish = FISH[c.fish]
  f.time += STEP
  if ((f.left -= STEP) <= 0) {
    if (f.mode === "tell") {
      g.events.push({ type: f.next })
      f.yanked = false
      if (random(g) < 0.6) f.side = -f.side
      turn(g, f, f.next, f.next === "leap" ? 0.8 : between(g, 0.7, 1.2) * (0.6 + 0.4 * f.stamina))
    } else if (f.mode === "dash" || f.mode === "leap") {
      if (f.mode === "leap") {
        g.events.push({ type: "splash" })
        if (!f.yanked) {
          // Giving it line while it's in the air takes the fight out of it.
          f.stamina = Math.max(0, f.stamina - 0.22)
          g.events.push({ type: "bow" })
        }
      }
      turn(g, f, "pull", between(g, 0.7, 1.4))
    } else if (f.mode === "pull") turn(g, f, "tired", between(g, 1, 1.8) + (1 - f.stamina) * 1.2)
    else {
      f.next = random(g) < fish.leaps ? "leap" : "dash"
      g.events.push({ type: "tell", next: f.next })
      turn(g, f, "tell", 0.5)
    }
  }
  f.stamina = Math.max(0, f.stamina - 0.035 * STEP)
  const force = FORCE[f.mode] * fish.strength * (0.55 + 0.45 * f.stamina)
  if (f.mode === "leap" && hold && f.span - f.left > 0.18) f.yanked = true

  const target = hold ? (f.mode === "leap" ? 1.3 : 0.42 + force * 0.85) : force * 0.4
  f.tension += (target - f.tension) * (1 - Math.exp(-(target > f.tension ? 2.6 : 3.4) * STEP))
  f.tension = clamp(f.tension, 0, 1)

  const inZone = f.tension >= GOOD[0] && f.tension <= GOOD[1]
  c.v += (hold ? -1.3 * (1 - 0.95 * Math.min(1, force)) * (inZone ? 1 : 0.55) : force * 1.1) * STEP
  c.v = Math.min(c.v, FAR + 0.4)
  const run = f.mode === "dash" ? 1.5 : f.mode === "tired" ? 0.15 : 0.45
  c.x += f.side * run * STEP
  // The nearer it gets, the straighter it comes to the jetty.
  c.x += (0 - c.x) * (c.v < 4 ? 1.1 : 0.12) * STEP
  if (Math.abs(c.x) > g.half - 0.3) {
    c.x = clamp(c.x, -g.half + 0.3, g.half - 0.3)
    f.side = -f.side
  }
  g.float.x = c.x
  g.float.v = c.v

  f.hot = f.tension > 0.94 ? f.hot + STEP : Math.max(0, f.hot - STEP * 2)
  f.loose = f.tension < 0.05 ? f.loose + STEP : 0
  if (f.hot > SNAP_AFTER) {
    g.events.push({ type: "snap" })
    pullIn(g)
  } else if (f.loose > SLIP_AFTER) {
    g.events.push({ type: "slip" })
    pullIn(g)
  } else if (c.v <= LANDED && f.mode !== "leap") caught(g)
}

function caught(g: Game) {
  const c = g.curious!
  const fish = FISH[c.fish]
  const cm = Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * c.size)
  const wish = rippleOf(c.fish) === g.wish
  const isNew = !g.best[c.fish]
  let points = fish.points * (0.8 + 0.5 * c.size) * (c.perfect ? 1.2 : 1) * (wish ? 2 : 1)
  points = Math.round(points / 5) * 5 + (isNew ? BONUS_NEW : 0)
  const done: Catch = { fish: c.fish, cm, points, isNew, wish, perfect: c.perfect, record: !isNew && cm > g.best[c.fish] }
  g.best[c.fish] = Math.max(g.best[c.fish], cm)
  g.score += points
  g.catches.push(done)
  g.last = done
  g.curious = null
  g.fight = null
  g.events.push({ type: "caught", catch: done })
  go(g, "show")
}

/** One sixtieth of a second. Read `g.events` afterwards; the next step clears them. */
export function step(g: Game, input: Input) {
  g.events = []
  const press = input.hold && !g.held
  const release = !input.hold && g.held
  g.held = input.hold
  if (g.phase === "over") return
  g.t += STEP
  if (g.phase !== "show") {
    water(g)
    if (g.started && g.day < 1) {
      const was = g.day
      g.day = Math.min(1, g.day + STEP / DAY)
      if (hourOf(was) < 2 && hourOf(g.day) === 2) g.events.push({ type: "evening" })
      if (was < 0.9 && g.day >= 0.9) g.events.push({ type: "lastLight" })
    }
  }
  switch (g.phase) {
    case "look":
      g.aimX = clamp(input.aimX, -g.half, g.half)
      if (g.day >= 1) {
        g.events.push({ type: "over" })
        go(g, "over")
      } else if (press || (g.queued && input.hold)) {
        g.queued = false
        g.power = 0
        go(g, "aim")
      }
      break
    case "aim": {
      g.aimX = clamp(input.aimX, -g.half, g.half)
      // Out to the horizon and back again, until you let go.
      const way = (g.t / SWEEP) % 2
      g.power = way < 1 ? way : 2 - way
      if (release) {
        if (g.t < 0.12) go(g, "look")
        else {
          g.started = true
          g.float = { x: g.aimX, v: markerV(g.power), fromX: 0, fromV: 0 }
          g.events.push({ type: "cast" })
          go(g, "fly")
        }
      }
      break
    }
    case "fly":
      if (g.t >= FLIGHT) land(g)
      break
    case "wait":
      wait(g, press)
      break
    case "fight":
      fight(g, input.hold)
      break
    case "back":
      if (press) g.queued = true
      if (g.t > 0.4) go(g, "look")
      break
    case "show":
      if (press && g.t > 0.5) go(g, "look")
      break
  }
}

export const markerV = (power: number) => NEAR + (FAR - 0.4 - NEAR) * power

/** The hand came off without meaning to: a call, a lost pointer, a hidden tab. */
export function letGo(g: Game) {
  g.held = false
  g.queued = false
  if (g.phase === "aim") go(g, "look")
  if (g.fight) {
    g.fight.tension = 0.35
    g.fight.loose = -1
    g.fight.hot = 0
  }
}

/** A word for the day, from its tally. */
export function verdict(score: number) {
  if (score >= 1300) return "The bay will talk about this"
  if (score >= 800) return "A splendid haul"
  if (score >= 350) return "A good day out"
  if (score > 0) return "A quiet day"
  return "Lovely weather, though"
}
