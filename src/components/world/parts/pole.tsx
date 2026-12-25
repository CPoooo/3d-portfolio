"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { hump, noteLift } from "@/lib/beats"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

export function Pole({ id }: Pick<PartProps, "id">) {
  const fxr = usePlaceFx(id, "pole")
  const note = useRef<THREE.Group>(null)
  const m = useMats(() => ({
    wood: matte("#a8774f", 0.85),
    ring: matte("#8a5f3e", 0.85),
    paper: new THREE.MeshStandardMaterial({ color: "#fffdf3", roughness: 0.95, side: THREE.DoubleSide }),
    nail: plastic("#9aa3b2", { metalness: 0.8, roughness: 0.3 }),
    line: new THREE.MeshBasicMaterial({ color: "#a9b3c4" }),
  }))
  useFrame(() => {
    const fx = fxr.current
    if (note.current) {
      // Flutters at rest; lifts toward you when you're near; peels right up in the beat.
      const t = fx.time
      const { tilt, flutter } = noteLift(fx.a, fx.t)
      note.current.rotation.z = Math.sin(t * 2.1) * flutter + Math.sin(t * 3.7) * flutter * 0.4
      // Negative swings the bottom edge out, toward you. The flutter only ever adds to that, so the paper stays clear of the pole.
      note.current.rotation.x = -tilt - (1 + Math.sin(t * 1.6)) * flutter * 1.2
      note.current.scale.setScalar(1 + hump(fx.t) * 0.12)
    }
  })
  return (
    <group>
      <mesh position-y={1.3} material={m.wood} castShadow>
        <cylinderGeometry args={[0.14, 0.17, 2.6, 14]} />
      </mesh>
      <mesh position-y={2.62} material={m.ring}>
        <sphereGeometry args={[0.15, 14, 10]} />
      </mesh>
      {/* The note hangs from its nail, so it pivots at the top edge. */}
      <group ref={note} position={[0, 2.0, 0.16]}>
        <mesh position-y={-0.38} material={m.paper} castShadow>
          <planeGeometry args={[0.62, 0.78]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-0.02 - (i === 3 ? 0.08 : 0), -0.2 - i * 0.13, 0.002]} material={m.line}>
            <planeGeometry args={[i === 3 ? 0.28 : 0.44, 0.025]} />
          </mesh>
        ))}
        <mesh position={[0, -0.04, 0.02]} material={m.nail}>
          <sphereGeometry args={[0.035, 10, 8]} />
        </mesh>
      </group>
    </group>
  )
}
