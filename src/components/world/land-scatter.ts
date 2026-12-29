/**
 * What grows and stands on the big land (spec 42), beyond the plaza's own scenery in scatter.ts. Every visit
 * plants the same things in the same spots. Pure, and three.js-free.
 */
import { SPARKS, SPRINGS } from "@/content/sparks"
import { inland } from "@/lib/coast"
import type { Obstacle, Vec2 } from "@/lib/walk"
import { along, CANYON, COVE, landAt, LOOP, NEEDLE, NEEDLE_REACH, PATH, plateau, STREAM, STREAM_HALF } from "./land"
import { PALETTE } from "./palette"
import type { Instance } from "./scatter"
import { rng, type Pad } from "./terrain"

export const WILD_KINDS = ["trees", "palms", "cacti", "boulders", "tufts", "flowers"] as const
export type WildKind = (typeof WILD_KINDS)[number]
export type Wilds = Record<WildKind, Instance[]> & {
  mesas: Instance[]
  /** Flat stones along the two paths. */
  stones: Instance[]
  /** All of it the explorer can't walk through. */
  solid: Obstacle[]
  /** All of it tall enough to stand between the explorer and the lens. */
  tall: (Obstacle & { height: number })[]
}

/** Nothing is planted closer to the plaza than this: scatter.ts looks after that. */
const FROM = 23
const TRIES = 6200
/** Where the woods are thickest. */
const WOODS: readonly [x: number, z: number, reach: number, thick: number][] = [
  [-34, -62, 13, 1],
  [-60, -26, 12, 1],
  [-24, -94, 13, 1],
  [24, -94, 12, 1],
  [-18, -30, 7, 0.5],
]
/** Red columns that stand about on the plateau and beside the cove: where, how wide and how high over the ground. */
const COLUMNS: readonly [x: number, z: number, wide: number, high: number][] = [
  [66, -30, 4, 10],
  [73, -60, 3.6, 12],
  [59, -84, 3, 8],
  [31, -60, 2.6, 7],
  [70, -76, 2.6, 7],
  [-19, -125, 3.6, 10],
  [19.5, -127, 3.8, 11],
]
const PETALS = ["#ffffff", "#ffd84a", "#ff7fa8", "#8fd0ff"]
const LEAVES = ["#ffffff", "#e6f7cf", "#d2f0c4", "#fff6d8"]

