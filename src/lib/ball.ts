/**
 * The beach ball (spec 41): light, bouncy, and it floats. Pure numbers, stepped at a fixed rate so it
 * flies the same on every screen. Nothing here imports three.js.
 */
import { JUMP_BUFFER } from "./jump"
import { CHARACTER_RADIUS, dist, type Obstacle, type Vec2 } from "./walk"
import type { Vec3 } from "./camera"

export const BALL_RADIUS = 0.85
/** Where it waits for a first kick: on the plaza, beside the landing spot. */
export const BALL_START: Vec2 = [2.5, 1.4]

export type Ball = { pos: Vec3; vel: Vec3 }

export type BallGround = {
  /** Height of the ground at a point. */
  ground: (x: number, z: number) => number
  sea: number
  /** Everything it bounces off, as upright cylinders. */
  obstacles: readonly Obstacle[]
  /** The sea carries it toward here, and so to a beach. */
  home: Vec2
  /** Brings a point that is too far out at sea back to the edge. */
  hold: (at: Vec2) => Vec2
}

/** Whoever may kick it: where they are, how they move, and the height of their feet. */
export type Kicker = { pos: Vec2; vel: Vec2; feet: number }

const STEP = 1 / 120
/** Mostly air, so it falls at half the explorer's pace. */
const GRAVITY = 15
/** Speed kept in a bounce off the ground, and off anything upright. */
const BOUNCE = 0.62
const WALL_BOUNCE = 0.7
/** Slower than this, a landing is the end of the bouncing. */
const REST = 1.1
/** Share of its speed lost in a second, roughly: in the air, rolling, and on the water. */
const DRAG = { air: 0.25, ground: 0.75, water: 0.7 }
/** How much of it is above the water when it floats, in radii above the surface to its middle. */
const FLOATS = 0.7
/** The sea brings it back to the beach at about this pull. */
const HOMEWARD = 0.5
/** A kick sends it off this much faster than the foot, and a run lifts it off the ground. */
const KICK = 1.45
const KICK_LEAST = 1.6
const LOFT = 0.55
/** Nothing sends it faster than this. */
const TOP_SPEED = 16
/** The explorer's height, for whether a ball in the air passes over their head. */
const KICKER_HEIGHT = 2.1

export const restingBall = (ground: BallGround["ground"]): Ball => ({
  pos: [BALL_START[0], ground(...BALL_START) + BALL_RADIUS, BALL_START[1]],
  vel: [0, 0, 0],
})

/** One frame. `kicked` is how hard it was hit in it, 0 for not at all. */
export function ballFrame(ball: Ball, kicker: Kicker, world: BallGround, dt: number): Ball & { kicked: number } {
  let kicked = 0
  let { pos, vel } = ball
  for (let left = dt; left > 1e-6; left -= STEP) {
    const next = step(pos, vel, kicker, world, Math.min(STEP, left))
    ;({ pos, vel } = next)
    kicked = Math.max(kicked, next.kicked)
  }
  return { pos, vel, kicked }
}

