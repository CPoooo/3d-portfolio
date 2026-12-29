"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { bloomScale, hump } from "@/lib/beats"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"
import { fuse, type Piece, type Vec3 } from "./toy-kit"

const pipe = (r: number, length: number, at: Vec3, flat = false): Piece => ({ shape: new THREE.CapsuleGeometry(r, length, 6, 14), color: "#ffffff", at, turn: flat ? [0, 0, Math.PI / 2] : undefined })

/** The trunk, and two arms that go out at the elbow and then up. */
const body = () =>
  fuse([
    { shape: new THREE.CapsuleGeometry(0.46, 2, 8, 20), color: "#ffffff", at: [0, 1.45, 0] },
    pipe(0.24, 0.45, [0.72, 1.25, 0], true),
    pipe(0.24, 0.7, [1.04, 1.67, 0]),
    pipe(0.22, 0.35, [-0.67, 1.7, 0], true),
    pipe(0.22, 0.5, [-0.92, 2.02, 0]),
  ])

const petals = () =>
  fuse(
    Array.from({ length: 5 }, (_, i): Piece => {
      const a = (i / 5) * Math.PI * 2
      return { shape: new THREE.SphereGeometry(0.13, 12, 10), color: "#ffffff", at: [Math.sin(a) * 0.16, 0, Math.cos(a) * 0.16] }
    })
  )

export function Cactus({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "cactus")
  const flower = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({ body: plastic("#4fae55", { clearcoat: 0.35, roughness: 0.5 }), sand: matte("#f2b47c", 0.95), bloom: plastic(accent, { clearcoat: 1 }), core: plastic("#ffe27a") }),
    accent
  )
  const shapes = useMemo(() => ({ body: body(), petals: petals() }), [])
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
      <mesh geometry={shapes.body} material={m.body} castShadow />
      <group ref={flower} position-y={2.95}>
        <mesh geometry={shapes.petals} material={m.bloom} />
        <mesh material={m.core} position-y={0.04}>
          <sphereGeometry args={[0.1, 12, 10]} />
        </mesh>
      </group>
    </group>
  )
}
