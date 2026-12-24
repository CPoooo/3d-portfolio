"use client"

import { useMemo } from "react"
import * as THREE from "three"

import type { Instance } from "../scatter"
import { sway } from "../wind"
import { Instanced } from "./instanced"

export function GrassTufts({ items }: { items: Instance[] }) {
  const blades = useMemo(() => sway(new THREE.MeshStandardMaterial({ roughness: 0.8 }), 0.3, 2.1), [])
  return (
    <Instanced items={items} color material={blades}>
      <coneGeometry args={[1, 1, 5]} />
    </Instanced>
  )
}
