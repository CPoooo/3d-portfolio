import { FIELD, GLIDER_R, STEP, fly, levelAt, newBody, speedAt, type Body, type Wind } from "./flight"

/**
 * The course is laid by a pathfinder: an unseen glider that flies ahead with
 * the player's own physics. Trees and clouds are placed around the line it
 * flew, so every course can be flown, and paper stars mark that line inside
 * the wind.
 */

export type Pine = { kind: "pine"; x: number; tip: number; half: number; look: number }
export type Cloud = { kind: "cloud"; x: number; y: number; rx: number; ry: number; look: number }
export type Obstacle = Pine | Cloud
export type Gust = { wind: Wind; from: number; to: number; ridden: number; closed: boolean }
export type Star = { x: number; y: number; taken: boolean }

/** Clear sky at the start, long enough to find out what a press does. */
export const RUNWAY = 18
const FIRST_GUST = 30
/** Small clouds tied close to the valance, so climbing and waiting is never a plan. */
const CEILING_FROM = 22
const CEILING_Y = 11.3

export function randomFrom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 0 at the start, near 1 from about 700 units on. */
export function hardness(x: number): number {
  return 1 - Math.exp(-Math.max(0, x) / 300)
}

/** What each notch takes away: room around the line, and metres between one thing and the next. */
const LEVEL_ROOM = 0.03
const LEVEL_SPACING = 0.05

