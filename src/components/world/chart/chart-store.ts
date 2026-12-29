/**
 * The chart and the way there: how far the view has risen, where you're headed
 * and what you've seen. Changed every frame without React, like `world`.
 */
import { clampZoom, ZOOM_MAX, type Vec2 } from "@/lib/walk"
import { moorAt, TOP_SPEED, type Boat } from "../boat/boat"
import { hullShape } from "../boat/hull"
import { MOORING_ANGLE, putAboard, putAshore, sea } from "../boat/sail-store"
import { coastOf } from "../boat/sea"
import { atAnchor, deck } from "../deck/deck-state"
import { now, walkToPoint, world, worldStore } from "../store"
import { fly, flyHome, flying, onGoingHome } from "../travel/travel-store"
import { ISLES, outline, type IsleId } from "./isles"
import { planRoute, progress, type Route } from "./route"

export type Dest = "home" | IsleId

export const NAMES: Record<Dest, string> = { home: "Home", ...(Object.fromEntries(ISLES.map((i) => [i.id, i.name])) as Record<IsleId, string>) }

type Course = {
  to: Dest
  route: Route
  /** Distance along the route the boat has made. */
  made: number
  /** When it was laid, in seconds of sea time, for the unrolling. */
  laid: number
}

export const chart = {
  /** 0 is the world, 1 is the open chart. */
  pull: 0,
  /** Where the pull is settling, or null while fingers hold it. */
  goal: 0 as 0 | 1 | null,
  pinchedAt: -Infinity,
  /** Fingers on the screen. Two of them hold the view where it is. */
  fingers: 0,
  /** Where the pull was when the fingers came down. */
  held: 0,
  picked: null as Dest | null,
  course: null as Course | null,
  /** Water you have sailed through. */
  track: [] as Vec2[],
  seen: new Set<Dest>(["home"]),
}

