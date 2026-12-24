import {
  BURST, CHAIN_GAP, FIRST_PEARLS, KINDS, LANES, MAX_MULTIPLIER, MAX_SAND, MUZZLE, PEARLS, PEBBLE_SPEED, UPGRADES, WALL,
  fireGap, pearlsNeeded, pebbleDamage, type Kind, type Levels, type UpgradeId,
} from "./rules"
import { seeded, type Random } from "@/lib/random"
import { lowWater, stepWater, tideTimes, turn, type TidePhase, type Water } from "./water"
import { buildWave, toughness, type Arrival } from "./waves"

/**
 * The whole game with no screen, no clock and no sound. `step` moves it on by a
 * fixed slice of time and leaves what happened in `events`, which the drawing
 * and the sound read.
 */
export type Creature = {
  id: number
  kind: Kind
  /** The lane it is in or moving to. `x` slides there. */
  lane: number
  x: number
  y: number
  hp: number
  maxHp: number
  stranded: boolean
  /** Seconds since it was last hit, for the flash and the squash. */
  sinceHit: number
  sidleIn: number
}

export type Pebble = { x: number; y: number; damage: number; through: number; hit: number[] }

export type Status = "ready" | "play" | "cards" | "over"

export type TideEvent =
  | { type: "throw"; x: number }
  | { type: "hit" | "tink"; x: number; y: number }
  | { type: "pop"; kind: Kind; x: number; y: number; stranded: boolean; points: number; chain: number }
  | { type: "burst"; x: number; y: number }
  | { type: "strand"; x: number; y: number }
  | { type: "bite"; lane: number; left: number }
  | { type: "breach"; lane: number }
  | { type: "tide"; phase: TidePhase }
  | { type: "undertow" }
  | { type: "charged" }
  | { type: "wave"; wave: number }
  | { type: "clear"; wave: number; bonus: number }

export type Game = {
  status: Status
  random: Random
  wave: number
  score: number
  sand: number[]
  /** The lane asked for, and where the bucket has got to. */
  lane: number
  x: number
  reload: number
  throws: number
  levels: Levels
  pearls: number
  chain: number
  chainLeft: number
  water: Water
  arrivals: Arrival[]
  time: number
  /** A breath between the last pop and the cards. */
  clearIn: number
  creatures: Creature[]
  pebbles: Pebble[]
  offer: UpgradeId[]
  nextId: number
  events: TideEvent[]
}

/** Water line once the whole beach is under. */
export const DROWNED = 128
const CLEAR_PAUSE = 1.1
/** How much of the tide's own speed a creature picks up, coming in and going out. */
const FLOOD_CARRY = 0.62
const EBB_CARRY = 0.12
export const COMB_POINTS = 250

export function newGame(seed: number): Game {
  return {
    status: "ready",
    random: seeded(seed),
    wave: 0,
    score: 0,
    sand: Array.from({ length: LANES }, () => MAX_SAND),
    lane: 2,
    x: 2,
    reload: 0,
    throws: 0,
    levels: { quick: 0, heavy: 0, skip: 0, fan: 0, sand: 0, pearl: 0, slack: 0, comb: 0 },
    pearls: FIRST_PEARLS,
    chain: 0,
    chainLeft: 0,
    water: lowWater(),
    arrivals: [],
    time: 0,
    clearIn: CLEAR_PAUSE,
    creatures: [],
    pebbles: [],
    offer: [],
    nextId: 1,
    events: [],
  }
}

export function startWave(g: Game) {
  g.wave += 1
  g.status = "play"
  g.time = 0
  g.clearIn = CLEAR_PAUSE
  g.offer = []
  g.arrivals = buildWave(g.wave, g.random)
  turn(g.water, "low", 0.6)
  g.events.push({ type: "wave", wave: g.wave })
}

export function aim(g: Game, lane: number) {
  g.lane = Math.max(0, Math.min(LANES - 1, Math.round(lane)))
}

export const multiplier = (chain: number) => Math.min(MAX_MULTIPLIER, 1 + Math.floor(chain / 4))

export const undertowReady = (g: Game) => g.status === "play" && g.pearls >= pearlsNeeded(g.levels)

