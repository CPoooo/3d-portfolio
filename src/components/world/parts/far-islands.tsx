"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { PALETTE } from "../palette"
import { rng, SEA_LEVEL } from "../terrain"

/** Far islands so the horizon is never empty. */
export function FarIslands() {
  const items = useMemo(() => {
    const r = rng(11)
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.5 + r() * 0.3
      const d = 135 + r() * 45
      return {
        p: [Math.sin(a) * d, SEA_LEVEL - 1, -Math.cos(a) * d] as [number, number, number],
        s: [12 + r() * 14, 3 + r() * 5, 12 + r() * 14] as [number, number, number],
        // Aerial perspective: far land takes on the haze of the horizon.
        color: "#" + new THREE.Color(i % 3 === 1 ? PALETTE.mesa : PALETTE.leaf).lerp(new THREE.Color(PALETTE.skyHorizon), 0.45).getHexString(),
      }
    })
  }, [])
  return (
    <>
      {items.map((it, i) => (
        <mesh key={i} position={it.p} scale={it.s}>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={it.color} roughness={1} />
        </mesh>
      ))}
    </>
  )
}
