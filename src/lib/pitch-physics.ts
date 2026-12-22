import type { PitchType } from "./lineup"

/**
 * Baseball flight: gravity + quadratic drag + Magnus lift.
 * Pure and dependency-free so it can be unit tested and run in a worker.
 *
 * Frame (metres, seconds): y up, z from the release point toward home plate,
 * x to the catcher's right. A ball with backspin spins about -x.
 *
 * Lift coefficient from spin factor S = rω/v uses Alan Nathan's fit
 * C_L = S / (0.4 + 2.32 S). Drag coefficient is a constant 0.35.
 */

export type Vec3 = [number, number, number]

export type PitchSpec = {
  /** Release speed, m/s. */
  speed: number
  /** Spin rate, revolutions per minute. */
  rpm: number
  /** Unit spin axis in the frame above. */
  axis: Vec3
  /** Release point. */
  release?: Vec3
  /** Initial direction tweak: degrees below horizontal. */
  downAngle?: number
}

export type Sample = { t: number; pos: Vec3; vel: Vec3 }
export type Flight = { samples: Sample[]; plateZ: number; duration: number }

const G = 9.81
const RHO = 1.2 // air density, kg/m³
const MASS = 0.145 // kg
const RADIUS = 0.0366 // m
const AREA = Math.PI * RADIUS * RADIUS
const CD = 0.35
/** Distance from a typical release (about 1.8 m in front of the rubber) to the front of the plate. */
export const PLATE_Z = 16.7

const MPH = 0.44704

/** Simulated presets. Plausible numbers for illustration, not anyone's real pitches. */
export const PITCHES: Record<PitchType, PitchSpec> = {
  "four-seam": { speed: 92 * MPH, rpm: 2300, axis: [-1, 0, 0], downAngle: 1.2 },
  slider: { speed: 84 * MPH, rpm: 2400, axis: norm([-0.15, 0.7, -0.7]), downAngle: 0.9 },
  curveball: { speed: 77 * MPH, rpm: 2600, axis: norm([0.95, 0.3, 0]), downAngle: -0.8 },
  changeup: { speed: 84 * MPH, rpm: 1700, axis: norm([-0.8, -0.6, 0]), downAngle: 0.9 },
  sinker: { speed: 91 * MPH, rpm: 2100, axis: norm([-0.55, -0.83, 0]), downAngle: 1.2 },
  cutter: { speed: 88 * MPH, rpm: 2350, axis: norm([-0.75, 0.66, 0]), downAngle: 1.1 },
  knuckleball: { speed: 70 * MPH, rpm: 0, axis: [0, 0, 1], downAngle: -1.2 },
  splitter: { speed: 85 * MPH, rpm: 1200, axis: norm([-1, 0, 0]), downAngle: 0.4 },
}

export function simulatePitch(spec: PitchSpec, dt = 1 / 600): Flight {
  const release: Vec3 = spec.release ?? [0, 1.8, 0]
  const down = ((spec.downAngle ?? 1) * Math.PI) / 180
  const pos: Vec3 = [...release]
  const vel: Vec3 = [0, -Math.sin(down) * spec.speed, Math.cos(down) * spec.speed]
  const omega = (spec.rpm * 2 * Math.PI) / 60
  const axis = norm(spec.axis)
  const samples: Sample[] = [{ t: 0, pos: [...pos], vel: [...vel] }]
  let t = 0

  while (pos[2] < PLATE_Z && t < 2) {
    // Semi-implicit Euler at 600 Hz: error is far below what a screen can show.
    const a = accel(vel, axis, omega)
    vel[0] += a[0] * dt
    vel[1] += a[1] * dt
    vel[2] += a[2] * dt
    pos[0] += vel[0] * dt
    pos[1] += vel[1] * dt
    pos[2] += vel[2] * dt
    t += dt
    samples.push({ t, pos: [...pos], vel: [...vel] })
  }
  return { samples, plateZ: PLATE_Z, duration: t }
}

function accel(v: Vec3, axis: Vec3, omega: number): Vec3 {
  const speed = Math.hypot(v[0], v[1], v[2])
  const k = (0.5 * RHO * AREA) / MASS
  const drag = -k * CD * speed
  const a: Vec3 = [drag * v[0], drag * v[1] - G, drag * v[2]]
  if (omega > 0 && speed > 0) {
    const S = (RADIUS * omega) / speed
    const cl = S / (0.4 + 2.32 * S)
    // Magnus acts along ω̂ × v̂ with magnitude ½ρA·C_L·v².
    const c = cross(axis, v)
    const cn = Math.hypot(c[0], c[1], c[2])
    if (cn > 0) {
      const m = (k * cl * speed * speed) / cn
      a[0] += m * c[0]
      a[1] += m * c[1]
      a[2] += m * c[2]
    }
  }
  return a
}

/** Position at time t, linearly interpolated between samples. Clamps to the flight. */
export function positionAt(flight: Flight, t: number): Vec3 {
  const s = flight.samples
  if (t <= 0) return [...s[0].pos]
  const last = s[s.length - 1]
  if (t >= last.t) return [...last.pos]
  const dt = s[1].t - s[0].t
  const i = Math.min(Math.floor(t / dt), s.length - 2)
  const a = s[i]
  const b = s[i + 1]
  const f = (t - a.t) / (b.t - a.t)
  return [a.pos[0] + (b.pos[0] - a.pos[0]) * f, a.pos[1] + (b.pos[1] - a.pos[1]) * f, a.pos[2] + (b.pos[2] - a.pos[2]) * f]
}

/** Where the ball crosses the plate. */
export function plateCrossing(flight: Flight): Vec3 {
  return [...flight.samples[flight.samples.length - 1].pos]
}

export function toMph(ms: number) {
  return ms / MPH
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