/** Spend the pearls to drag the sea back out, whatever the tide is doing. */
export function undertow(g: Game): boolean {
  if (!undertowReady(g)) return false
  g.pearls = 0
  turn(g.water, "ebb", 0.55)
  g.events.push({ type: "undertow" })
  return true
}

export function choose(g: Game, id: UpgradeId): boolean {
  if (g.status !== "cards" || !g.offer.includes(id)) return false
  g.levels[id] += 1
  if (id === "sand") g.sand = g.sand.map((n) => Math.min(MAX_SAND, n + 1))
  if (id === "comb") g.score += COMB_POINTS
  startWave(g)
  return true
}

function makeOffer(g: Game): UpgradeId[] {
  const open = (Object.keys(UPGRADES) as UpgradeId[]).filter(
    (id) => id !== "comb" && g.levels[id] < UPGRADES[id].max && (id !== "sand" || g.sand.some((n) => n < MAX_SAND)),
  )
  const offer: UpgradeId[] = []
  // With a bare lane, the rebuild is always one of the three.
  if (g.sand.includes(0)) offer.push("sand")
  while (offer.length < 3 && offer.length < open.length) {
    const id = open[Math.floor(g.random() * open.length)]
    if (!offer.includes(id)) offer.push(id)
  }
  // Late in the endless part there may be nothing left to improve.
  if (offer.length < 3) offer.push("comb")
  return offer
}

function pop(g: Game, c: Creature) {
  g.chain += 1
  g.chainLeft = CHAIN_GAP
  const points = KINDS[c.kind].points * multiplier(g.chain) * (c.stranded ? 2 : 1)
  g.score += points
  g.events.push({ type: "pop", kind: c.kind, x: c.x, y: c.y, stranded: c.stranded, points, chain: g.chain })
  const need = pearlsNeeded(g.levels)
  if (g.pearls < need) {
    g.pearls = Math.min(need, g.pearls + (c.stranded ? PEARLS.stranded : PEARLS.afloat))
    if (g.pearls === need) g.events.push({ type: "charged" })
  }
  if (c.kind === "puffer") {
    g.events.push({ type: "burst", x: c.x, y: c.y })
    for (const other of g.creatures) {
      const near = Math.abs(other.x - c.x) <= BURST.lanes && Math.abs(other.y - c.y) <= BURST.reach
      if (near && other.hp > 0) hurt(g, other, BURST.damage)
    }
  }
}

function hurt(g: Game, c: Creature, damage: number) {
  c.hp -= damage
  c.sinceHit = 0
  if (c.hp <= 0) pop(g, c)
  else g.events.push({ type: "hit", x: c.x, y: c.y + KINDS[c.kind].reach * 0.6 })
}

function throwPebbles(g: Game, dt: number) {
  g.reload -= dt
  // Only from the middle of a lane, so a throw always goes where it looks.
  if (g.reload > 0 || Math.abs(g.x - g.lane) > 0.18) return
  g.reload = fireGap(g.levels)
  g.throws += 1
  const damage = pebbleDamage(g.levels)
  const add = (x: number, d: number) =>
    g.pebbles.push({ x, y: MUZZLE, damage: d, through: g.levels.skip, hit: [] })
  add(g.lane, damage)
  if (g.levels.fan > 0 && g.throws % 3 === 0) {
    for (const x of [g.lane - 1, g.lane + 1]) if (x >= 0 && x < LANES) add(x, g.levels.fan > 1 ? damage : 1)
  }
  g.events.push({ type: "throw", x: g.lane })
}

function movePebbles(g: Game, dt: number) {
  for (const p of g.pebbles) {
    p.y -= PEBBLE_SPEED * dt
    // The one furthest down the beach is hit first.
    let target: Creature | null = null
    for (const c of g.creatures) {
      const k = KINDS[c.kind]
      if (c.hp <= 0 || c.y < 1 || p.hit.includes(c.id)) continue
      if (Math.abs(c.x - p.x) > k.half + 0.12 || Math.abs(c.y - p.y) > k.reach) continue
      if (!target || c.y > target.y) target = c
    }
    if (!target) continue
    p.hit.push(target.id)
    if (KINDS[target.kind].armoured && !target.stranded) {
      g.events.push({ type: "tink", x: target.x, y: target.y + 3 })
      target.sinceHit = 0
      p.through = -1
      continue
    }
    hurt(g, target, p.damage * (target.kind === "whale" && target.stranded ? 2 : 1))
    p.through -= 1
  }
  g.pebbles = g.pebbles.filter((p) => p.y > 0 && p.through >= 0)
}