/** 0 until 200, then climbs: the part of the course meant for people who are good at this. */
export function steepness(x: number): number {
  return 1 - Math.exp(-Math.max(0, x - 200) / 350)
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Half-width of a pine at a given depth below its tip. */
export function pineHalfAt(p: Pine, depth: number): number {
  return depth <= 0 ? 0 : Math.min(p.half, depth * 0.36)
}

export function hits(o: Obstacle, x: number, y: number): boolean {
  if (o.kind === "pine") {
    const depth = o.tip - y + GLIDER_R * 0.4
    return depth > 0 && Math.abs(x - o.x) < pineHalfAt(o, depth) * 0.85 + GLIDER_R * 0.7
  }
  const dx = (x - o.x) / (o.rx * 0.86 + GLIDER_R)
  const dy = (y - o.y) / (o.ry * 0.86 + GLIDER_R)
  return dx * dx + dy * dy < 1
}

export type Course = {
  obstacles: Obstacle[]
  gusts: Gust[]
  stars: Star[]
  /** Lay everything up to this distance. */
  layTo(x: number): void
  /** Forget everything behind this distance. */
  dropBefore(x: number): void
  windAt(x: number): Wind | null
}

/** `onPress` hears the step at which the pathfinder presses or lets go. */
export function layCourse(seed: number, onPress?: (step: number) => void): Course {
  const random = randomFrom(seed)
  const obstacles: Obstacle[] = []
  const gusts: Gust[] = []
  const stars: Star[] = []
  /** The pathfinder's recent line, one point per step. */
  let line: { x: number; y: number }[] = []

  const scout: Body = newBody()
  let step = 0
  let held = false
  let dwell = 0
  let target = 6.4
  let legEnd = RUNWAY - 4
  let nextGust = FIRST_GUST
  let gustCount = 0
  let approach: Wind | null = null
  let nextObstacle = RUNWAY
  let nextCeiling = CEILING_FROM
  let lastKind: Obstacle["kind"] = "cloud"
  let starFrom = 0
  let starTo = 0
  let nextStar = 0

  const windAt = (x: number): Wind | null => {
    for (const g of gusts) if (x >= g.from && x < g.to) return g.wind
    return null
  }

  /** Decide where the pathfinder heads next. */
  function planLeg() {
    const x = scout.x
    if (approach) {
      const length = approach === "tail" ? mix(8, 13, random()) : mix(3.6, 5, random()) * (speedAt(x) / 6)
      gusts.push({ wind: approach, from: x, to: x + length, ridden: 0, closed: false })
      starFrom = x + 0.5
      starTo = x + length + 0.4
      nextStar = starFrom
      if (approach === "tail") target = mix(4, 8, random())
      nextGust = x + length + mix(20, 30, random()) * mix(1, 0.75, hardness(x))
      legEnd = x + length
      approach = null
      return
    }
    if (x >= nextGust) {
      // The first three teach one wind each. After that, anything goes.
      const order: Wind[] = ["rise", "tail", "sink"]
      approach = gustCount < 3 ? order[gustCount] : order[Math.floor(random() * 3)]
      gustCount++
      target = approach === "rise" ? mix(2.8, 3.8, random()) : approach === "sink" ? mix(9, 9.8, random()) : mix(4.5, 7.5, random())
      legEnd = x + speedAt(x) * 1.35
      return
    }
    const swing = mix(2.2, 5.2, random()) * mix(0.8, 1.15, hardness(x))
    const up = target < 4.6 || (target < 8 && random() < 0.5)
    target = Math.min(9.8, Math.max(2.7, target + (up ? swing : -swing)))
    legEnd = x + mix(4.5, 8, random())
    if (random() < 0.3 && x > RUNWAY) {
      starFrom = nextStar = x + 1
      starTo = x + 4.2
    }
  }

  /** Lowest and highest the pathfinder flew between two distances. */
  function span(from: number, to: number) {
    let low = Infinity
    let high = -Infinity
    for (let i = line.length - 1; i >= 0 && line[i].x >= from; i--) {
      if (line[i].x > to) continue
      low = Math.min(low, line[i].y)
      high = Math.max(high, line[i].y)
    }
    return { low, high }
  }

  function place(x: number) {
    const hard = hardness(x)
    // The first few leave extra room, so nobody's first flight ends at once.
    const kind = Math.max(0, 1 - (x - RUNWAY) / 45) * 0.9
    const steep = steepness(x)
    const level = levelAt(x)
    const room = GLIDER_R + mix(2.7, 1, hard) - steep * 0.32 - level * LEVEL_ROOM + kind + random() * 0.45
    const half = mix(0.8, 1.15, random())
    const rx = mix(1, 1.55, random())
    const ry = rx * mix(0.5, 0.62, random())
    const near = span(x - rx - 0.5, x + rx + 0.5)
    const tip = near.low - room
    const y = near.high + room + ry
    const pineFits = tip > 1.5
    const cloudFits = y < FIELD - 0.4
    // Later on, some come as a pair: a gap to thread rather than one thing to clear.
    const pair = random() < steep * 0.6 && pineFits && cloudFits
    const wantPine = lastKind === "cloud" ? random() < 0.72 : random() < 0.28
    const look = Math.floor(random() * 1000)
    if (pair) {
      obstacles.push({ kind: "pine", x, tip, half: half + tip * 0.07, look }, { kind: "cloud", x, y, rx, ry, look })
    } else if (pineFits && (wantPine || !cloudFits)) {
      obstacles.push({ kind: "pine", x, tip, half: half + tip * 0.07, look })
      lastKind = "pine"
    } else if (cloudFits) {
      obstacles.push({ kind: "cloud", x, y, rx, ry, look })
      lastKind = "cloud"
    }
    if (x >= nextCeiling && lastKind === "pine" && !pair) {
      const small = { rx: 1.35, ry: 0.8 }
      if (near.high + GLIDER_R + 0.8 < CEILING_Y - small.ry) {
        obstacles.push({ kind: "cloud", x, y: CEILING_Y, ...small, look: look + 1 })
        nextCeiling = x + mix(9, 16, random())
      }
    }
    nextObstacle = x + (mix(7, 3.3, hard) - steep * 0.5 - level * LEVEL_SPACING) * mix(0.85, 1.25, random())
  }

  function advance() {
    if (scout.x >= legEnd) planLeg()
    const wind = windAt(scout.x)
    dwell += STEP
    // Aim a little ahead, and never flutter: a thumb can follow this line.
    const ahead = scout.y + scout.vy * 0.2
    let want = held ? ahead > target - 0.35 : ahead > target + 0.35
    if (wind === "rise") want = ahead > 10.4
    if (wind === "sink") want = false
    if (want !== held && dwell > 0.13) {
      held = want
      dwell = 0
      onPress?.(step)
    }
    fly(scout, held, wind)
    step++
    line.push({ x: scout.x, y: scout.y })
    if (nextStar >= starFrom && nextStar <= starTo && scout.x >= nextStar && starTo > 0) {
      stars.push({ x: scout.x, y: scout.y, taken: false })
      nextStar += 0.95
    }
    if (scout.x > nextObstacle + 2.6) place(nextObstacle)
  }

  return {
    obstacles,
    gusts,
    stars,
    windAt,
    layTo(x) {
      // Obstacles are placed a little behind the pathfinder, so it flies further on.
      while (scout.x < x + 4) advance()
    },
    dropBefore(x) {
      while (obstacles.length && obstacles[0].x < x) obstacles.shift()
      while (gusts.length && gusts[0].to < x) gusts.shift()
      while (stars.length && stars[0].x < x) stars.shift()
      if (line.length > 4000 && line[2000].x < x) line = line.slice(2000)
    },
  }
}