function step([x, y, z]: Vec3, [vx, vy, vz]: Vec3, kicker: Kicker, { ground, sea, obstacles, home, hold }: BallGround, dt: number) {
  const floor = ground(x, z) + BALL_RADIUS
  const surface = sea + FLOATS * BALL_RADIUS
  const afloat = surface > floor && y < surface + 0.15
  const down = y <= floor + 0.02

  // Up and down.
  if (afloat) vy += ((surface - y) * 45 - vy * 5) * dt
  else vy -= GRAVITY * dt

  // Along the ground: it rolls downhill, and everything slows it.
  if (down) {
    const slope = 0.3
    vx -= ((ground(x + slope, z) - ground(x - slope, z)) / (2 * slope)) * GRAVITY * 0.7 * dt
    vz -= ((ground(x, z + slope) - ground(x, z - slope)) / (2 * slope)) * GRAVITY * 0.7 * dt
  }
  const [hx, hz] = [home[0] - x, home[1] - z]
  const r = Math.hypot(hx, hz)
  if (afloat && r > 1) {
    vx += (hx / r) * HOMEWARD * dt
    vz += (hz / r) * HOMEWARD * dt
  }
  const slow = Math.exp(-(afloat ? DRAG.water : down ? DRAG.ground : DRAG.air) * dt)
  vx *= slow
  vz *= slow
  // Grass holds a ball that has all but stopped.
  if (down && !afloat && Math.hypot(vx, vz) < 0.12) vx = vz = 0

  x += vx * dt
  y += vy * dt
  z += vz * dt

  const under = ground(x, z) + BALL_RADIUS
  if (y < under) {
    y = under
    if (vy < 0) vy = vy < -REST ? -vy * BOUNCE : 0
  }

  /** Out of whatever it overlaps, along the shortest way, and off it again. */
  const off = (at: Vec2, gap: number, bounce: number) => {
    const d = Math.hypot(x - at[0], z - at[1])
    if (d >= gap) return null
    const [nx, nz] = d < 1e-6 ? [0, 1] : [(x - at[0]) / d, (z - at[1]) / d]
    x = at[0] + nx * gap
    z = at[1] + nz * gap
    const into = vx * nx + vz * nz
    if (into < 0) {
      vx -= (1 + bounce) * into * nx
      vz -= (1 + bounce) * into * nz
    }
    return [nx, nz] as const
  }

  let kicked = 0
  // Feet this high are on their way over it. A jump that nudged it away first would never land on it.
  if (kicker.feet < y - BALL_RADIUS * 0.35 && y - BALL_RADIUS < kicker.feet + KICKER_HEIGHT) {
    const way = off(kicker.pos, BALL_RADIUS + CHARACTER_RADIUS, 0.4)
    if (way) {
      const push = kicker.vel[0] * way[0] + kicker.vel[1] * way[1]
      const along = vx * way[0] + vz * way[1]
      const send = push > 0.3 ? Math.max(KICK_LEAST, push * KICK) : 0
      if (send > along) {
        vx += way[0] * (send - along)
        vz += way[1] * (send - along)
        // A run gets under it. A stroll only rolls it.
        if (push > 4) vy = Math.max(vy, push * LOFT)
        kicked = send - along
      }
    }
  }
  // Last, so a ball caught between the explorer and a tree ends up beside the explorer and never inside the tree.
  for (const o of obstacles) off(o.position, o.radius + BALL_RADIUS * 0.9, WALL_BOUNCE)

  const held = hold([x, z])
  if (held[0] !== x || held[1] !== z) {
    ;[x, z] = held
    vx = vz = 0
  }
  const speed = Math.hypot(vx, vz)
  if (speed > TOP_SPEED) {
    vx *= TOP_SPEED / speed
    vz *= TOP_SPEED / speed
  }
  return { pos: [x, y, z] as Vec3, vel: [vx, vy, vz] as Vec3, kicked }
}

/** Do feet at this height, on their way down, land on the ball? Generous: anything over its upper half counts. */
export function over(ball: Ball, pos: Vec2, feet: number) {
  const above = feet - ball.pos[1]
  return above > 0 && above < BALL_RADIUS * 1.3 && dist(pos, [ball.pos[0], ball.pos[2]]) < BALL_RADIUS + CHARACTER_RADIUS * 0.8
}

/** Falling on to the ball, and so close to it that a press of jump now is the high bounce. */
export const nearlyOver = (ball: Ball, pos: Vec2, feet: number, vy: number) => vy < 0 && over(ball, pos, Math.min(feet, Math.max(ball.pos[1] + 0.1, feet + vy * JUMP_BUFFER)))

/** Rising speed off the top of the ball: about 3 up, or nearly 5 for a jump pressed at the right moment. */
export const SPRING = 13.5
export const SPRING_TIMED = 17

/** The ball under a landing: pressed down, and it keeps its place. */
export const pressed = (ball: Ball): Ball => ({ pos: ball.pos, vel: [ball.vel[0] * 0.4, -5, ball.vel[2] * 0.4] })
