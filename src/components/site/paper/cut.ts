/**
 * Scissors, as pure functions: every outline on the paper island is a path from here, with the
 * small unevenness of a hand cut. Seeded, so the server draws the same cut every time.
 */
import { seeded } from "@/lib/random"

export type Point = [number, number]

const f = (n: number) => String(Math.round(n * 10) / 10)

/** A closed path through points, rounded so the markup stays small. */
export function path(points: Point[]) {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + "Z"
}

/** Longest run, in drawing units, a pair of scissors goes without wavering. */
const RUN = 16

/** Cut along straight edges: corners stay put, long edges waver by up to `wobble`. */
export function snip(corners: Point[], seed = 1, wobble = 0.7) {
  const r = seeded(seed)
  const out: Point[] = []
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % corners.length]
    const length = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.max(1, Math.round(length / RUN))
    out.push([x0, y0])
    for (let k = 1; k < steps; k++) {
      const t = k / steps
      const off = (r() - 0.5) * 2 * wobble
      out.push([x0 + (x1 - x0) * t - ((y1 - y0) / length) * off, y0 + (y1 - y0) * t + ((x1 - x0) / length) * off])
    }
  })
  return path(out)
}

/** Cut around a curve: short snips, so a circle is never quite a circle. */
export function round(cx: number, cy: number, rx: number, ry = rx, seed = 1, cuts = 20) {
  const r = seeded(seed)
  return path(
    Array.from({ length: cuts }, (_, i) => {
      const a = ((i + (r() - 0.5) * 0.35) / cuts) * Math.PI * 2
      const k = 1 + (r() - 0.5) * 0.05
      return [cx + Math.sin(a) * rx * k, cy - Math.cos(a) * ry * k] as Point
    })
  )
}

/** A strip with round ends, for limbs and branches. */
export function strip(x0: number, y0: number, x1: number, y1: number, width: number, seed = 1) {
  const a = Math.atan2(y1 - y0, x1 - x0)
  const h = width / 2
  const r = seeded(seed)
  const cap = (cx: number, cy: number, from: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const t = from + (i / 5) * Math.PI
      const k = h * (1 + (r() - 0.5) * 0.06)
      return [cx + Math.cos(t) * k, cy + Math.sin(t) * k] as Point
    })
  return path([...cap(x1, y1, a - Math.PI / 2), ...cap(x0, y0, a + Math.PI / 2)])
}

/** A long strip with a scalloped top, from x = 0 to `width`: the sheet itself, and its cut edge alone. */
export function scallops(width: number, height: number, bump: number, rise: number, seed = 1) {
  const r = seeded(seed)
  const n = Math.round(width / bump)
  let edge = `M0 ${f(rise)}`
  for (let i = 0; i < n; i++) {
    const x1 = ((i + 1) / n) * width
    const xm = ((i + 0.5) / n) * width
    edge += `Q${f(xm)} ${f(rise * (-0.75 + r() * 0.5))} ${f(x1)} ${f(rise * (0.9 + r() * 0.2))}`
  }
  return { edge, sheet: `${edge}L${width} ${f(height)}L0 ${f(height)}Z` }
}
