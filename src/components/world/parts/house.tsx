"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { RoundedBox } from "@react-three/drei"
import * as THREE from "three"

import { doorAngle, houseSquash, windowGlow } from "@/lib/beats"
import { skyLights } from "../sky/live"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

export function House({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "house")
  const door = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const glass = useRef<THREE.Mesh>(null)
  const room = useRef<THREE.Mesh>(null)
  const m = useMats(
    () => ({
      wall: plastic("#fff3df", { clearcoat: 0.2 }),
      roof: plastic(accent),
      trim: plastic("#ffffff"),
      door: plastic("#8a5a3b"),
      glass: new THREE.MeshPhysicalMaterial({ color: "#bfe8ff", roughness: 0.1, clearcoat: 1, emissive: "#ffd89a", emissiveIntensity: 0.25 }),
      room: new THREE.MeshStandardMaterial({ color: "#6b4426", emissive: "#ffc46b", emissiveIntensity: 0.4, roughness: 0.9 }),
      stone: matte("#cfc7ba"),
    }),
    accent
  )
  const roof = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-2.0, 0)
    s.lineTo(0, 1.55)
    s.lineTo(2.0, 0)
    s.lineTo(-2.0, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 })
    g.translate(0, 0, -1.7)
    return g
  }, [])
  useFrame(() => {
    const fx = fxr.current
    // The door swings outward on its left hinge; the room behind it lights up.
    if (door.current) door.current.rotation.y = -doorAngle(fx.a, fx.t)
    const glow = windowGlow(fx.a, fx.t)
    if (glass.current) (glass.current.material as THREE.MeshPhysicalMaterial).emissiveIntensity = glow * 0.6 + skyLights.lamps * 1.5
    if (room.current) (room.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + glow + skyLights.lamps * 0.8
    if (body.current) {
      const sq = houseSquash(fx.t)
      body.current.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5)
    }
  })
  return (
    <group ref={body}>
      <RoundedBox args={[3.3, 0.25, 3.0]} radius={0.1} position-y={0.12} material={m.stone} receiveShadow castShadow />
      <RoundedBox args={[3.0, 2.2, 2.7]} radius={0.18} smoothness={4} position-y={1.35} material={m.wall} castShadow receiveShadow />
      <mesh geometry={roof} position-y={2.4} material={m.roof} castShadow />
      <RoundedBox args={[0.42, 1.1, 0.42]} radius={0.08} position={[0.85, 3.4, -0.4]} material={m.trim} castShadow />
      {/* Door frame, the warm room behind the door, and the door on its hinge. */}
      <RoundedBox args={[1.08, 1.62, 0.08]} radius={0.05} position={[0, 1.02, 1.33]} material={m.trim} />
      <mesh ref={room} position={[0, 0.98, 1.375]} material={m.room}>
        <planeGeometry args={[0.86, 1.42]} />
      </mesh>
      <group ref={door} position={[-0.45, 0.98, 1.41]}>
        <RoundedBox args={[0.9, 1.45, 0.12]} radius={0.1} position-x={0.45} material={m.door} castShadow />
        <mesh position={[0.73, -0.03, 0.08]} material={m.trim}>
          <sphereGeometry args={[0.06, 10, 8]} />
        </mesh>
      </group>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 1.0, 1.55, 1.36]}>
          <RoundedBox args={[0.78, 0.78, 0.12]} radius={0.1} material={m.trim} />
          <RoundedBox args={[0.6, 0.6, 0.14]} radius={0.08} material={m.glass} />
        </group>
      ))}
      {[-1, 1].map((sx) => (
        <RoundedBox
          key={`s${sx}`}
          ref={sx === 1 ? glass : undefined}
          args={[0.12, 0.6, 0.6]}
          radius={0.05}
          position={[sx * 1.5, 1.55, 0]}
          material={m.glass}
        />
      ))}
    </group>
  )
}
