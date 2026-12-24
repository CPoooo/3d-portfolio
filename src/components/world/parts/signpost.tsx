"use client"

import { useMemo } from "react"
import { RoundedBox } from "@react-three/drei"

import { matte, plastic, useMats } from "./materials"

/** A post with one arm per biome, painted in that biome's colour and pointing at it. */
export function Signpost({ arms }: { arms: { color: string; angle: number }[] }) {
  const m = useMats(() => ({ wood: matte("#a8774f", 0.85), tip: plastic("#fff3df", { clearcoat: 0.3 }) }))
  const paint = useMemo(() => arms.map((a) => plastic(a.color, { clearcoat: 0.5 })), [arms])
  return (
    <group position={[0, 0, -1.9]}>
      <mesh position-y={1.1} material={m.wood} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 2.2, 10]} />
      </mesh>
      <mesh position-y={2.25} material={m.tip}>
        <sphereGeometry args={[0.13, 14, 10]} />
      </mesh>
      {arms.map((a, i) => (
        // Arm points along +x before the turn, so rotate it onto the biome's direction.
        <group key={i} position-y={1.85 - i * 0.32} rotation-y={Math.PI / 2 - a.angle}>
          <RoundedBox args={[1.05, 0.24, 0.07]} radius={0.05} position-x={0.55} material={paint[i]} castShadow />
          <mesh position-x={1.12} rotation-z={-Math.PI / 2} material={paint[i]}>
            <coneGeometry args={[0.15, 0.2, 3]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
