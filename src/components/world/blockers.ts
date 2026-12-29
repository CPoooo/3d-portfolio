/** How big things are: what gets in the way of the explorer's feet and of the lens, as plain cylinders, and where names float. No three.js imports. */
import { TOYS } from "@/content/toys"
import type { Blocker } from "@/lib/camera"
import { FOOTPRINT, type Obstacle, type Vec2 } from "@/lib/walk"
import type { Landmark, Place } from "@/lib/world"

/** How high above the ground each landmark's name floats. */
export const LABEL_HEIGHT: Record<Landmark, number> = {
  pole: 3.1,
  printer: 2.3,
  mailbox: 2.2,
  house: 5.4,
  tree: 5.6,
  cactus: 3.9,
  windmill: 7,
  lighthouse: 8.6,
  arcade: 6.4,
  piano: 6.5,
}

/** Each landmark's real size, from its model in parts/: widest radius and highest point. */
const LANDMARK_SIZE: Record<Landmark, { radius: number; height: number }> = {
  pole: { radius: 0.5, height: 2.6 },
  printer: { radius: 1, height: 1.8 },
  mailbox: { radius: 0.6, height: 1.7 },
  house: { radius: 2.4, height: 4.2 },
  tree: { radius: 2.2, height: 5.3 },
  cactus: { radius: 1.7, height: 3.3 },
  windmill: { radius: 1.9, height: 7.2 },
  lighthouse: { radius: 1.9, height: 7.8 },
  arcade: { radius: 2.4, height: 5.8 },
  piano: { radius: 2.3, height: 5.4 },
}

/** The post in the middle of the landing plaza. */
const SIGNPOST: Obstacle = { position: [0, -1.9], radius: 0.2 }

/**
 * The clock in the square, on the left edge of the plaza, where a phone's first view
 * has it whole. `stand` is where the explorer stops to turn it: beside it, not in the way.
 */
export const CLOCK = { position: [-2.2, 3], radius: 0.55, stand: [-0.75, 3.3] } satisfies Obstacle & { stand: Vec2 }

/** What the explorer can't walk through, scattered scenery (world.props) aside. */
export function footprints(places: Pick<Place, "position" | "landmark">[]): Obstacle[] {
  return [...places.map((p) => ({ position: p.position, radius: FOOTPRINT[p.landmark] })), SIGNPOST, CLOCK, ...TOYS.map((t) => ({ position: t.position, radius: t.footprint }))]
}

/** The tall things the camera has to rise over (spec 07 lift). */
export function landmarkBlockers(places: Pick<Place, "position" | "landmark">[]): Blocker[] {
  return [...places.map((p) => ({ position: p.position, ...LANDMARK_SIZE[p.landmark] })), ...TOYS.map((t) => ({ position: t.position, radius: t.footprint, height: t.height }))]
}
