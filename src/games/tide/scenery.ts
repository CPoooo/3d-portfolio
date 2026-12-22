import { PALETTE as P } from "@/components/world/palette"
import { LANES } from "./rules"
import { alpha, crests, disc, mix, poly, SHADOW, type Ctx } from "./paper"

/** Where the field sits on the page, in CSS pixels. */
export type View = {
  w: number
  h: number
  /** Width of a lane, and the left edge of the first one. */
  lane: number
  left: number
  /** Pixels from the top to the horizon, and pixels per unit down the beach. */
  top: number
  unit: number
}

/** Units from the horizon to the bottom of the field, below the bucket. */
const DEPTH = 117

export function layout(w: number, h: number): View {
  const dock = h < 560 ? 56 : 76
  const top = Math.max(60, Math.min(120, h * 0.125))
  const lane = Math.min(w / LANES, h * 0.17)
  return { w, h, lane, left: (w - lane * LANES) / 2, top, unit: (h - dock - top) / DEPTH }
}

export const laneX = (v: View, lane: number) => v.left + (lane + 0.5) * v.lane
export const rowY = (v: View, y: number) => v.top + y * v.unit
export const laneAt = (v: View, x: number) => Math.floor((x - v.left) / v.lane)

function hill(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(x - w, y)
  ctx.quadraticCurveTo(x - w * 0.45, y - h * 1.5, x, y - h * 0.8)
  ctx.quadraticCurveTo(x + w * 0.5, y - h * 1.3, x + w, y)
  ctx.fill()
}

function cloud(ctx: Ctx, x: number, y: number, s: number) {
  for (const [dy, fill] of [[3, P.cloudShade], [0, P.white]] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(x - s, y + dy)
    ctx.arc(x - s * 0.5, y + dy, s * 0.34, Math.PI, 0)
    ctx.arc(x, y + dy - s * 0.08, s * 0.44, Math.PI * 0.95, 0)
    ctx.arc(x + s * 0.56, y + dy, s * 0.3, Math.PI, 0)
    ctx.fill()
  }
}

/** Everything behind the sea: sky, far islands and the raked beach. */
export function drawBackdrop(ctx: Ctx, v: View) {
  const { w, h, top, lane } = v
  const sky = [P.skyTop, mix(P.skyTop, P.skyMid, 0.55), P.skyMid, mix(P.skyMid, P.skyHorizon, 0.6)]
  sky.forEach((fill, i) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.moveTo(0, h)
    if (i === 0) ctx.rect(0, 0, w, h)
    else {
      ctx.lineTo(0, top * (0.12 + i * 0.22))
      ctx.quadraticCurveTo(w * 0.3, top * (i * 0.22), w * 0.6, top * (0.16 + i * 0.22))
      ctx.quadraticCurveTo(w * 0.85, top * (0.26 + i * 0.22), w, top * (0.1 + i * 0.22))
      ctx.lineTo(w, h)
    }
    ctx.fill()
  })
  disc(ctx, w * 0.5, top * 0.98, top * 0.44, alpha(P.sunDisc, 0.5))
  disc(ctx, w * 0.5, top * 0.98, top * 0.32, P.sunDisc)
  cloud(ctx, w * 0.2, top * 0.86, top * 0.3)
  cloud(ctx, w * 0.8, top * 0.78, top * 0.24)
  hill(ctx, w * 0.12, top + 2, top * 0.7, top * 0.24, mix(P.grassDeep, P.skyMid, 0.45))
  hill(ctx, w * 0.9, top + 2, top * 0.85, top * 0.3, mix(P.mesaLight, P.skyMid, 0.35))

  // The beach runs the whole way up under the sea, so the ebb can bare it.
  ctx.fillStyle = P.sand
  ctx.fillRect(0, top, w, h - top)
  ctx.strokeStyle = alpha(P.wetSand, 0.55)
  ctx.lineWidth = 2
  ctx.setLineDash([lane * 0.16, lane * 0.12])
  ctx.beginPath()
  for (let i = 1; i < LANES; i++) {
    ctx.moveTo(v.left + i * lane, top)
    ctx.lineTo(v.left + i * lane, rowY(v, 100))
  }
  ctx.stroke()
  ctx.setLineDash([])

  const dune = rowY(v, 104)
  ctx.fillStyle = SHADOW
  ctx.beginPath()
  ctx.moveTo(0, h)
  crests(ctx, 0, w, dune - 3, lane * 2.5, 5, lane * 0.6)
  ctx.lineTo(w, h)
  ctx.fill()
  ctx.fillStyle = P.coast
  ctx.beginPath()
  ctx.moveTo(0, h)
  crests(ctx, 0, w, dune, lane * 2.5, 5, lane * 0.6)
  ctx.lineTo(w, h)
  ctx.fill()

  const dock = rowY(v, DEPTH)
  ctx.fillStyle = mix(P.coast, P.wetSand, 0.4)
  ctx.beginPath()
  ctx.moveTo(0, h)
  crests(ctx, 0, w, dock, lane * 1.7, 3, 0)
  ctx.lineTo(w, h)
  ctx.fill()
}

