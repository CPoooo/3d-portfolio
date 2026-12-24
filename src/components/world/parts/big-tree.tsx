"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import type * as THREE from "three"

import { leafFall, shake } from "@/lib/beats"
import { PALETTE } from "../palette"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

const LEAVES = 7

export function BigTree({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "tree")
  const crown = useRef<THREE.Group>(null)
  const leaves = useRef<(THREE.Mesh | null)[]>([])
  const m = useMats(
    () => ({ bark: matte(PALETTE.bark, 0.8), leaf: plastic(PALETTE.leaf, { clearcoat: 0.2, roughness: 0.6 }), light: plastic(PALETTE.leafLight, { clearcoat: 0.2, roughness: 0.6 }), fruit: plastic(accent, { clearcoat: 1, roughness: 0.25 }) }),
    accent
  )
  const fruit = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return [Math.sin(a) * 1.55, 3.3 + Math.sin(i * 2.3) * 0.5, Math.cos(a) * 1.55] as [number, number, number]
      }),
    []
  )
  const leafStart = useMemo(
    () =>
      Array.from({ length: LEAVES }, (_, i) => {
        const a = (i / LEAVES) * Math.PI * 2 + 0.4
        return [Math.sin(a) * 1.4, 2.6 + (i % 3) * 0.35, Math.cos(a) * 1.4] as [number, number, number]
      }),
    []
  )
  useFrame(() => {
    const fx = fxr.current
    const t = fx.time
    if (crown.current) {
      // Breathes at rest, sways a little more with you nearby, shakes in the beat.
      const sway = 0.02 + fx.a * 0.02
      crown.current.rotation.z = Math.sin(t * 0.8) * sway + shake(fx.t, t)
      crown.current.rotation.x = shake(fx.t, t + 0.37) * 0.6
      crown.current.scale.setScalar(1 + Math.sin(t * 1.3) * 0.012)
    }
    for (let i = 0; i < LEAVES; i++) {
      const leaf = leaves.current[i]
      if (!leaf) continue
      const f = leafFall(fx.beating ? Math.min(1, fx.t * 1.15 - i * 0.03) : 0, i)
      leaf.visible = f.fade > 0.01
      if (!leaf.visible) continue
      const [x, y, z] = leafStart[i]
      leaf.position.set(x + f.x, y + f.y, z + f.x * 0.5)
      leaf.rotation.set(f.spin, f.spin * 0.7, 0)
      leaf.scale.setScalar(f.fade)
    }
  })
  return (
    <group>
      <mesh position-y={1.2} material={m.bark} castShadow>
        <cylinderGeometry args={[0.3, 0.5, 2.4, 14]} />
      </mesh>
      <group ref={crown}>
        <mesh position-y={3.4} material={m.leaf} castShadow>
          <sphereGeometry args={[1.75, 32, 24]} />
        </mesh>
        <mesh position={[1.05, 2.85, 0.4]} material={m.light} castShadow>
          <sphereGeometry args={[1.05, 28, 20]} />
        </mesh>
        <mesh position={[-1.0, 3.0, -0.3]} material={m.light} castShadow>
          <sphereGeometry args={[1.0, 28, 20]} />
        </mesh>
        {fruit.map((p, i) => (
          <mesh key={i} position={p} material={m.fruit} castShadow>
            <sphereGeometry args={[0.19, 16, 12]} />
          </mesh>
        ))}
      </group>
      {leafStart.map((_, i) => (
        <mesh key={`l${i}`} ref={(el) => void (leaves.current[i] = el)} visible={false} material={i % 2 ? m.light : m.leaf}>
          <sphereGeometry args={[0.16, 8, 6]} />
        </mesh>
      ))}
    </group>
  )
}
