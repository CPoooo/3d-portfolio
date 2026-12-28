/**
 * How the boat moves and floats. Plain numbers in, plain numbers out: no
 * three.js, no React. One stick or the arrow keys drive all of it.
 *
 * Headings match the explorer's: 0 faces +z and a positive turn is to port (left).
 */
import { STICK_MAX_SPEED } from "@/lib/joystick"
import { angleDelta, damp, inputVector, viewToGround, type Vec2 } from "@/lib/walk"
import { BUMPERS, HALF_BEAM, STERN, BOW } from "./hull"
import { dirAt, exposureAt, offShore, shoreAt, waterAt, type Coast, type Water } from "./sea"

export type Boat = {
  x: number
  z: number
  heading: number
  /** Units per second along the heading. Negative goes astern. */
  speed: number
  /** Radians per second. */
  turn: number
}

/* -------------------------------------------------------------------- helm */

/** What the visitor asks for: a direction as seen on screen (x right, z down) and how hard, 0 to 1. */
export type Helm = { dir: Vec2; throttle: number }

const IDLE_HELM: Helm = { dir: [0, 0], throttle: 0 }

/** Keys win over the stick, as they do on land. */
export function readHelm(held: Iterable<string>, stick: { dir: Vec2; speed: number }): Helm {
  const keys = inputVector(held)
  if (keys[0] || keys[1]) return { dir: keys, throttle: 1 }
  if (stick.speed <= 0) return IDLE_HELM
  return { dir: stick.dir, throttle: Math.min(1, stick.speed / STICK_MAX_SPEED) }
}

/* ------------------------------------------------------------------ sailing */

/** Top speed. The explorer runs at 8.4, so the boat is worth getting into. */
export const TOP_SPEED = 11.5
export const ASTERN_SPEED = 2.6
/** Fastest turn, a full circle in just under five seconds. */
export const TURN_MAX = 1.3

/** Easing rates per second. A boat is allowed to glide; the turn answers almost at once, because that is what feels like control. */
const RATE = { gather: 1.1, coast: 0.75, brake: 2.4, turn: 8 } as const
/** Turn asked for per radian between the bow and where you point, so small corrections stay small. */
const TURN_GAIN = 3
/** Share of the turn available when barely moving: enough to leave a beach nose-first. */
const TURN_AT_REST = 0.55
/** Speed given up in the hardest turn. */
const TURN_DRAG = 0.3
/** The stick counts as pulled back inside this cone (cosine from straight down). */
const BACK_CONE = 0.8

/** Longest step the sums take at once. Slow frames are cut into several, so every phone sails the same boat. */
const STEP = 1 / 60

export const forward = (heading: number): Vec2 => [Math.sin(heading), Math.cos(heading)]

/** Move the boat by `dt` seconds. `yaw` is where the camera sits around it, because up on the stick is always away from the camera. */
export function sail(boat: Boat, helm: Helm, yaw: number, water: Water, dt: number) {
  const steps = Math.max(1, Math.ceil(dt / STEP - 1e-6))
  for (let i = 0; i < steps; i++) sailStep(boat, helm, yaw, water, dt / steps)
}

function sailStep(boat: Boat, { dir, throttle }: Helm, yaw: number, water: Water, dt: number) {
  let wantSpeed = 0
  let wantTurn = 0
  const steering = throttle > 0 && (dir[0] !== 0 || dir[1] !== 0)
  if (steering && dir[1] > BACK_CONE) {
    // Pulled back: slow down, then back off gently, still able to swing the bow.
    wantSpeed = -ASTERN_SPEED * throttle
    wantTurn = -dir[0] * TURN_MAX * 0.5
  } else if (steering) {
    const [gx, gz] = viewToGround(dir, yaw)
    const off = angleDelta(boat.heading, Math.atan2(gx, gz))
    const grip = TURN_AT_REST + (1 - TURN_AT_REST) * Math.min(1, Math.abs(boat.speed) / (TOP_SPEED * 0.4))
    wantTurn = Math.max(-1, Math.min(1, (off * TURN_GAIN) / TURN_MAX)) * TURN_MAX * grip
    wantSpeed = TOP_SPEED * throttle * (1 - TURN_DRAG * Math.abs(wantTurn / TURN_MAX))
  }

  const rate = !steering ? RATE.coast : wantSpeed < boat.speed ? RATE.brake : RATE.gather
  boat.speed += (wantSpeed - boat.speed) * damp(rate, dt)
  if (!steering && Math.abs(boat.speed) < 0.05) boat.speed = 0
  boat.turn += (wantTurn - boat.turn) * damp(RATE.turn, dt)

  // The far edge of the sea takes the way off you and brings the bow round toward home.
  const out = Math.hypot(boat.x, boat.z)
  const pressure = Math.min(1, Math.max(0, (out - (water.edge - EDGE_BAND)) / EDGE_BAND))
  if (pressure > 0) {
    const [fx, fz] = forward(boat.heading)
    const outward = (fx * boat.x + fz * boat.z) / out
    limit(boat, TOP_SPEED * (1 - Math.max(0, outward * Math.sign(boat.speed)) * pressure), dt)
    // Full strength pointing out, half along the edge, none once the bow points home.
    const home = angleDelta(boat.heading, Math.atan2(-boat.x, -boat.z))
    if (steering) boat.heading += Math.sign(home) * ((1 + outward) / 2) * pressure * EDGE_TURN * dt
  }

  boat.heading += boat.turn * dt
  const [fx, fz] = forward(boat.heading)
  boat.x += fx * boat.speed * dt
  boat.z += fz * boat.speed * dt

  const past = Math.hypot(boat.x, boat.z) / water.edge
  if (past > 1) {
    boat.x /= past
    boat.z /= past
  }
  for (const coast of water.coasts) keepOff(boat, coast, dt)
}

