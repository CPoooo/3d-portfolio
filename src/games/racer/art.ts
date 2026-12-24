import { PALETTE as P } from "@/components/world/palette"
import { seeded } from "@/lib/random"
import { TAU } from "./math"
import type { PropKind } from "./scenery"

/**
 * Every cutout in the game, drawn from plain polygons in the island's own
 * colours. One unit is one world unit, x goes right and y goes up from the
 * ground. Each is painted once onto its own small canvas, with the pale edge
 * that cut card has, and stood up from there.
 */
type Shape = [colour: string, points: number[]]
type Cut = { w: number; h: number; shapes: Shape[] }

/** The one colour the island's palette doesn't have: the gold of a crisp fold. */
export const GOLD = "#ffc531"
export const EDGE_WHITE = "#fffdf6"

const rnd = seeded(5)
/** An almost-circle with straight cuts. */
const round = (x: number, y: number, r: number, sides = 11, squash = 1): number[] =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU + 0.2
    const reach = r * (0.94 + rnd() * 0.12)
    return [x + Math.cos(a) * reach, y + Math.sin(a) * reach * squash]
  }).flat()
const box = (x: number, y: number, w: number, h: number, lean = 0) => [x - w / 2, y, x + w / 2, y, x + w / 2 - lean, y + h, x - w / 2 + lean, y + h]
const leaf = (x: number, y: number, a: number, long: number, wide: number) => {
  const [c, s] = [Math.cos(a), Math.sin(a)]
  // A drooping frond: out along its angle, bending down towards the tip.
  return [x, y, x + c * long * 0.5 - s * wide, y + s * long * 0.5 + c * wide, x + c * long, y + s * long - long * 0.28, x + c * long * 0.5 + s * wide * 0.5, y + s * long * 0.5 - c * wide * 0.5]
}
const strata = (w: number, h: number, colours: string[]): Shape[] =>
  colours.map((c, i) => {
    const [a, b] = [i / colours.length, (i + 1) / colours.length]
    const half = (t: number) => (w / 2) * (1 - 0.34 * t) + (rnd() - 0.5) * 0.4
    return [c, [-half(a), h * a, half(a), h * a, half(b), h * b, -half(b), h * b]]
  })

