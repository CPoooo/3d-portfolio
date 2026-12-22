import { hits, layCourse, type Course } from "./course"
import { FIELD, STEP, fly, newBody, type Body, type Wind } from "./flight"

/** One run, from the first press to the crumple. No drawing and no sound in here. */

/** This many stars fold into a spare sheet, which saves you once. */
export const STARS_PER_SHEET = 15
export const MAX_SHEETS = 2
/** Riding a whole gust with open wings pays this many stars. */
export const RIDE_STARS = 3
/** Below this the glider is in the treetops. */
export const TREETOPS = 0.55
const SAFE_TIME = 1.5
/** The shortest fold. A press that starts and ends between two steps still counts. */
const CREASE = 0.09
/** Until here the treetops bounce you, so holding on too long at the start costs nothing. */
export const SOFT_START = 12
const LOOK_AHEAD = 30

export type Happening =
  | { type: "fold" }
  | { type: "open"; swoop: number }
  | { type: "star"; streak: number; x: number; y: number }
  | { type: "sheet" }
  | { type: "ride"; wind: Wind }
  | { type: "saved" }
  | { type: "crash"; into: "pine" | "cloud" | "treetops" }

export type Run = {
  body: Body
  before: { x: number; y: number }
  course: Course
  held: boolean
  over: boolean
  stars: number
  sheets: number
  streak: number
  /** Seconds left of being untouchable after a spare sheet unfolds. */
  safe: number
  wind: Wind | null
  /** Seconds the wings stay folded even if the press is already over. */
  creased: number
  happenings: Happening[]
}

export function newRun(seed: number): Run {
  const body = newBody()
  const course = layCourse(seed)
  course.layTo(LOOK_AHEAD)
  return {
    body,
    before: { x: body.x, y: body.y },
    course,
    held: false,
    over: false,
    stars: 0,
    sheets: 0,
    streak: 0,
    safe: 0,
    wind: null,
    creased: 0,
    happenings: [],
  }
}

export function press(run: Run, held: boolean): void {
  if (run.over || run.held === held) return
  run.held = held
  if (held) run.creased = CREASE
  run.happenings.push(held ? { type: "fold" } : { type: "open", swoop: run.body.swoop })
}

/** Whole metres flown. */
export const metres = (run: Run) => Math.floor(run.body.x)

function addStars(run: Run, count: number) {
  if (run.sheets >= MAX_SHEETS) {
    // Full: keep the last fold nearly done, so losing a sheet is soon repaired.
    run.stars = Math.min(STARS_PER_SHEET - 1, run.stars + count)
    return
  }
  run.stars += count
  if (run.stars >= STARS_PER_SHEET) {
    run.stars -= STARS_PER_SHEET
    run.sheets++
    run.happenings.push({ type: "sheet" })
  }
}

function touching(run: Run): "pine" | "cloud" | "treetops" | null {
  const { x, y } = run.body
  if (y < TREETOPS) return "treetops"
  for (const o of run.course.obstacles) {
    if (o.x > x + 4) break
    if (hits(o, x, y)) return o.kind
  }
  return null
}

function collect(run: Run) {
  const { x, y } = run.body
  for (const s of run.course.stars) {
    if (s.x > x + 1) break
    if (s.taken) continue
    if (Math.hypot(s.x - x, (s.y - y) * 0.9) < 0.8) {
      s.taken = true
      run.streak++
      run.happenings.push({ type: "star", streak: run.streak, x: s.x, y: s.y })
      addStars(run, 1)
    } else if (s.x < x - 0.9 && s.x > x - 1) {
      run.streak = 0
    }
  }
}

function feelWind(run: Run) {
  const { x, fold } = run.body
  run.wind = run.course.windAt(x)
  for (const g of run.course.gusts) {
    if (x < g.from) break
    if (g.closed) continue
    if (x < g.to) {
      g.ridden += (x - run.before.x) * (1 - fold)
      continue
    }
    g.closed = true
    if (g.ridden > (g.to - g.from) * 0.82) {
      run.happenings.push({ type: "ride", wind: g.wind })
      addStars(run, RIDE_STARS)
    }
  }
}

export function stepRun(run: Run): void {
  if (run.over) return
  const { body, course } = run
  run.before.x = body.x
  run.before.y = body.y
  run.creased = Math.max(0, run.creased - STEP)
  fly(body, run.held || run.creased > 0, course.windAt(body.x))
  course.layTo(body.x + LOOK_AHEAD)
  course.dropBefore(body.x - 12)
  feelWind(run)
  collect(run)

  const hit = touching(run)
  if (body.y < 1.6 && (run.safe > 0 || body.x < SOFT_START)) {
    body.y = Math.max(body.y, TREETOPS)
    body.vy = Math.max(body.vy, 5)
  }
  if (run.safe > 0) {
    run.safe = Math.max(hit ? 0.15 : 0, run.safe - STEP)
    return
  }
  if (!hit) return
  if (run.sheets > 0) {
    run.sheets--
    run.safe = SAFE_TIME
    body.vy = body.y > FIELD * 0.6 ? 0 : 5.5
    run.happenings.push({ type: "saved" })
    return
  }
  run.over = true
  run.held = false
  run.happenings.push({ type: "crash", into: hit })
}
