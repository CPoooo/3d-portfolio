/**
 * How the view rises from the boat until the sea is a chart. Halfway up the
 * camera looks straight down, and from there a flat sheet of paper laid on the
 * screen lines up with the sea exactly, so one can turn into the other.
 */
import type { Vec3 } from "@/lib/camera"
import { angleDelta, type Vec2 } from "@/lib/walk"

/** The part of the world that must be on screen when the chart is open. */
export const CHART_BOUNDS = { x0: -250, x1: 250, z0: -262, z1: 178 } as const
/** Where the paper starts to spread, and where it covers everything. */
export const PAPER = { from: 0.55, to: 0.86 } as const
/** The camera looks straight down from here on. */
const OVERHEAD = 0.5
/** The real camera climbs no higher than this: by then the paper covers the view. */
const CEILING = 560

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

export type Fit = {
  /** Pixels to one unit of sea. */
  scale: number
  /** The spot of sea in the middle of the screen. */
  middle: Vec2
}

/** Lay the whole chart out on a screen, clear of what stands at the top and bottom. */
export function fitChart(width: number, height: number): Fit {
  const wide = width > height
  const edge = { top: wide ? 70 : 128, bottom: wide ? 40 : 210, side: 14, right: wide ? 360 : 14 }
  const { x0, x1, z0, z1 } = CHART_BOUNDS
  const [w, h] = [width - edge.side - edge.right, height - edge.top - edge.bottom]
  const scale = Math.max(0.2, Math.min(w / (x1 - x0), h / (z1 - z0)))
  return {
    scale,
    middle: [(x0 + x1) / 2 + (width / 2 - (edge.side + w / 2)) / scale, (z0 + z1) / 2 + (height / 2 - (edge.top + h / 2)) / scale],
  }
}

/** The camera before the climb. `yaw` is where it sits around what it looks at. */
export type Base = { focus: Vec3; distance: number; pitch: number; yaw: number; fov: number }

/** Take a camera pose apart. */
export function baseOf(position: Vec3, aim: Vec3, fov: number): Base {
  const [dx, dy, dz] = [position[0] - aim[0], position[1] - aim[1], position[2] - aim[2]]
  const distance = Math.hypot(dx, dy, dz)
  return { focus: aim, distance, pitch: Math.asin(dy / distance), yaw: Math.atan2(dx, dz), fov }
}

export type Rise = {
  position: Vec3
  aim: Vec3
  up: Vec3
  /** Once overhead: how the paper lies on the screen. `scale` is against its final size. */
  paper: { share: number; scale: number; turn: number; focus: Vec2 }
}

/** The camera, and the paper, `pull` of the way up (0 to 1). */
export function riseAt(pull: number, base: Base, fit: Fit, height: number, floor: number): Rise {
  const p = clamp01(pull)
  const tip = smooth(p / OVERHEAD)
  const pitch = base.pitch + (Math.PI / 2 - base.pitch) * tip
  const yaw = base.yaw + angleDelta(base.yaw, 0) * smooth(p)
  const lens = 2 * Math.tan((base.fov * Math.PI) / 360)
  // Climbing by equal factors looks even, the way zooming a map does.
  const full = height / (fit.scale * lens)
  const distance = base.distance * Math.pow(full / base.distance, smooth(p) * 0.35 + p * 0.65)
  // Move across late: first straight up from where you are, then over to the middle of the chart.
  const over = smooth((p - 0.25) / 0.75)
  const focus: Vec2 = [base.focus[0] + (fit.middle[0] - base.focus[0]) * over, base.focus[2] + (fit.middle[1] - base.focus[2]) * over]
  const y = base.focus[1] + (floor - base.focus[1]) * tip
  const d = Math.min(distance, CEILING)
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)]
  const flat = Math.cos(pitch) * d
  return {
    position: [focus[0] + s * flat, y + Math.sin(pitch) * d, focus[1] + c * flat],
    aim: [focus[0], y, focus[1]],
    up: [-s, 0, -c],
    paper: { share: smooth((p - PAPER.from) / (PAPER.to - PAPER.from)), scale: full / distance, turn: yaw, focus },
  }
}

/** Where a spot of sea is on the open chart, in pixels. */
export function onChart([x, z]: Vec2, fit: Fit, width: number, height: number): Vec2 {
  return [width / 2 + (x - fit.middle[0]) * fit.scale, height / 2 + (z - fit.middle[1]) * fit.scale]
}

/** The CSS for the paper: laid out for the open chart, then moved to match the camera. */
export function paperMatrix({ scale, turn, focus }: Rise["paper"], fit: Fit) {
  const [c, s] = [Math.cos(turn) * scale, Math.sin(turn) * scale]
  const [dx, dz] = [(fit.middle[0] - focus[0]) * fit.scale, (fit.middle[1] - focus[1]) * fit.scale]
  return [c, s, -s, c, c * dx - s * dz, s * dx + c * dz] as const
}
