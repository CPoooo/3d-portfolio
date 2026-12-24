import type { Vec } from "./math"
import { EDGE, type Track, beside } from "./tracks"

/**
 * A tiny camera: turns points of the world into points of the screen. The
 * ground is flat and everything on it is a flat piece of paper, so this is
 * all the 3D the game needs.
 */
export type Camera = {
  /** Where the camera is, and how high. */
  x: number
  y: number
  height: number
  yaw: number
  /** How far it looks down, in radians. */
  pitch: number
  /** Screen pixels per unit, one unit away. */
  zoom: number
  /** The middle of the picture on the screen. */
  cx: number
  cy: number
}

/** Nothing closer than this is drawn. */
export const NEAR = 1

/** A point on the screen: x, y, pixels per unit there, and distance from the camera. */
export type Dot = [x: number, y: number, scale: number, depth: number]

/** The turn of the camera last used, worked out once instead of for every point. */
let aimed: Camera | null = null
let [cos, sin, cosDown, sinDown] = [1, 0, 1, 0]
function aim(c: Camera) {
  if (c === aimed) return
  aimed = c
  cos = Math.cos(c.yaw)
  sin = Math.sin(c.yaw)
  cosDown = Math.cos(c.pitch)
  sinDown = Math.sin(c.pitch)
}

export function project(c: Camera, x: number, y: number, z = 0): Dot {
  aim(c)
  const dx = x - c.x
  const dy = y - c.y
  const ahead = dx * cos + dy * sin
  const right = dy * cos - dx * sin
  const down = c.height - z
  const depth = ahead * cosDown + down * sinDown
  const low = down * cosDown - ahead * sinDown
  const scale = c.zoom / Math.max(depth, 0.01)
  return [c.cx + right * scale, c.cy + low * scale, scale, depth]
}

/** The screen height where the sea meets the sky. */
export const horizon = (c: Camera) => c.cy - c.zoom * Math.tan(c.pitch)

/** Distance from the camera to the kart when it follows. */
const REACH = 13.5

/**
 * Behind and above the kart. The kart sits in the same place on every screen,
 * low enough to see the road and high enough to stay clear of a thumb.
 */
export function chase(w: number, h: number, x: number, y: number, yaw: number, wide = 1): Camera {
  // At least 15 units of road fit across and down, whatever the shape of the screen.
  const zoom = Math.min(w / 15, h / 16.5) * REACH * wide
  const kartY = h * (h > w ? 0.62 : 0.7)
  const skyline = h * (h > w ? 0.17 : 0.13)
  const spread = (kartY - skyline) / zoom
  const pitch = Math.atan(spread * 0.9)
  const down = pitch + Math.atan(spread * 0.1)
  return {
    x: x - Math.cos(yaw) * REACH * Math.cos(down),
    y: y - Math.sin(yaw) * REACH * Math.cos(down),
    height: REACH * Math.sin(down),
    yaw,
    pitch,
    zoom,
    cx: w / 2,
    cy: skyline + zoom * Math.tan(pitch),
  }
}

/** The whole track at once, from a camera that never moves. */
export function whole(w: number, h: number, track: Track): Camera {
  const points: Vec[] = track.line2d.flatMap((_, i) => (i % 4 ? [] : [beside(track, i, EDGE + 1), beside(track, i, -EDGE - 1)]))
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const [x, y] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  const box = { left: 10, right: 10, top: 78, bottom: 26 }
  const [roomW, roomH] = [w - box.left - box.right, h - box.top - box.bottom]
  const pitch = 1.05
  const make = (yaw: number, reach: number): Camera => ({
    x: x - Math.cos(yaw) * reach * Math.cos(pitch),
    y: y - Math.sin(yaw) * reach * Math.cos(pitch),
    height: reach * Math.sin(pitch),
    yaw, pitch, zoom: 1000, cx: 0, cy: 0,
  })
  const size = (c: Camera) => {
    const dots = points.map((p) => project(c, p[0], p[1]))
    const [sx, sy] = [dots.map((d) => d[0]), dots.map((d) => d[1])]
    return { left: Math.min(...sx), right: Math.max(...sx), top: Math.min(...sy), bottom: Math.max(...sy) }
  }
  // Turn the map on its side when that fits the screen better.
  const fits = [-Math.PI / 2, 0].map((yaw) => {
    let [near, far] = [60, 4000]
    for (let k = 0; k < 24; k++) {
      const mid = (near + far) / 2
      const s = size(make(yaw, mid))
      if (s.right - s.left <= roomW && s.bottom - s.top <= roomH) far = mid
      else near = mid
    }
    return { yaw, reach: far }
  })
  const best = fits[0].reach <= fits[1].reach ? fits[0] : fits[1]
  const cam = make(best.yaw, best.reach)
  const s = size(cam)
  cam.cx = box.left + (roomW - s.left - s.right) / 2
  cam.cy = box.top + (roomH - s.top - s.bottom) / 2
  return cam
}

/**
 * Adds a ground shape to the canvas path, cut off where the ground passes
 * under the camera. It runs thousands of times a frame, so it makes no arrays:
 * the leftovers would make a phone stop now and then to clear them away.
 */
export function trace(g: CanvasRenderingContext2D, c: Camera, points: readonly Vec[], shiftX = 0, shiftY = 0) {
  aim(c)
  const n = points.length
  const baseLow = c.height * cosDown
  const baseDepth = c.height * sinDown
  const ox = shiftX - c.x
  const oy = shiftY - c.y
  let started = false
  let [pr, pl, pd] = [0, 0, 0]
  for (let i = -1; i < n; i++) {
    const p = points[i < 0 ? n - 1 : i]
    const x = p[0] + ox
    const y = p[1] + oy
    const ahead = x * cos + y * sin
    const right = y * cos - x * sin
    const low = baseLow - ahead * sinDown
    const depth = baseDepth + ahead * cosDown
    if (i >= 0) {
      if (pd >= NEAR !== depth >= NEAR) {
        const t = (NEAR - pd) / (depth - pd)
        const k = c.zoom / NEAR
        const [sx, sy] = [c.cx + (pr + (right - pr) * t) * k, c.cy + (pl + (low - pl) * t) * k]
        if (started) g.lineTo(sx, sy)
        else g.moveTo(sx, sy)
        started = true
      }
      if (depth >= NEAR) {
        const k = c.zoom / depth
        if (started) g.lineTo(c.cx + right * k, c.cy + low * k)
        else g.moveTo(c.cx + right * k, c.cy + low * k)
        started = true
      }
    }
    pr = right
    pl = low
    pd = depth
  }
  if (started) g.closePath()
}
