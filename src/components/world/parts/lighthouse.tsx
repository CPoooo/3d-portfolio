"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { beamPower } from "@/lib/beats"
import { skyLights } from "../sky/live"
import { matte, plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"

/** How much stronger the beam is on a dark night than by day, on top of itself. */
const BEAM_AT_NIGHT = 0.8

export function Lighthouse({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "lighthouse")
  const beam = useRef<THREE.Group>(null)
  const beamMesh = useRef<THREE.Mesh>(null)
  const lamp = useRef<THREE.Mesh>(null)
  const m = useMats(
    () => ({
      white: plastic("#fbfaf6"),
      stripe: plastic(accent),
      cap: plastic("#2f3d55"),
      glass: new THREE.MeshPhysicalMaterial({ color: "#fff6c8", emissive: "#ffe68a", emissiveIntensity: 1.4, roughness: 0.15, transparent: true, opacity: 0.9 }),
      rock: matte("#bdb6ab", 0.8),
      beam: new THREE.MeshBasicMaterial({ color: "#fff3b0", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    }),
    accent
  )
  useFrame(() => {
    const fx = fxr.current
    const p = beamPower(fx.a, fx.t)
    if (beam.current) beam.current.rotation.y += fx.dt * p.speed
    if (beamMesh.current) (beamMesh.current.material as THREE.MeshBasicMaterial).opacity = p.opacity * (1 + skyLights.lamps * BEAM_AT_NIGHT)
    if (lamp.current) (lamp.current.material as THREE.MeshPhysicalMaterial).emissiveIntensity = p.lamp * (1 + skyLights.lamps)
  })
  const bands = [0, 1, 2, 3]
  return (
    <group>
      <mesh position-y={0.25} material={m.rock} castShadow receiveShadow>
        <cylinderGeometry args={[1.6, 1.85, 0.5, 20]} />
      </mesh>
      {bands.map((i) => {
        const y0 = 0.5 + i * 1.3
        const r0 = 1.15 - i * 0.12
        return (
          <mesh key={i} position-y={y0 + 0.65} material={i % 2 ? m.stripe : m.white} castShadow>
            <cylinderGeometry args={[r0 - 0.12, r0, 1.3, 28]} />
          </mesh>
        )
      })}
      <mesh position-y={5.85} material={m.cap}>
        <cylinderGeometry args={[0.95, 0.85, 0.18, 28]} />
      </mesh>
      <mesh ref={lamp} position-y={6.4} material={m.glass}>
        <cylinderGeometry args={[0.55, 0.55, 0.9, 20]} />
      </mesh>
      <mesh position-y={7.15} material={m.cap} castShadow>
        <coneGeometry args={[0.75, 0.7, 24]} />
      </mesh>
      <mesh position-y={7.6} material={m.stripe}>
        <sphereGeometry args={[0.13, 12, 10]} />
      </mesh>
      <group ref={beam} position-y={6.4}>
        {/* The cone's point is in the lamp, so the light spreads as it goes out. */}
        <mesh ref={beamMesh} rotation-z={Math.PI / 2} position-x={4} material={m.beam}>
          <coneGeometry args={[1.2, 8, 24, 1, true]} />
        </mesh>
      </group>
    </group>
  )
}
