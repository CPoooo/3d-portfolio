/**
 * Where everything that isn't a place stands: trails, plants, rocks and their shadows.
 * Pure, and three.js-free, so a test can compare two islands.
 *
 * The scenery was planted around the island's first places (FIRST_PLACES in content/map.ts), and
 * one row of random numbers decides all of it, so it is always worked out from those. A place
 * added later clears its own circle and trail and moves nothing else, and so does a toy its circle. One that goes takes its
 * trail and shadow with it.
 */
import { FIRST_PLACES, LATER_PLACES } from "@/content/map"
import { TOYS, type ToySpot } from "@/content/toys"
import type { Blocker } from "@/lib/camera"
import { approachPoint, FOOTPRINT, type Obstacle, type Vec2 } from "@/lib/walk"
import { ISLAND_RADIUS, type Place } from "@/lib/world"
import { PALETTE } from "./palette"
import { beachAt, biomeWeights, heightAt, rng, type Pad } from "./terrain"

export type Instance = {
  p: [number, number, number]
  s: [number, number, number]
  r?: number
  /** How far it leans over, toward where `r` turns it. */
  lean?: number
  color?: string
  /** The place this stone or shadow belongs to. */
  owner?: string
}

type Spot = Pick<Place, "id" | "position" | "landmark">

/** Flat ground under the landing spot and every place. */
export function padsFor(places: Spot[]): Pad[] {
  return [{ x: 0, z: 0, r: 3 }, ...places.map((p) => ({ x: p.position[0], z: p.position[1], r: FOOTPRINT[p.landmark] + 1.2 }))]
}

export type Scenery = ReturnType<typeof scatter>

/** A palm's trunk, before it is scaled: how tall it is, how far its top is from over its foot, and how deep it stands, so no gap shows under the raised side. */
const PALM = { trunk: 2.6, lean: 0.55, sunk: 0.07 }

const PETALS = ["#ffffff", "#ffd84a", "#ff7fa8", "#8fd0ff"]

