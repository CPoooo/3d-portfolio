/**
 * The ants (spec 03): a line of them between an anthill and the soft-serve cart's crumbs, that parts round the
 * explorer's feet and closes up again behind. Pure, and three.js-free. One loop moves every ant; nothing is
 * simulated but where each one walks.
 */
import { damp, type Vec2 } from "./walk"

/** How many ants live in the hill. */
export const ANTS = 60
/** How many still come out with nothing to fetch. */
export const SCOUTS = 5
/** Walking speed in units a second. Carrying a crumb slows them a little. */
export const SPEED = 0.35
const CARRYING = 0.82
/** The circle round the explorer's feet that no ant walks into. */
export const AROUND = 0.6
/** They start to step aside this far ahead of the feet, so the line bends instead of bumping. */
const AHEAD = 1.05
/** Faster than this and the explorer is walking through, not standing: the ones in the way scatter. */
export const HURRY = 1.6
const SCATTER_REACH = 0.95
/** A scattered ant runs off for this long, then finds its line again. */
export const SCARED = 1
/** No new crumb for this long and the crumbs are eaten: only the scouts keep coming. */
export const STALE = 40
/** One ant leaves the hill this often while more are wanted outside. */
const RELEASE = 0.3
/** Seconds an ant spends picking up a crumb, or sniffing round the cart's foot. */
const PICK_UP = 0.6
/** The two lanes, out and back, either side of the trail. */
const LANE = 0.045
const WOBBLE = 0.016
/** How quickly an ant steps aside and back. */
const STEER = 9
/** How quickly an ant's end of the trail follows a crumb that has moved. */
const FOLLOW = 1.5

export type Ant = {
  /** Inside the hill, waiting. */
  home: boolean
  /** How far along the trail: 0 at the hill's door, 1 at its crumb. */
  t: number
  /** 1 going out to the crumbs, -1 coming home. */
  dir: 1 | -1
  carrying: boolean
  /** Seconds still to stand at the crumb. */
  wait: number
  /** Where its own part of the trail ends, following its crumb. */
  end: Vec2
  /** How far it has stepped aside, across its lane, and on which side of the feet. */
  aside: number
  side: number
  /** Where a fright sends it, how far it has got, and for how much longer it runs. */
  flee: Vec2
  thrown: Vec2
  scared: number
  /** Its own pace and wobble, so the line isn't a conveyor belt. */
  pace: number
  phase: number
  /** Where it is, where its lane is under it, and which way it faces. */
  pos: Vec2
  lane: Vec2
  heading: number
}

export type Colony = {
  ants: Ant[]
  time: number
  /** Seconds until the next ant may come out. */
  release: number
  /** Seconds since a new crumb fell, and the crumb last seen falling. */
  fed: number
  last: { count: number; x: number; z: number }
  started: boolean
}

/** Where the trail runs: from the hill's door to the crumbs, or, with none, to where the scouts look. */
export type Trail = { door: Vec2; crumbs: readonly (readonly [number, number, number])[]; sniff: Vec2 }

/** The explorer's feet on the ground and how fast they are going, or null when there is nobody. */
export type Feet = { pos: Vec2; speed: number } | null

/** A small fixed jumble, so every ant is a little different and every run the same. */
const jumble = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return s - Math.floor(s)
}

export function newColony(n = ANTS): Colony {
  const ants = Array.from(
    { length: n },
    (_, i): Ant => ({
      home: true,
      t: 0,
      dir: 1,
      carrying: false,
      wait: 0,
      end: [0, 0],
      aside: 0,
      side: 1,
      flee: [0, 0],
      thrown: [0, 0],
      scared: 0,
      pace: 0.9 + jumble(i, 1) * 0.2,
      phase: jumble(i, 2) * Math.PI * 2,
      pos: [0, 0],
      lane: [0, 0],
      heading: 0,
    })
  )
  return { ants, time: 0, release: 0, fed: Infinity, last: { count: 0, x: 0, z: 0 }, started: false }
}

/** Are there crumbs worth the walk: some on the ground, and one fell not long ago. */
export const hasFood = (c: Colony, trail: Trail) => trail.crumbs.length > 0 && c.fed < STALE

/** The ants out of the hill. */
export const outside = (c: Colony) => c.ants.filter((a) => !a.home)