const CUTS: Record<PropKind | "cloud" | "sun", Cut> = {
  tree: { w: 5, h: 6.4, shapes: [[P.bark, box(0, 0, 0.7, 2.6, 0.1)], [P.leaf, round(0, 4, 2.2, 12)], [P.leafLight, round(-0.5, 4.5, 1.2, 9)]] },
  pine: {
    w: 3.8, h: 6.8,
    shapes: [[P.bark, box(0, 0, 0.6, 1.4)], [P.grassDeep, [-1.8, 1.1, 1.8, 1.1, 0, 4]], [P.leaf, [-1.5, 2.6, 1.5, 2.6, 0, 5.3]], [P.leafLight, [-1.1, 4.1, 1.1, 4.1, 0, 6.6]]],
  },
  bush: { w: 3.2, h: 2, shapes: [[P.grassDeep, round(-0.5, 0.8, 1, 9, 0.9)], [P.leaf, round(0.5, 0.85, 0.95, 9)], [P.leafLight, round(0.3, 1.1, 0.5, 7)]] },
  tuft: { w: 1.6, h: 1.2, shapes: [[P.grassDeep, [-0.7, 0, -0.55, 0.7, -0.3, 0.25, 0, 1.1, 0.25, 0.25, 0.55, 0.75, 0.7, 0]]] },
  flower: { w: 1.1, h: 1.4, shapes: [[P.grassDeep, box(0, 0, 0.12, 0.8)], [P.white, round(0, 0.95, 0.38, 6)], [P.accent, round(0, 0.95, 0.15, 6)]] },
  rock: { w: 3, h: 1.7, shapes: [[P.rock, [-1.3, 0, -1, 0.9, -0.2, 1.5, 0.8, 1.1, 1.3, 0]], [P.white, [-0.9, 0.9, -0.2, 1.4, 0.5, 1.1, -0.1, 0.8]]] },
  house: {
    w: 8, h: 7,
    shapes: [
      [P.white, box(0, 0, 6, 3.4)], [P.accent, [-3.7, 3.2, 3.7, 3.2, 0, 6.6]], [P.mesaLight, [-3.7, 3.2, -2.7, 3.2, 0.45, 6.2, 0, 6.6]],
      [P.bark, box(0, 0, 1.3, 2.2)], [P.skyMid, box(-1.9, 1.2, 1.1, 1.1)], [P.skyMid, box(1.9, 1.2, 1.1, 1.1)], [P.skyHorizon, round(0, 4.4, 0.55, 8)],
    ],
  },
  cactus: {
    w: 3.4, h: 4.6,
    shapes: [
      [P.grassDeep, [-1.4, 1.5, -0.4, 1.3, -0.4, 1.9, -0.9, 2, -0.9, 3, -1.4, 3]], [P.grassDeep, [1.4, 2, 0.4, 1.8, 0.4, 2.4, 0.9, 2.5, 0.9, 3.4, 1.4, 3.4]],
      [P.leaf, [-0.55, 0, -0.6, 3.5, -0.25, 4, 0.25, 4, 0.6, 3.5, 0.55, 0]], [P.leafLight, box(-0.15, 0.3, 0.2, 3.2)], [P.white, round(0.1, 4.1, 0.32, 6)],
    ],
  },
  mesa: { w: 17, h: 10.5, shapes: strata(16, 10, [P.mesaDark, P.mesa, P.mesaLight, P.mesa, P.mesaCap]) },
  redrock: { w: 5, h: 3, shapes: strata(4.4, 2.6, [P.mesaDark, P.mesa, P.mesaCap]) },
  windmill: {
    w: 8, h: 10.6,
    shapes: [
      [P.white, box(0, 0, 2.6, 6.8, 0.6)], [P.mesaCap, box(0, 2.2, 2.2, 0.5, 0.05)], [P.bark, box(0, 0, 0.9, 1.5)],
      ...[0.35, 1.92, 3.49, 5.06].map((a): Shape => {
        const [c, s] = [Math.cos(a), Math.sin(a)]
        const to = (l: number, w: number) => [c * l - s * w, 6.9 + s * l + c * w]
        return [P.skyMid, [...to(0.3, -0.1), ...to(3.5, -0.1), ...to(3.5, 0.95), ...to(0.9, 0.95)]]
      }),
      [P.visor, round(0, 6.9, 0.42, 8)],
    ],
  },
  palm: {
    w: 6.4, h: 6.8,
    shapes: [
      [P.bark, [-0.35, 0, 0.35, 0, 0.75, 4.6, 0.35, 4.7]],
      ...[2.9, 0.25, 2.3, 0.85, 1.6].map((a, i): Shape => [i % 2 ? P.leaf : i === 4 ? P.leafLight : P.grassDeep, leaf(0.5, 4.6, a, 2.7, 0.55)]),
      [P.bark, round(0.35, 4.5, 0.24, 6)], [P.bark, round(0.75, 4.45, 0.24, 6)],
    ],
  },
  lighthouse: {
    w: 5.5, h: 12.4,
    shapes: [
      [P.rock, [-2.5, 0, -1.8, 1, 1.9, 0.9, 2.5, 0]], [P.white, box(0, 0.7, 3, 8, 0.55)], [P.accent, box(0, 2.6, 2.75, 1.7, 0.12)], [P.accent, box(0, 6, 2.28, 1.5, 0.1)],
      [P.visor, box(0, 8.7, 2.7, 0.4)], [P.sunDisc, box(0, 9.1, 1.6, 1.5)], [P.accent, [-1.3, 10.6, 1.3, 10.6, 0, 12]],
    ],
  },
  parasol: { w: 4, h: 3.6, shapes: [[P.bark, box(0, 0, 0.16, 2.6)], [P.skyMid, [-1.8, 2.1, 1.8, 2.1, 1.1, 3, 0, 3.4, -1.1, 3]], [P.white, [-0.7, 2.1, 0.7, 2.1, 0, 3.4]]] },
  boat: { w: 6, h: 6.4, shapes: [[P.bark, box(0.1, 1, 0.2, 5)], [P.white, [0.3, 1.5, 0.3, 6, 2.5, 1.5]], [P.accent, [-0.1, 1.5, -0.1, 5.2, -1.8, 1.5]], [P.visor, [-2.6, 1.2, 2.7, 1.2, 1.9, 0, -1.9, 0]]] },
  cloud: {
    w: 11, h: 4.6,
    shapes: [[P.cloud, [-5, 0.3, -4.6, 1.8, -3, 2.1, -2.2, 3.6, -0.3, 4.2, 1.3, 3.2, 2.4, 3.4, 3.8, 1.9, 5, 1.6, 5, 0.3]], [P.cloudShade, [-3, 0.5, -2.2, 1.6, -0.6, 1.9, 1, 1.2, 1.9, 0.5]]],
  },
  sun: { w: 5, h: 5, shapes: [[P.sunDisc, round(0, 2.5, 2.1, 14)]] },
}

export type Sprite = {
  image: HTMLCanvasElement
  /** The same outline in shadow colour. */
  shadow: HTMLCanvasElement
  /** Size in world units, edge included. */
  w: number
  h: number
}
export type SpriteName = keyof typeof CUTS

const PAD = 0.3

function paint(cut: Cut, scale: number, shadow: boolean): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = Math.ceil((cut.w + PAD * 2) * scale)
  canvas.height = Math.ceil((cut.h + PAD * 2) * scale)
  const c = canvas.getContext("2d")
  if (!c) return canvas
  c.scale(scale, scale)
  c.translate(cut.w / 2 + PAD, cut.h + PAD)
  c.lineJoin = "round"
  const trace = (points: number[]) => {
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], -points[i + 1])
    c.closePath()
  }
  c.strokeStyle = c.fillStyle = shadow ? P.shade : EDGE_WHITE
  c.lineWidth = 0.13 + Math.min(cut.w, cut.h) * 0.022
  for (const [, points] of cut.shapes) {
    trace(points)
    c.stroke()
    c.fill()
  }
  if (!shadow)
    for (const [colour, points] of cut.shapes) {
      trace(points)
      c.fillStyle = colour
      c.fill()
    }
  return canvas
}

/** Paints the pieces a track needs. `scale` is pixels per world unit. */
export function cutOut(names: readonly SpriteName[], scale: number) {
  const out = {} as Record<SpriteName, Sprite>
  for (const name of new Set(names)) {
    const cut = CUTS[name]
    // Big pieces stand far away, so they need fewer pixels for their size.
    const fine = Math.min(scale, 720 / Math.max(cut.w, cut.h))
    out[name] = { image: paint(cut, fine, false), shadow: paint(cut, Math.min(fine, 20), true), w: cut.w + PAD * 2, h: cut.h + PAD * 2 }
  }
  return out
}
export { PAD }
