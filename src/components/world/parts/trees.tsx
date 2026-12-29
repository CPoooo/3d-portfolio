"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { FINISH, PALETTE } from "../palette"
import type { Instance } from "../scatter"
import { seeThrough } from "../see-through"
import { breathe } from "../wind"
import { Instanced } from "./instanced"

/** The meadow's round trees: trunks, and two puffs of leaves each. */
export function Trees({ trunks, canopies }: { trunks: Instance[]; canopies: Instance[] }) {
  const leaves = useMemo(() => seeThrough(breathe(new THREE.MeshStandardMaterial({ roughness: FINISH.foliage.roughness }), 0.025)), [])
  return (
    <>
      <Instanced items={trunks} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 1.4, 10]} />
        <meshStandardMaterial color={PALETTE.bark} roughness={0.8} />
      </Instanced>
      <Instanced items={canopies} castShadow color material={leaves}>
        <sphereGeometry args={[1, 16, 12]} />
      </Instanced>
    </>
  )
}
