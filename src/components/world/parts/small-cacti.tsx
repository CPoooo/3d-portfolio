"use client"

import type { Instance } from "../scatter"
import { Instanced } from "./instanced"

/** Small cacti on the red ground. */
export function SmallCacti({ items }: { items: Instance[] }) {
  return (
    <Instanced items={items} castShadow>
      <capsuleGeometry args={[0.28, 0.6, 6, 12]} />
      <meshStandardMaterial color="#58b05a" roughness={0.55} />
    </Instanced>
  )
}
