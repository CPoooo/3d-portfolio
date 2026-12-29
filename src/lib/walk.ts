/**
 * Movement rules for the world, as small pure functions on the ground plane.
 * A point is [x, z]. Nothing here imports three.js.
 */

import type { Landmark } from "@/content/map"

export type Vec2 = [number, number]

export const WALK_SPEED = 6.2
/** A run, as a multiple of WALK_SPEED: the edge of the joystick, or Shift on a keyboard. */
export const RUN = 1.35
/** Landmark footprint radius the character can't walk through. */
export const FOOTPRINT: Record<Landmark, number> = {
  pole: 0.45,
  printer: 0.9,
  mailbox: 0.5,
  house: 2.3,
  tree: 1.1,
  cactus: 0.8,
  windmill: 1.4,
  lighthouse: 1.5,
  arcade: 2.4,
  piano: 2.2,
}
export const CHARACTER_RADIUS = 0.45

export function len([x, z]: Vec2) {
  return Math.hypot(x, z)
}

export function dist(a: Vec2, b: Vec2) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

/** Move toward a target at `speed`, never overshooting. */
export function stepToward(pos: Vec2, target: Vec2, speed: number, dt: number): { pos: Vec2; arrived: boolean } {
  const dx = target[0] - pos[0]
  const dz = target[1] - pos[1]
  const d = Math.hypot(dx, dz)
  const step = speed * dt
  if (d <= step || d < 1e-6) return { pos: [target[0], target[1]], arrived: true }
  return { pos: [pos[0] + (dx / d) * step, pos[1] + (dz / d) * step], arrived: false }
}

const KEYMAP: Record<string, Vec2> = {
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
}

export function isMoveKey(key: string) {
  return key.toLowerCase() in KEYMAP
}

/** Held keys to a unit direction. Opposite keys cancel. */
export function inputVector(held: Iterable<string>): Vec2 {
  let x = 0
  let z = 0
  const seen = new Set<string>()
  for (const k of held) {
    const v = KEYMAP[k.toLowerCase()]
    const id = v?.join()
    if (!v || seen.has(id!)) continue
    seen.add(id!)
    x += v[0]
    z += v[1]
  }
  const l = Math.hypot(x, z)
  return l ? [x / l, z / l] : [0, 0]
}

/**
 * A direction as seen on screen (x right, z down, the way keys and the stick
 * give it) to one on the ground, for a camera turned by `yaw`.
 */
export function viewToGround([x, z]: Vec2, yaw: number): Vec2 {
  const s = Math.sin(yaw)
  const c = Math.cos(yaw)
  return [x * c + z * s, z * c - x * s]
}

/** Keep a point within `radius` of the centre. */
export function clampToIsland(p: Vec2, radius: number): Vec2 {
  const l = len(p)
  return l <= radius ? p : [(p[0] / l) * radius, (p[1] / l) * radius]
}

/** Push a point out of every circular footprint it overlaps. */
export function resolveCollisions(p: Vec2, obstacles: { position: Vec2; radius: number }[], self = CHARACTER_RADIUS): Vec2 {
  let [x, z] = p
  for (const o of obstacles) {
    const min = o.radius + self
    const dx = x - o.position[0]
    const dz = z - o.position[1]
    const d = Math.hypot(dx, dz)
    if (d >= min) continue
    if (d < 1e-6) {
      x = o.position[0]
      z = o.position[1] + min
    } else {
      x = o.position[0] + (dx / d) * min
      z = o.position[1] + (dz / d) * min
    }
  }
  return [x, z]
}

/** How close the character must be to a landmark to open it: its footprint plus a step or two. */
export function reach(landmark: Landmark) {
  return FOOTPRINT[landmark] + CHARACTER_RADIUS + 1.4
}

/** Closest place within reach (measured from each footprint's edge), or null. */
export function nearestPlace<T extends { position: Vec2; landmark: Landmark }>(p: Vec2, places: T[]): T | null {
  let best: T | null = null
  let bestD = Infinity
  for (const pl of places) {
    const d = dist(p, pl.position) - FOOTPRINT[pl.landmark]
    if (d <= reach(pl.landmark) - FOOTPRINT[pl.landmark] && d < bestD) {
      best = pl
      bestD = d
    }
  }
  return best
}

/** Where to stop in front of a place: on the line from the place toward `from`, a little outside its footprint. */
export function approachPoint(place: Vec2, landmark: Landmark, from: Vec2): Vec2 {
  const dx = from[0] - place[0]
  const dz = from[1] - place[1]
  const d = Math.hypot(dx, dz)
  const r = FOOTPRINT[landmark] + CHARACTER_RADIUS + 0.5
  if (d < 1e-6) return [place[0], place[1] + r]
  return [place[0] + (dx / d) * r, place[1] + (dz / d) * r]
}

/** Shortest signed difference between two angles. */
export function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

/** Frame-rate independent exponential smoothing factor. */
export function damp(lambda: number, dt: number) {
  return 1 - Math.exp(-lambda * dt)
}

export type Obstacle = {
  position: Vec2
  radius: number
  /** How high it reaches, for whoever flies over it. Left out, it is about as high as a house. */
  top?: number
}

/**
 * Step toward a target, curving around any footprint in the way instead of
 * walking into it. Obstacles that hold the target itself are ignored, so you
 * can still walk right up to the place you picked.
 */