const listeners = new Set<() => void>()
let version = 0
export function tellChart() {
  version++
  listeners.forEach((l) => l())
}
export const chartStore = {
  get: () => version,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

/* ----------------------------------------------------------------- opening */

/** Zoomed out past here, the view starts to rise into the chart. */
const RISE_AT = 2
/** Pull per doubling of the pinch. */
const PULL = 0.85
/** Milliseconds without a turn of the wheel before it settles. */
const HELD = 140
/** Moved this far, up or down, it carries on by itself; less, and it goes back. */
const COMMIT = 0.2

/** Zoom by a factor (more than 1 is further away). What the pinch and the wheel call. */
export function zoomBy(factor: number) {
  if (flying()) return
  // Through the spyglass it brings things closer, and never the map.
  if (deck.doing === "spyglass") {
    deck.power = Math.min(1.9, Math.max(0.55, deck.power * factor))
    return
  }
  // At the paint table you come closer, or stand back, but never as far as the map.
  if (deck.doing === "paint") {
    world.zoom = Math.min(RISE_AT, clampZoom(world.zoom * factor))
    return
  }
  const want = world.zoom * factor
  if (chart.pull === 0 && want <= RISE_AT) {
    world.zoom = clampZoom(want)
    return
  }
  if (chart.goal !== null) chart.held = chart.pull
  const excess = chart.pull === 0 ? want / Math.max(RISE_AT, world.zoom) : factor
  chart.pull = Math.min(1, Math.max(0, chart.pull + Math.log2(Math.max(excess, 0.01)) * PULL))
  world.zoom = Math.min(ZOOM_MAX, RISE_AT)
  chart.goal = null
  chart.pinchedAt = now()
}

export function openChart() {
  if (flying()) return
  worldStore.open(null)
  if (deck.doing === "spyglass") deck.doing = null
  chart.goal = 1
}

export function closeChart() {
  chart.goal = 0
  if (world.zoom >= RISE_AT) world.zoom = 1
}

export function pickIsle(to: Dest) {
  chart.picked = to
  tellChart()
}

export const toggleChart = () => (chart.goal === 1 ? closeChart() : openChart())

/** Nobody walks or steers while the view is up in the air. */
export const busy = () => flying() || chart.pull > 0.12

/** How fast it settles, per second. */
const SETTLE = 6.5

export function stepChart(dt: number) {
  if (chart.goal === null && chart.fingers < 2 && now() - chart.pinchedAt > HELD) {
    if (chart.held > 0.5 ? chart.pull > 1 - COMMIT : chart.pull > COMMIT) openChart()
    else closeChart()
  }
  if (chart.goal !== null && chart.pull !== chart.goal) {
    const left = chart.goal - chart.pull
    // Eases in at the end, but never crawls.
    const step = Math.max(Math.abs(left) * (1 - Math.exp(-SETTLE * dt)), 0.35 * dt)
    chart.pull = Math.abs(left) <= step ? chart.goal : chart.pull + Math.sign(left) * step
    if (chart.pull === chart.goal) {
      if (chart.goal === 0) chart.picked = null
      tellChart()
    }
  }
}

/* ------------------------------------------------------------------- places */

/** Every coast the boat knows: home first, because it is the only one with ground to walk on yet. */
export const isleCoasts = () => ISLES.map((i) => coastOf(i.x, i.z, i.shore))

/** Where the boat ties up at a place. */
export function mooringAt(to: Dest): Boat {
  const i = ISLES.findIndex((isle) => isle.id === to)
  return moorAt(sea.water.coasts[i + 1], i < 0 ? MOORING_ANGLE : ISLES[i].moor)
}

const here = (): Vec2 => [sea.boat.x, sea.boat.z]

function lay(to: Dest): Course {
  const { x, z } = mooringAt(to)
  return { to, route: planRoute(here(), [x, z], sea.water.coasts, sea.water.edge), made: 0, laid: sea.water.t }
}

/** Seconds by boat from where it floats, or on the way there. */
export function secondsTo(to: Dest) {
  const { course } = chart
  const left = course?.to === to ? course.route.length - course.made : lay(to).route.length
  return Math.max(1, Math.round(left / (TOP_SPEED * 0.92)))
}

/** Lay the ribbon and go back to the water. On foot you walk to the boat first. */
export function sailTo(to: Dest) {
  chart.course = lay(to)
  closeChart()
  if (sea.aboard) face(chart.course.route)
  else {
    const { x, z } = sea.boat
    const [coast] = sea.water.coasts
    const d = Math.hypot(x - coast.x, z - coast.z)
    // The nearest dry spot to the boat, if it lies off the island you're standing on.
    const k = Math.max(0, d - 4) / d
    walkToPoint([coast.x + (x - coast.x) * k, coast.z + (z - coast.z) * k])
  }
  tellChart()
}

/** Look the way the ribbon goes, while the chart still covers the view: up on the stick then follows it. */
function face({ points }: Route) {
  const [x, z] = points[Math.min(points.length - 1, 10)]
  world.view = { yaw: Math.atan2(x - sea.boat.x, z - sea.boat.z) + Math.PI, tilt: 0 }
}

export function dropCourse() {
  chart.course = null
  tellChart()
}

/** Go at once: the boat folds up, flies there and unfolds on the water. */
export function goNow(to: Dest) {
  if (to === "home") return goHome()
  const at = mooringAt(to)
  dropCourse()
  closeChart()
  return fly({
    to: { pos: [at.x, at.z], heading: at.heading },
    ...craft(),
    after: hullShape,
    swap: () => {
      Object.assign(sea.boat, at)
      putAboard()
      visit(to)
    },
  })
}

/** What folds: the boat you're in, or a sheet of card from nowhere. */
const craft = () => (sea.aboard ? { before: atAnchor() && deck.run ? deck.run.shape : hullShape, up: sea.float.y } : {})

export function goHome() {
  dropCourse()
  closeChart()
  return flyHome(craft())
}

// The boat comes home with you, whichever way you went.
onGoingHome(() => {
  if (!sea.water.coasts.length) return
  Object.assign(sea.boat, mooringAt("home"))
  putAshore()
})

/* ------------------------------------------------------------------ sailing */

/** This far off the ribbon, it is laid again from where you are. */
const LOST = 15
/** This close to the end, you're there. */
const THERE = 7
/** Points of the track are this far apart, and there are at most this many. */
const TRACK = { step: 18, most: 260 } as const
/** Close enough to an island to have seen it. */
const SIGHT = 16

function visit(to: Dest) {
  if (chart.seen.has(to)) return
  chart.seen.add(to)
  save()
  tellChart()
}

/** Follow the ribbon and draw the track. Called while sailing. */
export function stepCourse() {
  const p = here()
  const last = chart.track[chart.track.length - 1]
  if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > TRACK.step) {
    chart.track.push(p)
    // Full: thin out the older half rather than forget it.
    if (chart.track.length > TRACK.most) chart.track = chart.track.filter((_, i) => i % 2 || i > TRACK.most / 2)
    save()
  }
  sea.water.coasts.forEach((c, i) => {
    if (Math.hypot(c.x - p[0], c.z - p[1]) < c.reach + SIGHT) visit(i ? ISLES[i - 1].id : "home")
  })
  const { course } = chart
  if (!course) return
  const { along, off } = progress(course.route, p, course.made)
  course.made = Math.max(course.made, along)
  if (course.route.length - course.made < THERE) {
    dropCourse()
  } else if (off > LOST) {
    chart.course = lay(course.to)
    tellChart()
  }
}

