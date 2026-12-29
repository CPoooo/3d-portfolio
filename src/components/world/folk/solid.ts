import { FOLK_IDS } from "@/content/folk"
import { FOLK_RADIUS } from "@/lib/folk"
import type { Obstacle } from "@/lib/walk"

/**
 * Everyone's footprint, in the order of FOLK_IDS and moved with them each frame, so the explorer and the
 * ball can bump into them. A little small: brushing past somebody shouldn't feel like a wall. No three.js imports.
 */
export const folkSolid: Obstacle[] = FOLK_IDS.map((id) => ({ position: [0, 0], radius: FOLK_RADIUS[id] * 0.8 }))