export function plantWilds(pads: Pad[]): Wilds {
  const r = rng(77)
  const y = (x: number, z: number) => landAt(x, z, pads)
  const steep = (x: number, z: number) => Math.hypot(y(x + 0.6, z) - y(x - 0.6, z), y(x, z + 0.6) - y(x, z - 0.6)) / 1.2
  const out: Wilds = { trees: [], palms: [], cacti: [], boulders: [], tufts: [], flowers: [], mesas: [], stones: [], solid: [], tall: [] }

  for (const [x, z, wide, high] of COLUMNS) {
    const foot = y(x, z) - 1.6
    const top = foot + high + 1.6
    out.mesas.push({ p: [x, (foot + top) / 2, z], s: [wide, top - foot, wide * 0.92], r: r() * 3 })
    out.solid.push({ position: [x, z], radius: wide * 0.95, top })
    out.tall.push({ position: [x, z], radius: wide * 1.1, height: top })
  }

  for (const [line, step] of [[PATH, 1.05], [LOOP, 1.5]] as const) {
    let left = 0.4
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]
      const l = Math.hypot(bx - ax, bz - az)
      for (; left < l; left += step * (0.85 + r() * 0.3)) {
        const [t, side] = [left / l, (r() - 0.5) * 0.7]
        const [x, z] = [ax + (bx - ax) * t - ((bz - az) / l) * side, az + (bz - az) * t + ((bx - ax) / l) * side]
        const s = 0.36 + r() * 0.16
        if (y(x, z) > 0) out.stones.push({ p: [x, y(x, z) + 0.02, z], s: [s, 0.09, s * (0.8 + r() * 0.3)], r: r() * 3 })
      }
      left -= l
    }
  }

  const planted: Vec2[] = out.solid.map((o) => o.position)
  const roomy = (x: number, z: number, room: number) => planted.every((p) => Math.hypot(p[0] - x, p[1] - z) > room)
  const kept: Vec2[] = [...SPRINGS.map((s) => s.at), ...SPARKS].map(([x, z]) => [x, z])

  for (let i = 0; i < TRIES; i++) {
    const [x, z] = [(r() * 2 - 1) * 90, -58 + (r() * 2 - 1) * 90]
    // The same row of numbers whatever is dropped, so nothing moves when a spot is cleared.
    const [u, size, turn, tint] = [r(), r(), r() * 6.28, r()]
    const d = inland([x, z])
    if (d < 1.2 || Math.hypot(x, z) < FROM) continue
    if (Math.hypot(x - NEEDLE.at[0], z - NEEDLE.at[1]) < NEEDLE_REACH + 1.8 || Math.hypot(x - COVE[0], z - COVE[1]) < 13.5) continue
    const path = Math.min(along(x, z, PATH).gap, along(x, z, LOOP).gap)
    const water = along(x, z, STREAM).gap - STREAM_HALF
    if (path < 0.9 || water < 0.7) continue
    const small = u >= 0.5
    if (!small && (path < 2.2 || water < 2 || kept.some((k) => Math.hypot(k[0] - x, k[1] - z) < 2.6))) continue
    const h = y(x, z)
    if (h < 0.05) continue
    const slope = steep(x, z)
    const red = plateau(x, z)
    const stand = (radius: number, height: number, wide: number) => {
      planted.push([x, z])
      out.solid.push({ position: [x, z], radius, top: h + height })
      if (height > 2.5) out.tall.push({ position: [x, z], radius: wide, height: h + height })
    }

    if (d < 7) {
      if (u < 0.11 && roomy(x, z, 4.5)) {
        const s = 1 + size * 0.5
        out.palms.push({ p: [x, h - 0.1, z], s: [s, s, s], r: turn })
        stand(0.3, 3.4 * s, 1.8 * s)
      } else if (u > 0.93) out.boulders.push(boulder(x, h, z, 0.2 + size * 0.35, turn, PALETTE.rock))
      continue
    }
    if (red > 0.4) {
      if (slope > 0.7 || along(x, z, CANYON).gap < 2) continue
      if (u < 0.14 && roomy(x, z, 3.4)) {
        const s = 0.9 + size * 0.8
        out.cacti.push({ p: [x, h - 0.05, z], s: [s, s, s], r: turn })
        stand(0.35 * s, 2.4 * s, 0.9 * s)
      } else if (u < 0.24 && !small) {
        const s = 0.35 + size * 0.8
        out.boulders.push(boulder(x, h, z, s, turn, PALETTE.mesaDark))
        if (s > 0.5) out.solid.push({ position: [x, z], radius: s, top: h + s * 0.8 })
      } else if (u > 0.96) out.tufts.push(tuft(x, h, z, size, turn, "#e8b25c"))
      continue
    }
    if (red > 0.05) continue
    const wood = WOODS.reduce((sum, [wx, wz, reach, thick]) => sum + thick * Math.exp(-((x - wx) ** 2 + (z - wz) ** 2) / (reach * reach)), 0)
    if (u < 0.035 + wood * 0.42 && !small) {
      if (slope < 0.9 && roomy(x, z, 3.1)) {
        const s = 1 + size * 0.75
        out.trees.push({ p: [x, h - 0.12, z], s: [s, s * (0.92 + tint * 0.2), s], r: turn, color: LEAVES[Math.floor(tint * LEAVES.length)] })
        stand(0.38 * s, 3.1 * s, 1.3 * s)
      }
    } else if (u > 0.5 && u < 0.86) out.tufts.push(tuft(x, h, z, size, turn, tint > 0.5 ? "#5fbf38" : "#8ad85a"))
    else if (u >= 0.86 && u < 0.98) {
      const s = 0.1 + size * 0.07
      out.flowers.push({ p: [x, h + s * 0.9, z], s: [s, s, s], color: PETALS[Math.floor(tint * PETALS.length)] })
    } else if (u >= 0.98) out.boulders.push(boulder(x, h, z, 0.3 + size * 0.5, turn, PALETTE.rock))
  }
  // A ring of palms round the cove, leaning over the water.
  for (const a of [-2.3, -1.6, -0.9, 0.95, 1.6, 2.4]) {
    const [x, z] = [COVE[0] + Math.sin(a) * 16, COVE[1] - Math.cos(a) * 16]
    const s = 1.35
    out.palms.push({ p: [x, y(x, z) - 0.1, z], s: [s, s, s], r: Math.atan2(COVE[0] - x, COVE[1] - z) })
    out.solid.push({ position: [x, z], radius: 0.35, top: y(x, z) + 4.4 })
  }
  return out
}

const boulder = (x: number, y: number, z: number, s: number, r: number, color: string): Instance => ({ p: [x, y + s * 0.25, z], s: [s * 1.3, s * 0.8, s], r, color })
function tuft(x: number, y: number, z: number, size: number, r: number, color: string): Instance {
  const s = 0.2 + size * 0.2
  return { p: [x, y + s * 0.55, z], s: [s * 0.6, s * 1.3, s * 0.6], r, color }
}
