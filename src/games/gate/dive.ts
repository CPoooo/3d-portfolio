/** The way down: where the camera is at each depth, and how fast the clock ticks there. */

export type View = { x: number; y: number; scale: number }
export type Rect = readonly [x: number, y: number, width: number, height: number]
/** The part of the screen that controls leave free, in pixels. */
export type Free = { width: number; height: number; top: number; right: number; bottom: number; left: number }

/** The view that shows a rectangle whole, in the middle of the free part. */
export function fit([x, y, w, h]: Rect, free: Free): View {
  const width = free.width - free.left - free.right
  const height = free.height - free.top - free.bottom
  const scale = Math.min(width / w, height / h)
  return {
    x: x + w / 2 - (free.left - free.right) / 2 / scale,
    y: y + h / 2 - (free.top - free.bottom) / 2 / scale,
    scale,
  }
}

/** From one view to another so that one point of the world stands still all the way. */
export function between(a: View, b: View, t: number): View {
  if (t <= 0) return a
  if (t >= 1) return b
  const scale = a.scale * (b.scale / a.scale) ** t
  const even = 1 / b.scale - 1 / a.scale
  const how = Math.abs(even * a.scale) < 1e-9 ? t : (1 / scale - 1 / a.scale) / even
  return { x: a.x + (b.x - a.x) * how, y: a.y + (b.y - a.y) * how, scale }
}

/** `depth` 2.5 is halfway from stop 2 to stop 3. */
export function along(stops: readonly View[], depth: number): View {
  const i = Math.max(0, Math.min(stops.length - 2, Math.floor(depth)))
  return between(stops[i], stops[i + 1], depth - i)
}

/** The depth whose view has this scale. */
export function depthOf(stops: readonly View[], scale: number): number {
  if (scale <= stops[0].scale) return 0
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, b] = [stops[i].scale, stops[i + 1].scale]
    if (scale <= b) return i + Math.log(scale / a) / Math.log(b / a)
  }
  return stops.length - 1
}

/** Ticks a second. Flat out until the chip fills the view, then slower the closer you get. */
export function clock(scale: number, chip: number, gate: number, full: number, slowest: number): number {
  const u = Math.max(0, Math.min(1, Math.log(scale / chip) / Math.log(gate / chip)))
  return full * (slowest / full) ** u
}

// ---- The world is measured in the game's own pixels: the screen is 0, 0 to 128, 96

export const SCREEN: Rect = [0, 0, 128, 96]
/** Between the chip and the sheet of memory beside it, and how wide that sheet is, in the chip's units. */
export const BOARD = { gap: 20, sheet: 121.6 } as const

/** Where the chip hides: behind the explorer's visor, and so small that it fits there. */
export type Nest = {
  /** The chip's top left corner, and the size of one of its units. */
  x: number
  y: number
  unit: number
}
export function nest(chip: { width: number; height: number }, visor: number): Nest {
  const across = chip.width + BOARD.gap + BOARD.sheet
  const unit = 3.7 / across
  return { unit, x: 33 - (across * unit) / 2, y: visor + 1.95 - (chip.height * unit) / 2 }
}
export const toWorld = (n: Nest, [x, y, w, h]: Rect): Rect => [n.x + x * n.unit, n.y + y * n.unit, w * n.unit, h * n.unit]

/** The six stops on the way down. `ear` is the block that listens to the button, `gate` the one gate. */
export function stopsFor(free: Free, visor: number, n: Nest, chip: { width: number; height: number }, ear: Rect, gate: { x: number; y: number }): View[] {
  const wide = free.width > 760
  return [
    fit([-32, -62, 192, 284], free),
    fit([-6, -6, 140, 108], free),
    fit([19, visor - 8, 28, 28], free),
    // Beside the chip lies its memory, where there is room to show it.
    fit(toWorld(n, [-5, -16, (wide ? chip.width + BOARD.gap + BOARD.sheet : chip.width) + 10, chip.height + 22]), free),
    fit(toWorld(n, [ear[0] - 3, ear[1] - 3, ear[2] + 6, ear[3] + 6]), free),
    fit(toWorld(n, [gate.x - 1.5, gate.y - 1.15, 3, 2.3]), free),
  ]
}

/** The first row of the visor's glass in the picture. It moves when the explorer jumps. */
export function findVisor(picture: Uint8Array): number | undefined {
  const GLASS = 11
  for (let y = 20; y < 80; y++) if (picture[y * 128 + 33] === GLASS && picture[(y + 1) * 128 + 34] === GLASS) return y
}