function cliff(ctx: Ctx, v: View, side: 1 | -1, inset: number, from: number, fill: string, seed: number) {
  const { w, h, left } = v
  const x = (d: number) => (side < 0 ? d : w - d)
  const reach = left - inset
  for (const [shift, colour] of [[5, SHADOW], [2.5, mix(fill, P.white, 0.55)], [0, fill]] as const) {
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.moveTo(x(-4), from + shift)
    ctx.lineTo(x(reach * 0.62), from + shift)
    const steps = 7
    for (let i = 0; i <= steps; i++) {
      const wobble = Math.sin(i * 2.3 + seed) * 0.11 + (i % 2 ? 0.05 : -0.04)
      ctx.lineTo(x(reach * (0.8 + wobble + (i / steps) * 0.1) + shift), from + ((h - from) * (i + 0.5)) / steps + shift)
    }
    ctx.lineTo(x(reach * 0.9), h + 9)
    ctx.lineTo(x(-4), h + 9)
    ctx.fill()
  }
}

function palm(ctx: Ctx, x: number, y: number, s: number, lean: number) {
  ctx.strokeStyle = P.bark
  ctx.lineWidth = s * 0.11
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + lean * s * 0.1, y - s * 0.6, x + lean * s * 0.4, y - s)
  ctx.stroke()
  ctx.save()
  ctx.translate(x + lean * s * 0.4, y - s)
  for (let i = 0; i < 7; i++) {
    ctx.save()
    ctx.rotate(-Math.PI + (i / 6) * Math.PI * 1.02 + (i % 2 ? 0.12 : 0))
    ctx.fillStyle = i % 2 ? P.leaf : P.leafLight
    ctx.fill(poly(0, -s * 0.05, s * 0.34, -s * 0.16, s * 0.74, s * 0.08, s * 0.36, s * 0.06, 0, s * 0.05))
    ctx.restore()
  }
  ctx.restore()
}

/** On a wide screen, two paper headlands make the field a cove. Drawn over the sea. */
export function drawHeadlands(ctx: Ctx, v: View) {
  if (v.left < 24) return
  for (const side of [-1, 1] as const) {
    const top = v.top + (side < 0 ? 10 : 34)
    cliff(ctx, v, side, 6, top + v.unit * 14, P.mesaDark, side + 2)
    cliff(ctx, v, side, v.left * 0.16 + 8, top, P.mesa, side + 4)
    cliff(ctx, v, side, v.left * 0.34 + 10, top - 14, P.grassDeep, side + 1)
    cliff(ctx, v, side, v.left * 0.4 + 12, top - 20, P.grass, side + 1)
    if (v.left < 110) continue
    const at = (d: number) => (side < 0 ? d : v.w - d)
    const s = Math.min(v.left * 0.3, 96)
    palm(ctx, at(v.left * 0.2), top + v.unit * 30, s, -side)
    palm(ctx, at(v.left * 0.36), top + v.unit * 64, s * 0.8, side)
    if (v.left > 220) palm(ctx, at(v.left * 0.1), top + v.unit * 84, s * 1.1, -side)
  }
}
