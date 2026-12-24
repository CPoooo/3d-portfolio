/**
 * The welcome's arrow: pure maths for a strip of paper that goes a little up, loops the loop and still ends
 * exactly where it should point. It is worked out from where both ends really are, so it fits any screen.
 */
export type Point = [number, number]

export type LoopArrow = {
  /** The strip in pieces, cut at the top of each loop. Laid down in order, each one passes over the last. */
  strips: string[]
  /** The whole strip as one line, for drawing it on. */
  line: string
  /** The three corners of the head, the tip first. */
  head: [Point, Point, Point]
}

/** Points along the arrow. Enough for a smooth loop at any size. */
const STEPS = 320
/** Ends closer together than this are on an upright phone, where the name fills the space beside the button. */
const UPRIGHT = 300
/** From this many px, there is room for a second loop. */
const LONG = 560

const at = (t: number, a: number, b: number, c: number, d: number) => {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}

const line = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")

/**
 * From a hand to just under a button up and to the right of it. The strip leaves sideways, sags under its
 * loops, and comes up into the button from below. `size` is the width of the head.
 */
export function loopArrow(from: Point, tip: Point, size: number): LoopArrow {
  const [w, h] = [tip[0] - from[0], tip[1] - from[1]]
  const long = Math.hypot(w, h) >= LONG
  const loops = long ? [0.3, 0.62] : [0.42]
  // A loop never gets so big that it leaves the space between the two ends. Upright phones have no open sky above it either.
  const radius = Math.min(long ? 52 : 34, Math.abs(w) * 0.16, Math.abs(w) < UPRIGHT ? (Math.abs(h) + 44) / 4 : Infinity)
  const half = long ? 0.13 : 0.24
  // The strip moves on while it loops, which would squeeze the loop thin.
  const wide = radius + (Math.abs(w) * 2 * half * 0.6) / (2 * Math.PI)
  const stemEnd: Point = [tip[0] - size * 0.32, tip[1] + size * 0.72]

  const points = Array.from({ length: STEPS + 1 }, (_, i): Point => {
    const t = i / STEPS
    let x = at(t, from[0], from[0] + w * 0.3, stemEnd[0] - w * 0.2, stemEnd[0])
    let y = at(t, from[1], from[1] + Math.max(0, -h) * 0.25, stemEnd[1] + Math.max(0, -h) * 0.75 + radius * 0.6, stemEnd[1])
    for (const middle of loops) {
      const k = (t - middle + half) / (2 * half)
      if (k <= 0 || k >= 1) continue
      // Round once, anticlockwise: right, up, back over itself and down. Eased, so it joins the strip without a corner.
      const angle = (k - Math.sin(2 * Math.PI * k) / (2 * Math.PI)) * 2 * Math.PI
      x += Math.sin(angle) * wide
      y -= (1 - Math.cos(angle)) * radius
    }
    return [x, y]
  })

  const cuts = [0, ...loops.map((t) => Math.round(t * STEPS)), STEPS]
  const strips = cuts.slice(1).map((end, i) => line(points.slice(Math.max(0, cuts[i] - 1), end + 1)))

  // The head points along the last stretch, so it always sits straight on the strip.
  const [ux, uy] = unit(stemEnd, tip)
  const side = (s: number): Point => [stemEnd[0] - uy * s * (size / 2), stemEnd[1] + ux * s * (size / 2)]
  return { strips, line: line(points), head: [tip, side(1), side(-1)] }
}

function unit(a: Point, b: Point): Point {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
}
