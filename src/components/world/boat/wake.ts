/**
 * The wake: small rounds of white card dropped from the stern, left and right
 * in turn. They drift apart, spread and shrink away. Pure numbers in fixed
 * arrays, so a frame makes no garbage. No three.js.
 */
import { forward, TOP_SPEED, type Boat } from "./boat"
import { HALF_BEAM, STERN } from "./hull"

export const FOAM_COUNT = 104
/** Distance sailed between two rounds. */
const SPACING = 0.32
/** Seconds a round lasts, dropped at full speed. */
const LIFE = 3
/** Below this speed the water closes without a mark. */
const MIN_SPEED = 1.6

export type Foam = { x: number; z: number; vx: number; vz: number; size: number; age: number }
export type Wake = { foam: Foam[]; next: number; side: 1 | -1; sailed: number }

export function newWake(): Wake {
  return { foam: Array.from({ length: FOAM_COUNT }, () => ({ x: 0, z: 0, vx: 0, vz: 0, size: 0, age: LIFE })), next: 0, side: 1, sailed: 0 }
}

export function stepWake(wake: Wake, boat: Boat, dt: number) {
  for (const f of wake.foam) {
    if (f.age >= LIFE) continue
    f.age += dt
    f.x += f.vx * dt
    f.z += f.vz * dt
  }
  if (boat.speed < MIN_SPEED) return
  wake.sailed += boat.speed * dt
  const [fx, fz] = forward(boat.heading)
  while (wake.sailed >= SPACING) {
    wake.sailed -= SPACING
    const { side } = wake
    const f = wake.foam[wake.next]
    wake.next = (wake.next + 1) % FOAM_COUNT
    wake.side = side === 1 ? -1 : 1
    // Placed back along the path by what was sailed since, so a slow frame leaves no gap.
    const back = STERN + 0.3 - wake.sailed
    const out = HALF_BEAM * 0.55 * side
    f.x = boat.x + fx * back + fz * out
    f.z = boat.z + fz * back - fx * out
    f.vx = fz * side * SPREAD
    f.vz = -fx * side * SPREAD
    f.size = 0.2 + 0.24 * Math.min(1, boat.speed / TOP_SPEED)
    f.age = 0
  }
}

/** How fast the two sides of the wake part. */
const SPREAD = 0.55

/** Radius of a round now: it opens fast, then shrinks to nothing. */
export function foamRadius({ size, age }: Foam) {
  if (age >= LIFE) return 0
  const t = age / LIFE
  return size * Math.min(1, 0.55 + t * 5) * (1 - t * t)
}