export function scatter(places: Spot[], pads: Pad[], toys: readonly Pick<ToySpot, "id" | "position" | "clear" | "footprint">[] = TOYS) {
  const r = rng(42)
  const firstTrails = FIRST_PLACES.map((p) => trail(p, r, pads))
  const segs = firstTrails.flatMap((t) => t.segs)

  const clear = (x: number, z: number, room = 1) => {
    if (Math.hypot(x, z) < 5.5 || Math.hypot(x, z) > ISLAND_RADIUS - 3.2) return false
    return !crowds(x, z, room, FIRST_PLACES, segs)
  }

  const sample = (count: number, pick: (x: number, z: number, w: ReturnType<typeof biomeWeights>) => boolean, room: number) => {
    const out: Vec2[] = []
    let tries = 0
    while (out.length < count && tries++ < count * 40) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r()) * (ISLAND_RADIUS - 2)
      const x = Math.sin(a) * d
      const z = -Math.cos(a) * d
      if (!clear(x, z, room)) continue
      if (!pick(x, z, biomeWeights(x, z))) continue
      if (out.some((o) => Math.hypot(o[0] - x, o[1] - z) < room * 1.6)) continue
      out.push([x, z])
    }
    return out
  }

  // Places added since: their trails, and the test for what stands in their way. Toys have a circle and no trail.
  const later = places.filter((p) => !FIRST_PLACES.some((f) => f.id === p.id))
  const laterTrails = later.map((p, i) => trail(p, rng(1000 + i), pads))
  const laterSegs = laterTrails.flatMap((t) => t.segs)
  const kept = (x: number, z: number, room: number) =>
    !crowds(x, z, room, later, laterSegs) && !toys.some((t) => Math.hypot(x - t.position[0], z - t.position[1]) < t.clear + room)

  const trees = sample(30, (x, z, w) => w.meadow > 0.6, 1.4).map(([x, z]) => {
    const s = 0.8 + r() * 0.55
    const y = heightAt(x, z, pads)
    const trunk: Instance = { p: [x, y + 0.7 * s, z], s: [s, s, s] }
    const canopies: Instance[] = [
      { p: [x, y + 2.05 * s, z], s: [1.15 * s, 1.05 * s, 1.15 * s], color: r() > 0.5 ? PALETTE.leaf : PALETTE.leafLight },
      { p: [x + 0.45 * s, y + 1.6 * s, z + 0.2 * s], s: [0.72 * s, 0.66 * s, 0.72 * s], color: PALETTE.leafLight },
    ]
    return { x, z, trunk, canopies }
  }).filter((t) => kept(t.x, t.z, 1.4))

  const palmTrees = sample(10, (x, z, w) => w.coast > 0.6 && beachAt(x, z) < 0.9, 1.6).map(([x, z]) => {
    const s = 0.9 + r() * 0.4
    const y = heightAt(x, z, pads)
    // The trunk leans from its foot at x, z to the middle of its leaves.
    const way = r() * Math.PI * 2
    const tx = Math.sin(way) * PALM.lean * s
    const tz = Math.cos(way) * PALM.lean * s
    const trunk: Instance = { p: [x + tx / 2, y + (PALM.trunk / 2 - PALM.sunk) * s, z + tz / 2], s: [s, s, s], r: way, lean: Math.atan2(PALM.lean, PALM.trunk) }
    const fronds = Array.from({ length: 6 }, (_, f): Instance => {
      const fa = (f / 6) * Math.PI * 2 + r() * 0.3
      return { p: [x + tx + Math.sin(fa) * 0.75 * s, y + 2.55 * s, z + tz + Math.cos(fa) * 0.75 * s], s: [0.3 * s, 0.08 * s, 1.05 * s], r: fa }
    })
    return { x, z, trunk, fronds }
  }).filter((t) => kept(t.x, t.z, 1.6))

  const cacti = sample(16, (x, z, w) => w.mesa > 0.6, 1).map(([x, z]): Instance => {
    const s = 0.5 + r() * 0.5
    return { p: [x, heightAt(x, z, pads) + 0.55 * s, z], s: [s, s, s], r: r() * 3 }
  }).filter((t) => kept(t.p[0], t.p[2], 1))

  const rocks = sample(40, () => true, 0.6).map(([x, z]): Instance => {
    const s = 0.18 + r() * 0.42
    return {
      p: [x, heightAt(x, z, pads) + s * 0.25, z],
      s: [s * (1 + r() * 0.6), s * 0.7, s],
      r: r() * 6,
      color: biomeWeights(x, z).mesa > 0.5 ? PALETTE.mesaDark : PALETTE.rock,
    }
  }).filter((t) => kept(t.p[0], t.p[2], 0.6))

  const flowers = sample(240, (x, z, w) => w.meadow > 0.55 || (w.coast > 0.6 && beachAt(x, z) < 0.3), 0.18).map(([x, z]): Instance => {
    const s = 0.09 + r() * 0.06
    return { p: [x, heightAt(x, z, pads) + s * 0.9, z], s: [s, s, s], color: PETALS[Math.floor(r() * PETALS.length)] }
  }).filter((t) => kept(t.p[0], t.p[2], 0.18))

  const tufts = sample(520, (x, z, w) => (w.meadow > 0.4 || w.coast > 0.5) && beachAt(x, z) < 0.5, 0.12).map(([x, z]): Instance => {
    const s = 0.14 + r() * 0.16
    return { p: [x, heightAt(x, z, pads) + s * 0.55, z], s: [s * 0.6, s * 1.3, s * 0.6], r: r() * 6, color: r() > 0.5 ? "#5fbf38" : "#8ad85a" }
  }).filter((t) => kept(t.p[0], t.p[2], 0.12))

  const mesas: Instance[] = []
  const r2 = rng(5)
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 + (i / 5 - 0.5) * 1.5 + (r2() - 0.5) * 0.15
    const d = ISLAND_RADIUS - 3.4 - r2() * 1.5
    const x = Math.sin(a) * d
    const z = -Math.cos(a) * d
    const near = (p: Pick<Spot, "position">) => Math.hypot(x - p.position[0], z - p.position[1]) < 5.5
    if (FIRST_PLACES.some(near)) continue
    const h = 2.5 + r2() * 3.5
    const w = 1.6 + r2() * 1.4
    const deep = w * (0.8 + r2() * 0.4)
    const top = heightAt(x, z, pads) + h - 0.2
    // The coast falls away under them, so each stands as deep as the lowest ground round its foot.
    const foot = lowestRound(x, z, Math.max(w, deep) * 1.1, pads) - 0.2
    const mesa: Instance = { p: [x, (top + foot) / 2, z], s: [w, top - foot, deep], r: r2() * 3 }
    if (!later.some(near)) mesas.push(mesa)
  }

  const trunks = trees.map((t) => t.trunk)
  const palms = palmTrees.map((t) => t.trunk)
  const shadow = (x: number, z: number, r: number, owner?: string): Instance => ({ p: [x, heightAt(x, z, pads) + 0.04, z], s: [r, r, r], owner })
  const here = new Set(places.map((p) => p.id))
  return {
    stones: [...firstTrails, ...laterTrails].flatMap((t) => t.stones).filter((s) => here.has(s.owner!)),
    trunks,
    canopies: trees.flatMap((t) => t.canopies),
    palms,
    fronds: palmTrees.flatMap((t) => t.fronds),
    cacti,
    rocks,
    flowers,
    tufts,
    mesas,
    shadows: [
      ...trunks.map((t) => shadow(t.p[0], t.p[2], 1.25 * t.s[0])),
      ...palms.map((t) => shadow(t.p[0], t.p[2], 1.1)),
      ...cacti.map((t) => shadow(t.p[0], t.p[2], 0.75 * t.s[0])),
      ...rocks.map((t) => shadow(t.p[0], t.p[2], t.s[0] * 1.5)),
      ...mesas.map((t) => shadow(t.p[0], t.p[2], t.s[0] * 1.45)),
      ...places.map((p) => shadow(p.position[0], p.position[1], FOOTPRINT[p.landmark] * 0.95 + 0.35, p.id)),
      ...toys.map((t) => shadow(t.position[0], t.position[1], t.footprint * 0.95 + 0.35)),
    ],
  }
}