export function steerStep(pos: Vec2, target: Vec2, obstacles: Obstacle[], speed: number, dt: number) {
  const dx = target[0] - pos[0]
  const dz = target[1] - pos[1]
  const d = Math.hypot(dx, dz)
  const step = speed * dt
  if (d <= step || d < 1e-6) return { pos: [target[0], target[1]] as Vec2, arrived: true }
  let ux = dx / d
  let uz = dz / d
  for (const o of obstacles) {
    const clear = o.radius + CHARACTER_RADIUS + 0.25
    if (dist(target, o.position) < clear + 0.4) continue
    const ox = o.position[0] - pos[0]
    const oz = o.position[1] - pos[1]
    const along = ox * ux + oz * uz
    if (along <= 0 || along > Math.min(d, clear + 2.2)) continue
    // p is the heading turned a quarter left; s says which side of the path the obstacle is on.
    const px = -uz
    const pz = ux
    const side = ox * px + oz * pz
    const lateral = Math.abs(side)
    if (lateral >= clear) continue
    // Turn away from the obstacle, harder the more head-on it is.
    const push = (1 - lateral / clear) * 1.6 * (side >= 0 ? -1 : 1)
    ux += px * push
    uz += pz * push
    const l = Math.hypot(ux, uz)
    ux /= l
    uz /= l
  }
  return { pos: [pos[0] + ux * step, pos[1] + uz * step] as Vec2, arrived: false }
}

/** Slower than this a walk would never get going, so it's the least it moves at. */
const CREEP = 0.5
/** A frame that covers less than this share of what it should have is blocked. */
const BLOCKED_SHARE = 0.2
/** Seconds of being blocked before a walk gives up. */
const GIVE_UP_AFTER = 0.35

/** A walk under way: the corners still ahead (see route.ts), the last one its target, and seconds spent blocked. */
export type Walk = { route: Vec2[]; stuck: number }

/** One frame of a walk: steer to the next corner, stay out of everything, and notice when it's getting nowhere. */
export function walkFrame(from: Vec2, { route, stuck }: Walk, speed: number, obstacles: Obstacle[], radius: number, dt: number) {
  const step = steerStep(from, route[0], obstacles, Math.max(speed, CREEP), dt)
  const pos = clampToIsland(resolveCollisions(step.pos, obstacles), radius)
  const ahead = step.arrived ? route.slice(1) : route
  const blocked = !step.arrived && dist(pos, from) < Math.max(speed, 1) * dt * BLOCKED_SHARE
  const walk: Walk = { route: ahead, stuck: blocked ? stuck + dt : 0 }
  return { pos, toward: step.pos, walk, done: !ahead.length || walk.stuck > GIVE_UP_AFTER }
}

/* ------------------------------------------------------------ feel (spec 07) */

/** How fast the explorer picks up speed and sheds it, in units per second squared. */
export const WALK_ACCEL = 26
export const WALK_DECEL = 38

/** Move `current` speed toward `target` with separate limits for speeding up and slowing down. */
export function approachSpeed(current: number, target: number, dt: number, accel = WALK_ACCEL, decel = WALK_DECEL) {
  if (current < target) return Math.min(target, current + accel * dt)
  return Math.max(Math.max(0, target), current - decel * dt)
}

/** Top speed allowed with `distance` left to go, so a walk eases into its stop. */
export function arrivalSpeed(distance: number, max = WALK_SPEED, decel = WALK_DECEL * 0.45) {
  return Math.min(max, Math.max(1.6, Math.sqrt(2 * decel * Math.max(0, distance))))
}

/**
 * Where the camera should look: a point `ahead` units up the screen from the
 * explorer (for a camera turned by `yaw`), eased toward a place being approached (at most halfway there) so
 * the place slides into frame. Places beyond 14 units don't pull at all.
 */
export function frameAim(pos: Vec2, focus: Vec2 | null, ahead: number, yaw = 0): Vec2 {
  const [ax, az] = viewToGround([0, -ahead], yaw)
  const base: Vec2 = [pos[0] + ax, pos[1] + az]
  if (!focus) return base
  const d = dist(pos, focus)
  const pull = Math.max(0, 1 - Math.max(0, d - 4) / 10)
  if (pull <= 0) return base
  const mid: Vec2 = [(pos[0] + focus[0]) / 2, (pos[1] + focus[1]) / 2]
  const w = pull * 0.85
  return [base[0] + (mid[0] - base[0]) * w, base[1] + (mid[1] - base[1]) * w]
}

/** Camera distance as a multiple of the resting shot (camera.ts): close enough to read a place, far enough to see the whole island. */
export const ZOOM_MIN = 0.6
export const ZOOM_MAX = 3
export function clampZoom(z: number) {
  if (!Number.isFinite(z)) return 1
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))
}

/** Seconds standing still before the explorer starts to fidget. */
export const IDLE_AFTER = 3

/** Idle fidget after standing still `t` seconds: a slow look left and right, and a small hop every few seconds. */
export function idlePose(t: number) {
  if (t < IDLE_AFTER) return { look: 0, hop: 0 }
  const u = t - IDLE_AFTER
  const ramp = Math.min(1, u / 0.8)
  const look = Math.sin(u * 0.9) * 0.55 * ramp * (0.6 + 0.4 * Math.sin(u * 0.37))
  const cycle = u % 5.5
  const hop = cycle > 4.6 && cycle < 5.0 ? Math.sin(((cycle - 4.6) / 0.4) * Math.PI) * 0.22 : 0
  return { look, hop }
}
