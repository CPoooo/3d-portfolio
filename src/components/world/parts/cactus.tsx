"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import type * as THREE from "three"

import { bloomScale, hump } from "@/lib/beats"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

export function Cactus({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "cactus")
  const flower = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({ body: plastic("#4fae55", { clearcoat: 0.35, roughness: 0.5 }), sand: matte("#f2b47c", 0.95), bloom: plastic(accent, { clearcoat: 1 }), core: plastic("#ffe27a") }),
    accent
  )
  useFrame(() => {
    const fx = fxr.current
    if (flower.current) {
      // Opens when you come near, pops and twirls in the beat.
      flower.current.rotation.y += fx.dt * (0.6 + hump(fx.t) * 9)
      flower.current.scale.setScalar(bloomScale(fx.a, fx.t))
    }
  })
  return (
    <group>
      <mesh position-y={0.04} receiveShadow material={m.sand}>
        <cylinderGeometry args={[1.5, 1.7, 0.1, 32]} />
      </mesh>
      <mesh position-y={1.45} material={m.body} castShadow>
        <capsuleGeometry args={[0.46, 2.0, 8, 20]} />
      </mesh>
      {/* Arms: elbow out, then up. */}
      <group position={[0.42, 1.25, 0]}>
        <mesh rotation-z={-Math.PI / 2} position-x={0.3} material={m.body} castShadow>
          <capsuleGeometry args={[0.24, 0.45, 6, 14]} />
        </mesh>
        <mesh position={[0.62, 0.42, 0]} material={m.body} castShadow>
          <capsuleGeometry args={[0.24, 0.7, 6, 14]} />
        </mesh>
      </group>
      <group position={[-0.42, 1.7, 0]}>
        <mesh rotation-z={Math.PI / 2} position-x={-0.25} material={m.body} castShadow>
          <capsuleGeometry args={[0.22, 0.35, 6, 14]} />
        </mesh>
        <mesh position={[-0.5, 0.32, 0]} material={m.body} castShadow>
          <capsuleGeometry args={[0.22, 0.5, 6, 14]} />
        </mesh>
      </group>
      <group ref={flower} position-y={2.95}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position={[Math.sin((i / 5) * Math.PI * 2) * 0.16, 0, Math.cos((i / 5) * Math.PI * 2) * 0.16]} material={m.bloom}>
            <sphereGeometry args={[0.13, 12, 10]} />
          </mesh>
        ))}
        <mesh material={m.core} position-y={0.04}>
          <sphereGeometry args={[0.1, 12, 10]} />
        </mesh>
      </group>
    </group>
  )
}