/** Width of the band before the edge of the sea where it starts to push back. */
const EDGE_BAND = 14
/** How fast the edge brings the bow round, in radians per second: a little more than the rudder can fight. */
const EDGE_TURN = 1.6

/** How fast a beach or the edge of the sea takes speed off, in units per second squared. */
const SCRAPE = 34

function limit(boat: Boat, allowed: number, dt: number) {
  const over = Math.abs(boat.speed) - allowed
  if (over > 0) boat.speed -= Math.sign(boat.speed) * Math.min(over, SCRAPE * dt)
}

/** Water kept between the hull and the waterline, so the keel never touches sand. */
const SHORE_GAP = 0.75
/** How fast a beach pushes the bow round, so you slide along it instead of sticking to it. */
const DEFLECT = 1.6

/** Hold the hull off a beach: pushed straight out, slowed by how squarely it hit, and turned to run along the sand. */
function keepOff(boat: Boat, coast: Coast, dt: number) {
  for (const { at, radius } of BUMPERS) {
    const [fx, fz] = forward(boat.heading)
    const dx = boat.x + fx * at - coast.x
    const dz = boat.z + fz * at - coast.z
    const d = Math.hypot(dx, dz)
    if (d > coast.reach + radius + SHORE_GAP) continue
    const push = shoreAt(coast, Math.atan2(dx, -dz)) + radius + SHORE_GAP - d
    if (push <= 0) continue
    // Straight out from the middle of the island is close enough to straight off the beach.
    const nx = d > 1e-6 ? dx / d : 0
    const nz = d > 1e-6 ? dz / d : 1
    boat.x += nx * push
    boat.z += nz * push
    const into = -(fx * nx + fz * nz) * Math.sign(boat.speed)
    if (into <= 0) continue
    limit(boat, TOP_SPEED * (1 - into) * (1 - into), dt)
    // Which way along the beach is the bow already leaning?
    if (at > 0 && boat.speed > 0) boat.heading += (Math.sign(fz * nx - fx * nz) || 1) * into * DEFLECT * dt
  }
}

/* ----------------------------------------------------------------- floating */

export type Float = {
  /** Height of the waterline above SEA_LEVEL. */
  y: number
  /** Radians, bow up. */
  pitch: number
  /** Radians, port side up, which is a lean to starboard. */
  roll: number
}

/** The lean into a full turn at full speed. */
const HEEL = 0.16
/** The bow lifts a little with speed. */
const TRIM = 0.045
/** In flat water the boat still breathes: a slow rise and rock, much smaller than any wave. */
const REST = { rise: 0.035, rock: 0.022 } as const
/** Hull points the water is read at, a little inside the ends. */
const HALF_LENGTH = (BOW - STERN) * 0.42

/**
 * How the boat sits on the water right now. It is worked out from the waves
 * under the hull, with no spring, so it never sinks into a wave or hangs over one.
 */
export function floatOn(boat: Boat, water: Water): Float {
  const [fx, fz] = forward(boat.heading)
  const at = (fore: number, port: number) => waterAt(boat.x + fx * fore + fz * port, boat.z + fz * fore - fx * port, water)
  const bow = at(HALF_LENGTH, 0)
  const stern = at(-HALF_LENGTH, 0)
  const port = at(0, HALF_BEAM)
  const starboard = at(0, -HALF_BEAM)
  const way = boat.speed / TOP_SPEED
  const calm = 1 - exposureAt(boat.x, boat.z, water.coasts) * water.swell
  return {
    y: (bow + stern + port + starboard + 2 * at(0, 0)) / 6 + Math.sin(water.t * 1.3) * REST.rise * calm,
    pitch: Math.atan2(bow - stern, 2 * HALF_LENGTH) + TRIM * way * Math.abs(way),
    roll: Math.atan2(port - starboard, 2 * HALF_BEAM) - HEEL * (boat.turn / TURN_MAX) * Math.abs(way) + Math.sin(water.t * 0.9) * REST.rock * calm,
  }
}

/* ------------------------------------------------------- getting in and out */

/** The boat lying along a beach, out of the surf, at one of the world's angles. */
export function moorAt(coast: Coast, angle: number): Boat {
  const [x, z] = offShore(coast, angle, SHORE_GAP + BUMPERS[1].radius + 0.15)
  // Side on to the beach, so stepping in and out is one step and setting off needs no reversing.
  const [ox, oz] = dirAt(angle)
  return { x, z, heading: Math.atan2(-oz, ox), speed: 0, turn: 0 }
}

/** Slow enough, and close enough to a beach, to step out. */
const LANDING = { speed: 3, reach: 4 } as const
/** How far up the beach the explorer steps out. */
const STEP_ASHORE = 3

/** Where the explorer would step out right now, or null if there is no beach in reach. */
export function landingSpot(boat: Boat, coasts: readonly Coast[]): Vec2 | null {
  if (Math.abs(boat.speed) > LANDING.speed) return null
  for (const c of coasts) {
    const angle = Math.atan2(boat.x - c.x, -(boat.z - c.z))
    if (Math.hypot(boat.x - c.x, boat.z - c.z) - shoreAt(c, angle) <= LANDING.reach) return offShore(c, angle, -STEP_ASHORE)
  }
  return null
}
