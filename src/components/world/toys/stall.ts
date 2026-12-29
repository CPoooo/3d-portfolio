/** The body every stall on the island shares: a counter, two posts and a striped awning. A stall adds its own machine and fuses the lot into one mesh. */
import * as THREE from "three"

import { PALETTE } from "../palette"
import { box, type Piece } from "../parts/toy-kit"

export const AWNINGS = { pink: "#ff9dbd", sea: PALETTE.seaShallow, sun: "#ffd34d", violet: "#a486ea" }
export const COUNTER = { top: 1.02, front: 0.5 }

const WOOD = "#ffdcb4"
const STRIPES = 6
/** It leans to the front, and its scallops hang from the front edge. */
const AWNING = { back: 2.62, drop: 0.34, from: -0.72, to: 0.56 }
/** Deep enough that no gap shows where the ground falls away under a corner. */
const SUNK = 0.4

/** Built facing +z, like a landmark. */
export function stall({ width, awning }: { width: number; awning: keyof typeof AWNINGS }): Piece[] {
  const deep = AWNING.to - AWNING.from
  const slope = Math.atan2(AWNING.drop, deep)
  const stripe = width / STRIPES
  const colour = (i: number) => (i % 2 ? PALETTE.white : AWNINGS[awning])
  const across = (i: number) => (i - (STRIPES - 1) / 2) * stripe
  const front = AWNING.back - AWNING.drop
  return [
    { shape: box(width - 0.14, 0.9 + SUNK, 0.9), color: WOOD, at: [0, (0.92 - SUNK) / 2 + 0.02, 0] },
    { shape: box(width - 0.02, 0.12, 1.02, 0.03), color: PALETTE.bark, at: [0, 0.08, 0] },
    { shape: box(width, 0.12, 1.08, 0.04), color: PALETTE.bark, at: [0, COUNTER.top - 0.06, 0] },
    ...[-1, 1].map((side): Piece => ({ shape: new THREE.CylinderGeometry(0.05, 0.05, 1.5, 10), color: PALETTE.bark, at: [side * (width / 2 - 0.12), 1.72, -0.1] })),
    ...Array.from({ length: STRIPES }, (_, i): Piece[] => [
      { shape: new THREE.BoxGeometry(stripe, 0.07, Math.hypot(deep, AWNING.drop)), color: colour(i), at: [across(i), AWNING.back - AWNING.drop / 2, (AWNING.from + AWNING.to) / 2], turn: [slope, 0, 0] },
      // A half disc, its round side down.
      { shape: new THREE.CylinderGeometry(stripe / 2, stripe / 2, 0.06, 14, 1, false, -Math.PI / 2, Math.PI), color: colour(i), at: [across(i), front, AWNING.to], turn: [Math.PI / 2, 0, 0] },
    ]).flat(),
  ]
}
