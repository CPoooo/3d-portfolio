"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { LAND_MIDDLE } from "@/lib/coast"
import { PALETTE } from "../palette"
import type { Instance } from "../scatter"
import { rng, SEA_LEVEL } from "../terrain"
import { Instanced } from "./instanced"

/** Far islands so the horizon is never empty. */
export function FarIslands() {
  const items = useMemo(() => {
    const r = rng(11)
    return Array.from({ length: 9 }, (_, i): Instance => {
      const a = (i / 9) * Math.PI * 2 + 0.5 + r() * 0.3
      const d = 185 + r() * 55
      return {
        p: [LAND_MIDDLE[0] + Math.sin(a) * d, SEA_LEVEL - 1, LAND_MIDDLE[1] - Math.cos(a) * d],
        s: [15 + r() * 18, 4 + r() * 7, 15 + r() * 18],
        // Aerial perspective: far land takes on the haze of the horizon.
        color: "#" + new THREE.Color(i % 3 === 1 ? PALETTE.mesa : PALETTE.leaf).lerp(new THREE.Color(PALETTE.skyHorizon), 0.4).getHexString(),
      }
    })
  }, [])
  return (
    <Instanced items={items} color receiveShadow={false}>
      <sphereGeometry args={[1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial roughness={1} />
    </Instanced>
  )
}
