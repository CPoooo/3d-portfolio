"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { RoundedBox } from "@react-three/drei"
import * as THREE from "three"

import { easeOutBack, letterHop, lidAngle } from "@/lib/beats"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

export function Mailbox({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "mailbox")
  const flag = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const letter = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({
      post: matte("#a8774f", 0.85),
      box: plastic(accent),
      flag: plastic("#e8433a"),
      // Both sides: it shows you its back once it has dropped open.
      lid: plastic("#2f3d55", { side: THREE.DoubleSide }),
      hole: matte("#16202f", 1),
      paper: matte("#fffdf3", 0.9),
      stamp: plastic(accent),
    }),
    accent
  )
  useFrame(() => {
    const fx = fxr.current
    // The flag lies along the box, and swings up beside it when you come near.
    if (flag.current) flag.current.rotation.x = (1 - easeOutBack(fx.a, 2.2)) * (Math.PI / 2)
    if (lid.current) lid.current.rotation.x = lidAngle(fx.t)
    if (letter.current) {
      const h = letterHop(fx.t)
      letter.current.visible = fx.beating && h.show
      letter.current.position.set(0, h.y, h.out)
      letter.current.rotation.y = h.spin
    }
  })
  return (
    <group>
      <mesh position-y={0.6} material={m.post} castShadow>
        <boxGeometry args={[0.18, 1.2, 0.18]} />
      </mesh>
      <group position-y={1.42}>
        <RoundedBox args={[0.6, 0.5, 0.95]} radius={0.22} smoothness={5} material={m.box} castShadow />
        <mesh position={[0, 0, 0.476]} material={m.hole}>
          <circleGeometry args={[0.19, 24]} />
        </mesh>
        {/* The round lid is hinged at its bottom edge and drops open toward you. */}
        <group ref={lid} position={[0, -0.2, 0.48]}>
          <mesh position-y={0.2} material={m.lid}>
            <circleGeometry args={[0.2, 24]} />
          </mesh>
        </group>
        <group ref={letter} visible={false}>
          <mesh material={m.paper} castShadow>
            <boxGeometry args={[0.34, 0.03, 0.24]} />
          </mesh>
          <mesh position={[0.11, 0.018, -0.06]} material={m.stamp}>
            <boxGeometry args={[0.07, 0.01, 0.07]} />
          </mesh>
        </group>
        <group ref={flag} position={[0.32, 0.05, -0.25]} rotation-x={Math.PI / 2}>
          <mesh position-y={0.22} material={m.flag}>
            <boxGeometry args={[0.04, 0.45, 0.06]} />
          </mesh>
          <mesh position={[0, 0.4, 0.1]} material={m.flag}>
            <boxGeometry args={[0.04, 0.14, 0.2]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