/* ------------------------------------------------------------------- memory */

const KEY = "cp-chart"

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ track: chart.track.map(([x, z]) => [Math.round(x), Math.round(z)]), seen: [...chart.seen] }))
  } catch {}
}

/** What this visitor has sailed before, from their own device. */
export function recall() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as { track?: unknown; seen?: unknown } | null
    if (Array.isArray(kept?.track))
      chart.track = kept.track.filter((p): p is Vec2 => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)).slice(-TRACK.most)
    if (Array.isArray(kept?.seen)) for (const id of kept.seen) if (id in NAMES) chart.seen.add(id as Dest)
  } catch {}
}

/* ------------------------------------------------------------------- drawing */

/** Small islands are drawn bigger than life, or a thumb could never hit one. */
export function growth(reach: number) {
  return Math.min(2.5, Math.max(1, 62 / reach))
}

/** Moves a spot of sea out of the way of an island drawn bigger than life, so a boat at its beach is still at its beach. `k` is how much of the growing has happened. */
export function warp(p: Vec2, k = 1): Vec2 {
  for (const c of sea.water.coasts) {
    const [dx, dz] = [p[0] - c.x, p[1] - c.z]
    const d = Math.hypot(dx, dz)
    const g = 1 + (growth(c.reach) - 1) * k
    const far = c.reach * g * 1.7
    if (g <= 1 || d === 0 || d >= far) continue
    const r = d <= c.reach ? d * g : c.reach * g + ((d - c.reach) * (far - c.reach * g)) / (far - c.reach)
    return [c.x + (dx / d) * r, c.z + (dz / d) * r]
  }
  return p
}

/** Each island's coast at the size the chart draws it. */
export function drawnCoasts() {
  return sea.water.coasts.map((c, i) => {
    const g = growth(c.reach)
    const id: Dest = i ? ISLES[i - 1].id : "home"
    const shore = (a: number) => c.shore[Math.round((a / (2 * Math.PI)) * c.shore.length) % c.shore.length] * g
    return { id, x: c.x, z: c.z, reach: c.reach * g, grow: g, points: outline({ x: 0, z: 0, shore }, 0, c.shore.length) }
  })
}
