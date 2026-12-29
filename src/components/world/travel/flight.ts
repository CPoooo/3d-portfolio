/**
 * The paper plane's trip, as pure numbers: a sheet of card folds into a plane
 * under the explorer, climbs into a cloud, comes out of another one somewhere
 * else, and unfolds. The jump happens while the cloud covers the screen, so
 * any distance takes the same two seconds. No three.js, no React.
 */

/** Seconds each part takes. */
export const FLIGHT = { fold: 0.5, climb: 0.5, descend: 0.6, unfold: 0.4 } as const
/** The moment everything moves: the screen is all cloud. */
export const CUT = FLIGHT.fold + FLIGHT.climb
export const FLIGHT_SECONDS = CUT + FLIGHT.descend + FLIGHT.unfold

/** With motion turned off nothing flies: the screen goes to cloud and comes back. */
export const PLAIN = { cut: 0.2, seconds: 0.45 } as const

/** Skipping goes straight to the last part, so it still lands instead of cutting dead. */
export const SKIP_TO = CUT + FLIGHT.descend

/** How high the plane is when the cloud takes it, and how far ahead of where it left. */
const CLIMB = { up: 15, along: 11 } as const
const GLIDE = { up: 11, along: 13 } as const
/** The little hop as the card folds. */
const HOP = 0.9

export type Moment = {
  /** 0 is the open sheet (or the boat), 1 is the plane. */
  fold: number
  /** Height above where it stands on the ground or the water. */
  lift: number
  /** Distance ahead of the spot, along its heading. Negative is short of it. */
  along: number
  /** Radians, nose up. */
  pitch: number
  /** How much of the screen is cloud, 0 to 1. */
  cloud: number
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

/** Where the plane is `t` seconds in. */
export function momentAt(t: number, plain = false): Moment {
  if (plain) {
    const cloud = t < PLAIN.cut ? smooth(t / PLAIN.cut) : 1 - smooth((t - PLAIN.cut) / (PLAIN.seconds - PLAIN.cut))
    return { fold: 0, lift: 0, along: 0, pitch: 0, cloud }
  }
  const cloud = t < CUT ? smooth((t - CUT + 0.26) / 0.24) : 1 - smooth((t - CUT - 0.05) / 0.3)
  if (t < FLIGHT.fold) {
    const k = t / FLIGHT.fold
    return { fold: smooth(k), lift: Math.sin((k * Math.PI) / 2) * HOP, along: 0, pitch: 0, cloud }
  }
  if (t < CUT) {
    const k = (t - FLIGHT.fold) / FLIGHT.climb
    return { fold: 1, lift: HOP + CLIMB.up * k * k, along: CLIMB.along * k * k, pitch: 0.55 * smooth(k * 1.6), cloud }
  }
  if (t < SKIP_TO) {
    // Level out over the spot: the slope of an ease-out ends at nothing, like a landing should.
    const k = 1 - (t - CUT) / FLIGHT.descend
    return { fold: 1, lift: HOP * 0.4 + GLIDE.up * k * k, along: -GLIDE.along * k * k, pitch: -0.3 * k + 0.16 * Math.sin(Math.PI * clamp01(1 - k)), cloud }
  }
  const k = clamp01((t - SKIP_TO) / FLIGHT.unfold)
  return { fold: 1 - smooth(k), lift: HOP * 0.4 * (1 - smooth(k)), along: 0, pitch: 0, cloud }
}

/* ------------------------------------------------------------------- shape */

export type Point = [number, number, number]
/** A way to hold the sheet: where the point `u` along (0 stern, 1 nose) and `v` out (0 keel, 1 edge) is, on the +x side. */
export type Shape = (u: number, v: number) => Point

/** Lying open on the ground. */
export const SHEET: Shape = (u, v) => [v * 1.5, 0.04, (u - 0.5) * 4]

/** How far out along the sheet the wing's inner fold is. The part inside it hangs down as the keel. */
export const CREASE = 0.3
const NOSE: Point = [0, 0.42, 3.5]
const TAIL = { keel: [0, -0.5, -2.1], inner: [0.22, 0.52, -2.4], tip: [2.8, 0.86, -2.45] } as const

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** The dart: a keel under two wings. */
export const PLANE: Shape = (u, v) => {
  const [a, b, t] = v < CREASE ? [TAIL.keel, TAIL.inner, v / CREASE] : [TAIL.inner, TAIL.tip, (v - CREASE) / (1 - CREASE)]
  return [mix(mix(a[0], b[0], t), NOSE[0], u), mix(mix(a[1], b[1], t), NOSE[1], u), mix(mix(a[2], b[2], t), NOSE[2], u)]
}

/** The sheet part-way through folding. The edges swing up and over rather than sliding, which is what makes it read as card. */
export function folding(from: Shape, fold: number): Shape {
  if (fold <= 0) return from
  if (fold >= 1) return PLANE
  return (u, v) => {
    const a = from(u, v)
    const b = PLANE(u, v)
    return [mix(a[0], b[0], fold), mix(a[1], b[1], fold) + Math.sin(Math.PI * fold) * v * v * 1.15, mix(a[2], b[2], fold)]
  }
}
