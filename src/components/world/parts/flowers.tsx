"use client"

import { useMemo } from "react"
import * as THREE from "three"

import type { Instance } from "../scatter"
import { sway } from "../wind"
import { Instanced } from "./instanced"

export function Flowers({ items }: { items: Instance[] }) {
  const petals = useMemo(() => sway(new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: "#ffffff", emissiveIntensity: 0.08 }), 0.6, 2.1), [])
  return (
    <Instanced items={items} color material={petals}>
      <sphereGeometry args={[1, 8, 6]} />
    </Instanced>
  )
}
