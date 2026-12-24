import { PALETTE } from "@/components/world/palette"

/** The few tools everything is cut with: flat shapes, a pale cut edge, a flat shadow. */
export type Ctx = CanvasRenderingContext2D

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)

export function mix(a: string, b: string, t: number): string {
  const part = (i: number) =>
    Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, "0")
  return `#${part(0)}${part(1)}${part(2)}`
}

export const alpha = (hex: string, a: number) =>
  `rgba(${channel(hex, 0)},${channel(hex, 1)},${channel(hex, 2)},${a})`

export const SHADOW = alpha(PALETTE.shade, 0.24)

/** A closed polygon from a flat list: x, y, x, y. */
export function poly(...p: number[]): Path2D {
  const path = new Path2D()
  for (let i = 0; i < p.length; i += 2) {
    if (i) path.lineTo(p[i], p[i + 1])
    else path.moveTo(p[0], p[1])
  }
  path.closePath()
  return path
}

export function both(...paths: Path2D[]): Path2D {
  const all = new Path2D()
  for (const p of paths) all.addPath(p)
  return all
}

export function disc(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/** A row of paper wave crests from left to right. The caller has moved to the start. */
export function crests(ctx: Ctx, x0: number, x1: number, y: number, period: number, height: number, slide: number) {
  let x = x0 - period + (((slide % period) + period) % period) - period
  ctx.lineTo(x, y)
  for (; x < x1 + period; x += period) ctx.quadraticCurveTo(x + period / 2, y - height * 2, x + period, y)
}

/** Fine speckle laid over everything once, so flat colour reads as paper. */
export function drawGrain(ctx: Ctx, w: number, h: number) {
  const tile = document.createElement("canvas")
  tile.width = tile.height = 128
  const t = tile.getContext("2d")!
  const data = t.createImageData(128, 128)
  let n = 7
  for (let i = 0; i < data.data.length; i += 4) {
    n = (n * 16807) % 2147483647
    const v = n % 256
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v > 127 ? 255 : 30
    data.data[i + 3] = Math.abs(v - 128) / 11
  }
  t.putImageData(data, 0, 0)
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!
  ctx.fillRect(0, 0, w, h)
}
