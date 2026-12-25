"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { RoundedBox } from "@react-three/drei"
import type * as THREE from "three"

import { rotorSpeed } from "@/lib/beats"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

/** The tower's legs: how far their middles stand from the centre, how high those are, and how far each leans in. */
const LEG = { out: 0.55, middle: 2.6, length: 5.2, lean: 0.17 }
/** How far from the centre the legs are at a height, so a hoop there fits round them. */
const legsAt = (y: number) => LEG.out - (y - LEG.middle) * Math.tan(LEG.lean)

export function Windmill({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "windmill")
  const rotor = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({ frame: plastic("#f4f0e6"), blade: plastic(accent), hub: plastic("#3d4b63"), base: matte("#c9b89c") }),
    accent
  )
  const spin = useRef(1.1)
  useFrame(() => {
    const fx = fxr.current
    // Eased, so the rotor winds up and runs down instead of jumping speeds.
    spin.current += (rotorSpeed(fx.a, fx.t) - spin.current) * Math.min(1, fx.dt * 4)
    if (rotor.current) rotor.current.rotation.z += fx.dt * spin.current
  })
  return (
    <group>
      <mesh position-y={0.1} material={m.base} receiveShadow castShadow>
        <cylinderGeometry args={[1.3, 1.45, 0.2, 24]} />
      </mesh>
      {/* Four legs of a wind pump tower, wide at the foot and leaning in to meet under the hub. */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * LEG.out, LEG.middle, Math.cos(a) * LEG.out]}
            rotation={[-Math.cos(a) * LEG.lean, 0, Math.sin(a) * LEG.lean]}
            material={m.frame}
            castShadow
          >
            <cylinderGeometry args={[0.07, 0.1, LEG.length, 8]} />
          </mesh>
        )
      })}
      {[1.4, 2.8, 4.1].map((y) => (
        <mesh key={y} position-y={y} rotation-x={Math.PI / 2} material={m.frame}>
          <torusGeometry args={[legsAt(y) + 0.06, 0.05, 8, 24]} />
        </mesh>
      ))}
      <group position={[0, 5.3, 0.25]}>
        <RoundedBox args={[0.5, 0.5, 0.9]} radius={0.12} material={m.hub} castShadow />
        <RoundedBox args={[0.08, 0.9, 1.3]} radius={0.04} position={[0, 0.1, -1.05]} material={m.blade} castShadow />
        <group ref={rotor} position-z={0.5}>
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} rotation-z={(i / 8) * Math.PI * 2}>
              <RoundedBox args={[0.34, 1.45, 0.06]} radius={0.03} position-y={0.95} rotation-y={0.35} material={i % 2 ? m.frame : m.blade} castShadow />
            </group>
          ))}
          <mesh material={m.hub}>
            <sphereGeometry args={[0.22, 16, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