/** Where ant `i` is headed at the far end: its own crumb, or a spot round the cart's foot to sniff. */
function endFor(i: number, trail: Trail, food: boolean): Vec2 {
  if (food) {
    const [x, , z] = trail.crumbs[i % trail.crumbs.length]
    return [x, z]
  }
  const a = jumble(i, 3) * Math.PI * 2
  const r = 0.15 + jumble(i, 4) * 0.35
  return [trail.sniff[0] + Math.cos(a) * r, trail.sniff[1] + Math.sin(a) * r]
}

/**
 * A point on an ant's trail, and the way along it: a gentle curve from the door to its end, bowed to one side
 * the way a real trail never runs straight.
 */
export function trailAt(door: Vec2, end: Vec2, t: number): { at: Vec2; along: Vec2 } {
  const [dx, dz] = [end[0] - door[0], end[1] - door[1]]
  const length = Math.hypot(dx, dz) || 1
  const bow = 0.18 * length
  const bend: Vec2 = [door[0] + dx / 2 - (dz / length) * bow, door[1] + dz / 2 + (dx / length) * bow]
  const u = 1 - t
  const at: Vec2 = [u * u * door[0] + 2 * u * t * bend[0] + t * t * end[0], u * u * door[1] + 2 * u * t * bend[1] + t * t * end[1]]
  const ax = 2 * u * (bend[0] - door[0]) + 2 * t * (end[0] - bend[0])
  const az = 2 * u * (bend[1] - door[1]) + 2 * t * (end[1] - bend[1])
  const n = Math.hypot(ax, az) || 1
  return { at, along: [ax / n, az / n] }
}

/** About how long one ant's trail is, for turning its speed into steps along it. */
const trailLength = (door: Vec2, end: Vec2) => Math.hypot(end[0] - door[0], end[1] - door[1]) * 1.06 || 1

/** Lays the line out at once, as if it had been walking all along, so it isn't empty when it first appears. */
function start(c: Colony, trail: Trail) {
  const food = trail.crumbs.length > 0
  if (food) c.fed = 0
  const out = food ? c.ants.length : Math.min(SCOUTS, c.ants.length)
  c.ants.forEach((a, i) => {
    a.end = endFor(i, trail, food)
    if (i >= out) return
    a.home = false
    a.t = (i + 0.5) / out
    a.dir = i % 2 ? -1 : 1
    a.carrying = a.dir < 0 && food && i % 3 !== 0
  })
  c.started = true
}

/**
 * One frame of the whole colony. Changes `c` in place: sixty ants a frame are cheaper moved than copied.
 * Every ant out of the hill ends the frame outside the circle round the explorer's feet.
 */
