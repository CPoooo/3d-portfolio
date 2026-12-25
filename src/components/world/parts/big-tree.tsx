"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import type * as THREE from "three"

import { leafFall, shake } from "@/lib/beats"
import { PALETTE } from "../palette"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

const LEAVES = 7

/** The crown is three balls of leaves: where each stands and how big it is. */
const CROWN = [
  { at: [0, 3.4, 0], r: 1.75 },
  { at: [1.05, 2.85, 0.4], r: 1.05 },
  { at: [-1.0, 3.0, -0.3], r: 1.0 },
] as const

/** The outermost point of the crown at a height, in one direction round the trunk. */
function onCrown(angle: number, y: number): [number, number, number] {
  const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
  const out = Math.max(
    ...CROWN.map(({ at: [cx, cy, cz], r }) => {
      const along = cx * dx + cz * dz
      const inside = along ** 2 - cx ** 2 - cz ** 2 - (y - cy) ** 2 + r ** 2
      return inside < 0 ? 0 : along + Math.sqrt(inside)
    })
  )
  return [dx * out, y, dz * out]
}

export function BigTree({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "tree")
  const crown = useRef<THREE.Group>(null)
  const leaves = useRef<(THREE.Mesh | null)[]>([])
  const m = useMats(
    () => ({ bark: matte(PALETTE.bark, 0.8), leaf: plastic(PALETTE.leaf, { clearcoat: 0.2, roughness: 0.6 }), light: plastic(PALETTE.leafLight, { clearcoat: 0.2, roughness: 0.6 }), fruit: plastic(accent, { clearcoat: 1, roughness: 0.25 }) }),
    accent
  )
  // Half in the leaves and half out, all the way round.
  const fruit = useMemo(() => Array.from({ length: 9 }, (_, i) => onCrown((i / 9) * Math.PI * 2, 3.3 + Math.sin(i * 2.3) * 0.5)), [])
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
        <mesh position={CROWN[0].at} material={m.leaf} castShadow>
          <sphereGeometry args={[CROWN[0].r, 32, 24]} />
        </mesh>
        <mesh position={CROWN[1].at} material={m.light} castShadow>
          <sphereGeometry args={[CROWN[1].r, 28, 20]} />
        </mesh>
        <mesh position={CROWN[2].at} material={m.light} castShadow>
          <sphereGeometry args={[CROWN[2].r, 28, 20]} />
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