/** The lowest ground on a circle. */
function lowestRound(x: number, z: number, radius: number, pads: Pad[]) {
  const around = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2)
  return Math.min(...around.map((a) => heightAt(x + Math.sin(a) * radius, z + Math.cos(a) * radius, pads)))
}

/** Is a point inside a place's circle or on a trail, with `room` to spare? */
function crowds(x: number, z: number, room: number, places: readonly Spot[], segs: [Vec2, Vec2][]) {
  return (
    places.some((p) => Math.hypot(x - p.position[0], z - p.position[1]) < FOOTPRINT[p.landmark] + 2 + room) ||
    segs.some(([a, b]) => distToSegment([x, z], a, b) < 0.9 + room * 0.5)
  )
}

/** Stepping stones from the landing spot to a place, bent a little so they read as a trail and not a spoke. */
function trail(place: Spot, r: () => number, pads: Pad[]) {
  const end = approachPoint(place.position, place.landmark, [0, 0])
  const len = Math.hypot(...end)
  const later = LATER_PLACES.find((l) => l.id === place.id)
  const toward = later?.by ?? end
  const out = 3.1 / Math.hypot(...toward)
  const start: Vec2 = [toward[0] * out, toward[1] * out]
  const bow = later?.bow ?? (place.position[0] > 0 ? 1 : -1)
  const bend = bow * Math.min(2.2, len * 0.12)
  const ctrl: Vec2 = later?.by ?? [(start[0] + end[0]) / 2 + (-end[1] / len) * bend, (start[1] + end[1]) / 2 + (end[0] / len) * bend]
  const n = Math.max(2, Math.round(Math.hypot(end[0] - start[0], end[1] - start[1]) / 0.95))
  const stones: Instance[] = []
  const segs: [Vec2, Vec2][] = []
  let prev = start
  for (let i = 0; i <= n; i++) {
    const q = bezier(start, ctrl, end, i / n)
    const s = 0.27 + r() * 0.08
    stones.push({ p: [q[0], heightAt(q[0], q[1], pads) + 0.02, q[1]], s: [s, 0.06, s * (0.8 + r() * 0.3)], r: r() * 3, owner: place.id })
    segs.push([prev, q])
    prev = q
  }
  return { stones, segs }
}

function bezier(a: Vec2, c: Vec2, b: Vec2, t: number): Vec2 {
  const u = 1 - t
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t))
}

const round = (items: Instance[], radius: (t: Instance) => number): Obstacle[] => items.map((t) => ({ position: [t.p[0], t.p[2]], radius: radius(t) }))

/** Scenery the explorer walks around. */
export function solid(s: Scenery): Obstacle[] {
  return [
    ...round(s.trunks, (t) => 0.35 * t.s[0]),
    ...round(s.palms, () => 0.3),
    ...round(s.cacti, (t) => 0.3 * t.s[0]),
    ...round(s.mesas, (t) => t.s[0] * 0.95),
    ...round(s.rocks.filter((t) => t.s[0] > 0.45), (t) => t.s[0] * 0.8),
  ]
}

/** Scenery as tall as a tree, which can block the lens. Rocks and small cacti never do. */
export function tall(s: Scenery): Blocker[] {
  const blocks = (items: Instance[], radius: (t: Instance) => number, height: (t: Instance) => number) =>
    round(items, radius).map((o, i) => ({ ...o, height: height(items[i]) }))
  return [
    ...blocks(s.trunks, (t) => 1.3 * t.s[0], (t) => 3.2 * t.s[0]),
    ...blocks(s.palms, (t) => 1.8 * t.s[0], (t) => 3 * t.s[0]),
    ...blocks(s.mesas, (t) => Math.max(t.s[0], t.s[2]) * 1.1, (t) => t.p[1] + t.s[1] / 2),
  ]
}
