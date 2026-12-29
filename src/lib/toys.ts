/** Where things are around a toy. Pure, and three.js-free. */
import type { ToySpot } from "@/content/toys"
import type { Vec2 } from "./walk"

/** How far from a toy's edge it can be used, the same as a place. */
const REACH = 1.85
export const toyReach = (toy: Pick<ToySpot, "footprint">) => toy.footprint + REACH

/** A point given from a toy's middle (to its right, out from its front), on the island. */
export function besideToy({ position, facing }: Pick<ToySpot, "position" | "facing">, [right, out]: Vec2): Vec2 {
  const [s, c] = [Math.sin(facing), Math.cos(facing)]
  return [position[0] + right * c + out * s, position[1] - right * s + out * c]
}