export function colonyFrame(c: Colony, trail: Trail, feet: Feet, dt: number) {
  if (!c.started) start(c, trail)
  c.time += dt
  const newest = trail.crumbs[trail.crumbs.length - 1]
  if (newest && (trail.crumbs.length !== c.last.count || newest[0] !== c.last.x || newest[2] !== c.last.z)) {
    c.fed = 0
    c.last = { count: trail.crumbs.length, x: newest[0], z: newest[2] }
  } else c.fed += dt
  const food = hasFood(c, trail)
  const wanted = food ? c.ants.length : Math.min(SCOUTS, c.ants.length)

  // One out of the door at a time, while more are wanted.
  let out = 0
  for (const a of c.ants) if (!a.home) out++
  c.release -= dt
  if (out < wanted && c.release <= 0) {
    const a = c.ants.find((a) => a.home)
    if (a) {
      Object.assign(a, { home: false, t: 0, dir: 1, carrying: false, wait: 0, aside: 0, scared: 0 })
      a.thrown = [0, 0]
      a.flee = [0, 0]
      a.end = endFor(c.ants.indexOf(a), trail, food)
      out++
    }
    c.release = RELEASE
  }

  const hurrying = !!feet && feet.speed > HURRY
  c.ants.forEach((a, i) => {
    if (a.home) return
    const target = endFor(i, trail, food)
    const follow = damp(FOLLOW, dt)
    a.end = [a.end[0] + (target[0] - a.end[0]) * follow, a.end[1] + (target[1] - a.end[1]) * follow]

    // Along the trail, unless it is picking something up or still running from a fright.
    a.scared = Math.max(0, a.scared - dt)
    if (a.wait > 0) a.wait = Math.max(0, a.wait - dt)
    else if (a.scared === 0) {
      a.t += (a.dir * SPEED * a.pace * (a.carrying ? CARRYING : 1) * dt) / trailLength(trail.door, a.end)
      if (a.t >= 1) {
        // At its crumb: a bite to carry home, if there is one to be had. Two in three of the homeward ones carry.
        a.t = 1
        a.dir = -1
        a.carrying = food && i % 3 !== 0
        a.wait = PICK_UP * (0.6 + jumble(i, 5) * 0.8)
      } else if (a.t <= 0) {
        // Home. It goes in, and comes out again only if it is wanted.
        a.t = 0
        a.home = true
        a.carrying = false
        return
      }
    }

    // Its lane: out on one side of the trail, home on the other, wobbling a little. The two meet at the door and at the crumb.
    const { at, along } = trailAt(trail.door, a.end, a.t)
    const across: Vec2 = [-along[1], along[0]]
    const lane = (a.dir * LANE + Math.sin(c.time * 9 * a.pace + a.phase) * WOBBLE) * Math.min(1, a.t * 8, (1 - a.t) * 8)
    a.lane = [at[0] + across[0] * lane, at[1] + across[1] * lane]

    // Feet on the trail: step aside round them, on the nearer side, and back into the lane behind.
    let aside = 0
    if (feet) {
      const [vx, vz] = [a.lane[0] - feet.pos[0], a.lane[1] - feet.pos[1]]
      const ahead = vx * along[0] + vz * along[1]
      const off = vx * across[0] + vz * across[1]
      const reach = 1 - (ahead / AHEAD) ** 2
      if (reach > 0) {
        const wide = AROUND * 1.12 * Math.sqrt(reach)
        if (Math.abs(off) >= wide) a.side = Math.sign(off) || 1
        else {
          if (a.aside === 0) a.side = Math.sign(off) || Math.sign(lane) || 1
          aside = a.side * wide - off
        }
      }
    }
    a.aside += (aside - a.aside) * damp(STEER, dt)
    if (Math.abs(a.aside) < 1e-4 && aside === 0) a.aside = 0

    // Someone running through: the ones in the way are thrown clear, and run off for a second.
    if (hurrying && feet && a.scared === 0 && Math.hypot(a.pos[0] - feet.pos[0], a.pos[1] - feet.pos[1]) < SCATTER_REACH) {
      const [ax, az] = [a.pos[0] - feet.pos[0], a.pos[1] - feet.pos[1]]
      const n = Math.hypot(ax, az) || 1
      const turn = (jumble(i, Math.floor(c.time)) - 0.5) * 1.2
      const [cs, sn] = [Math.cos(turn), Math.sin(turn)]
      const run = 0.35 + jumble(i, 6) * 0.25
      a.flee = [a.thrown[0] + ((ax * cs - az * sn) / n) * run, a.thrown[1] + ((ax * sn + az * cs) / n) * run]
      a.scared = SCARED
    }
    // A dash away while it is frightened, then a calmer walk back to its lane.
    if (a.scared === 0) a.flee = [0, 0]
    const rush = damp(a.scared > 0 ? 11 : 6, dt)
    a.thrown = [a.thrown[0] + (a.flee[0] - a.thrown[0]) * rush, a.thrown[1] + (a.flee[1] - a.thrown[1]) * rush]
    if (a.scared === 0 && Math.hypot(...a.thrown) < 1e-4) a.thrown = [0, 0]

    let pos: Vec2 = [a.lane[0] + across[0] * a.aside + a.thrown[0], a.lane[1] + across[1] * a.aside + a.thrown[1]]
    // Whatever the steering made of it, never under a foot.
    if (feet) {
      const [fx, fz] = [pos[0] - feet.pos[0], pos[1] - feet.pos[1]]
      const d = Math.hypot(fx, fz)
      if (d < AROUND) {
        const [ux, uz] = d > 1e-6 ? [fx / d, fz / d] : [across[0] * a.side, across[1] * a.side]
        pos = [feet.pos[0] + ux * AROUND, feet.pos[1] + uz * AROUND]
      }
    }
    const [mx, mz] = [pos[0] - a.pos[0], pos[1] - a.pos[1]]
    const moved = Math.hypot(mx, mz)
    if (moved > 1e-4 && moved < 0.5) {
      const want = Math.atan2(mx, mz)
      const turn = Math.atan2(Math.sin(want - a.heading), Math.cos(want - a.heading))
      a.heading += turn * damp(14, dt)
    } else if (moved >= 0.5) a.heading = Math.atan2(along[0] * a.dir, along[1] * a.dir)
    a.pos = pos
  })
}

/** How far the farthest ant outside is from its own lane: 0 once the line has closed up again. */
export function offLane(c: Colony) {
  let worst = 0
  for (const a of c.ants) if (!a.home) worst = Math.max(worst, Math.hypot(a.pos[0] - a.lane[0], a.pos[1] - a.lane[1]))
  return worst
}
