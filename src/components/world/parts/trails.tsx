"use client"

import { PALETTE } from "../palette"
import type { Instance } from "../scatter"
import { Instanced } from "./instanced"

/** Stepping stones from the landing spot to every place, and along the two paths over the big land: a quiet guide for the eye. */
export function Trails({ stones }: { stones: Instance[] }) {
  return (
    <Instanced items={stones}>
      <cylinderGeometry args={[1, 1, 1, 12]} />
      <meshStandardMaterial color={PALETTE.path} roughness={0.85} />
    </Instanced>
  )
}
