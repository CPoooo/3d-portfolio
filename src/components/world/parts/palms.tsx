"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { FINISH } from "../palette"
import type { Instance } from "../scatter"
import { sway } from "../wind"
import { Instanced } from "./instanced"

/** Leaning palms on the coast. */
export function Palms({ trunks, fronds }: { trunks: Instance[]; fronds: Instance[] }) {
  const leaves = useMemo(() => sway(new THREE.MeshStandardMaterial({ color: "#3fae49", roughness: FINISH.foliage.roughness }), 0.12, 1.3), [])
  return (
    <>
      <Instanced items={trunks} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 2.6, 10]} />
        <meshStandardMaterial color="#b98a5c" roughness={0.8} />
      </Instanced>
      <Instanced items={fronds} castShadow material={leaves}>
        <sphereGeometry args={[1, 14, 8]} />
      </Instanced>
    </>
  )
}
