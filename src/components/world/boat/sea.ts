/**
 * The water the boat sails on: one swell, written once and used twice. The hull
 * floats on `waterAt`, and the shader draws SWELL_GLSL, built from the same
 * numbers, so the boat can never bob on waves nobody can see.
 *
 * Heights are above SEA_LEVEL and never below 0: the island's own flat sea
 * stays where it is and the swell rises out of it. Nothing here imports three.js.
 */

type Wave = {
  /** Half the height from trough to crest, in world units. */
  size: number
  /** Crest to crest, in world units. */
  length: number
  /** Direction of travel on the ground, in radians from +x toward +z. */
  toward: number
}

/** Three waves that never line up for long. The longest is about five boats, so the hull rides it rather than bridging it. */
export const WAVES: readonly Wave[] = [
  { size: 0.2, length: 26, toward: 0.5 },
  { size: 0.11, length: 15, toward: 1.35 },
  { size: 0.05, length: 9, toward: -0.35 },
]

/** Gravity for the waves only. Real gravity makes a sea this small look nervous. */
const WAVE_GRAVITY = 6

const parts = WAVES.map(({ size, length, toward }) => {
  const k = (2 * Math.PI) / length
  return { size, kx: Math.cos(toward) * k, kz: Math.sin(toward) * k, speed: Math.sqrt(WAVE_GRAVITY * k) }
})

/** The highest the water can stand. */
export const SWELL_MAX = 2 * WAVES.reduce((sum, w) => sum + w.size, 0)

/** The open-sea swell at a point, from 0 to SWELL_MAX. */
function swellAt(x: number, z: number, t: number) {
  let h = SWELL_MAX / 2
  for (const p of parts) h += p.size * Math.sin(p.kx * x + p.kz * z - p.speed * t)
  return h
}

/* ------------------------------------------------------------------ coasts */

/** The ground direction of one of the world's angles: 0 is -z, clockwise seen from above. */
export function dirAt(angle: number): [number, number] {
  return [Math.sin(angle), -Math.cos(angle)]
}

/** An island as the boat sees it: where it is, and how far its waterline is in each direction. */
export type Coast = { x: number; z: number; shore: Float32Array; /** The furthest the shore reaches. */ reach: number }

/** How finely a coast is measured: every 2 degrees, about 0.8 units of beach. */
const COAST_STEPS = 180

/** Measure an island once. `radiusAt` takes the world's own angles (see dirAt). */
export function coastOf(x: number, z: number, radiusAt: (angle: number) => number): Coast {
  const shore = Float32Array.from({ length: COAST_STEPS }, (_, i) => radiusAt((i / COAST_STEPS) * 2 * Math.PI))
  return { x, z, shore, reach: Math.max(...shore) }
}

/** Distance from a coast's centre to its waterline along an angle. */
export function shoreAt(coast: Coast, angle: number) {
  const turn = angle / (2 * Math.PI)
  const at = (turn - Math.floor(turn)) * COAST_STEPS
  const i = Math.floor(at) % COAST_STEPS
  const next = coast.shore[(i + 1) % COAST_STEPS]
  return coast.shore[i] + (next - coast.shore[i]) * (at - Math.floor(at))
}

/** A point on the waterline, moved `out` units off the beach. */
export function offShore(coast: Coast, angle: number, out: number): [number, number] {
  const [dx, dz] = dirAt(angle)
  const r = shoreAt(coast, angle) + out
  return [coast.x + dx * r, coast.z + dz * r]
}

/* ----------------------------------------------------------------- shelter */

/** The water is flat this far past the furthest beach, so the surf and the waterline stay exactly as they are... */
const CALM_WITHIN = 2.6
/** ...and the swell is at full height this far past it. */
const OPEN_BEYOND = 17

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

/** How much of the swell gets here: 0 along a beach, 1 out at sea. */
export function exposureAt(x: number, z: number, coasts: readonly Coast[]) {
  let e = 1
  for (const c of coasts) e *= smooth(c.reach + CALM_WITHIN, c.reach + OPEN_BEYOND, Math.hypot(x - c.x, z - c.z))
  return e
}

/** Everything the boat needs to know about where it is sailing. */
export type Water = {
  coasts: readonly Coast[]
  /** Nobody sails further than this from the main island's centre. */
  edge: number
  /** Seconds. The shader is given the same number. */
  t: number
  /** 0 while the boat is moored and the flat sea is enough, 1 while sailing. */
  swell: number
}

/** Water height above SEA_LEVEL. */
export function waterAt(x: number, z: number, water: Water) {
  if (water.swell === 0) return 0
  return swellAt(x, z, water.t) * exposureAt(x, z, water.coasts) * water.swell
}

/* ------------------------------------------------------------------ shader */

const f = (n: number) => n.toFixed(6)

/**
 * The same water for the graphics card. Needs uTime, uSwell and
 * uCoasts[COASTS] (x, z, reach). `swell.x` is the height and `swell.yz` its slope,
 * both before exposure.
 */
export const SWELL_GLSL = /* glsl */ `
  vec3 swellAt(vec2 p, float t) {
    vec3 s = vec3(${f(SWELL_MAX / 2)}, 0.0, 0.0);
    float a;
${parts
  .map(
    (p) => `    a = ${f(p.kx)} * p.x + ${f(p.kz)} * p.y - ${f(p.speed)} * t;
    s += vec3(${f(p.size)} * sin(a), ${f(p.size * p.kx)} * cos(a), ${f(p.size * p.kz)} * cos(a));`
  )
  .join("\n")}
    return s;
  }
  float exposureAt(vec2 p) {
    float e = 1.0;
    for (int i = 0; i < COASTS; i++)
      e *= smoothstep(uCoasts[i].z + ${f(CALM_WITHIN)}, uCoasts[i].z + ${f(OPEN_BEYOND)}, distance(p, uCoasts[i].xy));
    return e;
  }
`
