/**
 * The outline of the big island (spec 42), as pure functions on the ground plane. The places stand at its
 * south end, where the island once ended all round. Nothing here imports three.js.
 */
import type { Vec2 } from "./walk"

/** The middle of the land. Its shore is measured from here, not from the plaza at [0, 0]. */
export const LAND_MIDDLE: Vec2 = [0, -58]
/** Far enough from LAND_MIDDLE to be out at sea in every direction. */
export const LAND_EXTENT = 100

const turn = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const bump = (a: number, at: number, width: number) => Math.exp(-((turn(a, at) / width) ** 2))

/** Distance from LAND_MIDDLE to the shore. Angle 0 is -z, clockwise seen from above. */
export function coastRadius(a: number) {
  let r = 78 + 3.5 * Math.sin(3 * a + 0.6) + 2.2 * Math.sin(5 * a + 2) + 1.2 * Math.sin(9 * a)
  // Two headlands, two arms round the cove, and the bay the stream runs into.
  r += 6 * bump(a, 1.35, 0.35) + 5 * bump(a, -1.7, 0.3)
  r += 8 * bump(a, 0.24, 0.16) + 6 * bump(a, -0.26, 0.16)
  r -= 9 * bump(a, -1.32, 0.12)
  // The beach below the plaza stays exactly where it always was.
  const beach = bump(a, Math.PI, 0.3)
  return r * (1 - beach) + 81 * beach
}

/** How far inside the shore a point is. Below 0 it is at sea. */
export function inland([x, z]: Vec2) {
  const [dx, dz] = [x - LAND_MIDDLE[0], z - LAND_MIDDLE[1]]
  return coastRadius(Math.atan2(dx, -dz)) - Math.hypot(dx, dz)
}

/** Bring a point that is further out than `out` from the shore back to there, along its line to the middle. */
export function keepNear(p: Vec2, out: number): Vec2 {
  const past = -inland(p) - out
  if (past <= 0) return p
  const [dx, dz] = [p[0] - LAND_MIDDLE[0], p[1] - LAND_MIDDLE[1]]
  const k = 1 - past / Math.hypot(dx, dz)
  return [LAND_MIDDLE[0] + dx * k, LAND_MIDDLE[1] + dz * k]
}
