"use client"

import { PALETTE } from "../palette"
import type { Instance } from "../scatter"
import { Instanced } from "./instanced"

/** Stepping stones from the landing spot to every place: a quiet guide for the eye. */
export function Trails({ stones }: { stones: Instance[] }) {
  return (
    <Instanced items={stones}>
      <cylinderGeometry args={[1, 1, 1, 14]} />
      <meshStandardMaterial color={PALETTE.path} roughness={0.85} />
    </Instanced>
  )
}
