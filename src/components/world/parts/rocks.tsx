"use client"

import type { Instance } from "../scatter"
import { Instanced } from "./instanced"

export function Rocks({ items }: { items: Instance[] }) {
  return (
    <Instanced items={items} castShadow color>
      <dodecahedronGeometry args={[1, 1]} />
      <meshStandardMaterial roughness={0.7} flatShading />
    </Instanced>
  )
}