function sidle(g: Game, c: Creature, dt: number) {
  const { sidle: every, half } = KINDS[c.kind]
  if (every) {
    c.sidleIn -= dt
    if (c.sidleIn <= 0) {
      c.sidleIn = every * (0.8 + g.random() * 0.4)
      const edge = Math.floor(half)
      const step = g.random() < 0.5 ? -1 : 1
      const lane = c.lane + step
      c.lane = lane < edge || lane > LANES - 1 - edge ? c.lane - step : lane
    }
  }
  const slide = 2.2 * dt
  c.x += Math.max(-slide, Math.min(slide, c.lane - c.x))
}

/** Returns false when the sea got in. */
function bite(g: Game, c: Creature): boolean {
  const wide = Math.floor(KINDS[c.kind].half)
  for (let lane = c.lane - wide; lane <= c.lane + wide; lane++) {
    if (g.sand[lane] === 0) {
      g.status = "over"
      g.pebbles = []
      g.events.push({ type: "breach", lane })
      return false
    }
    g.sand[lane] -= 1
    g.events.push({ type: "bite", lane, left: g.sand[lane] })
  }
  g.chain = 0
  return true
}

function moveCreatures(g: Game, dt: number) {
  const { line, speed } = g.water
  for (const c of g.creatures) {
    const k = KINDS[c.kind]
    c.sinceHit += dt
    const dry = c.y > line
    if (dry && !k.walk && !c.stranded) g.events.push({ type: "strand", x: c.x, y: c.y })
    // A crab on the sand is out of the water, so it scores as stranded, but it walks.
    c.stranded = dry
    if (dry) {
      c.y += k.walk * dt
      if (k.walk) sidle(g, c, dt)
    } else {
      // The flood carries them in. The ebb pulls them back, but slower than it runs.
      const heavy = c.kind === "whale" ? 0.6 : 1
      c.y += (k.swim + speed * (speed > 0 ? FLOOD_CARRY : EBB_CARRY) * heavy) * dt
      sidle(g, c, dt)
    }
    if (c.y >= WALL) {
      if (!bite(g, c)) return
      if (c.kind === "whale") c.y = WALL - 45
      else c.hp = 0
    }
  }
}

/** The sea keeps moving behind the title, and comes all the way in at the end. */
function idle(g: Game, dt: number) {
  if (g.status === "ready") stepWater(g.water, tideTimes(1, 0), dt)
  else if (g.status === "over") {
    g.water.line = Math.min(DROWNED, g.water.line + 34 * dt)
    for (const c of g.creatures) c.stranded = c.y > g.water.line
  }
}

export function step(g: Game, dt: number) {
  if (g.status !== "play") return idle(g, dt)
  g.time += dt

  const slide = 16 * dt
  g.x += Math.max(-slide, Math.min(slide, g.lane - g.x))
  if (g.chainLeft > 0 && (g.chainLeft -= dt) <= 0) g.chain = 0

  const entered = stepWater(g.water, tideTimes(g.wave, g.levels.slack), dt)
  if (entered) g.events.push({ type: "tide", phase: entered })

  while (g.arrivals.length && g.arrivals[0].at <= g.time) {
    const a = g.arrivals.shift()!
    const hp = toughness(g.wave, a.kind)
    g.creatures.push({
      id: g.nextId++, kind: a.kind, lane: a.lane, x: a.lane, y: a.y, hp, maxHp: hp,
      stranded: false, sinceHit: 9, sidleIn: (KINDS[a.kind].sidle ?? 0) * (0.5 + g.random()),
    })
  }

  throwPebbles(g, dt)
  movePebbles(g, dt)
  moveCreatures(g, dt)
  g.creatures = g.creatures.filter((c) => c.hp > 0)
  if ((g.status as Status) === "over") return

  if (!g.arrivals.length && !g.creatures.length && (g.clearIn -= dt) <= 0) {
    const bonus = g.sand.reduce((sum, n) => sum + n, 0) * 10
    g.score += bonus
    g.pebbles = []
    g.status = "cards"
    g.offer = makeOffer(g)
    g.events.push({ type: "clear", wave: g.wave, bonus })
  }
}
