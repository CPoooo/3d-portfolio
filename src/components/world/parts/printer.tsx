"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { RoundedBox } from "@react-three/drei"
import * as THREE from "three"

import { printerSheet } from "@/lib/beats"
import { plastic, useMats } from "./materials"
import { usePlaceFx, type PartProps } from "./place-fx"
import { fuse } from "./toy-kit"

const SHEET_H = 0.62

/** The desk's four legs, and the five lines of print on the sheet. */
const legs = () =>
  fuse([[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]].map(([x, z]) => ({ shape: new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), color: "#ffffff", at: [x, 0.45, z] })))
const lines = () =>
  fuse([0, 1, 2, 3, 4].map((i) => ({ shape: new THREE.PlaneGeometry(i === 4 ? 0.22 : 0.36, 0.022), color: "#ffffff", at: [i === 4 ? -0.07 : 0, 0.1 - i * 0.08, 0.003] })))

export function Printer({ id, accent }: PartProps) {
  const fxr = usePlaceFx(id, "printer")
  const sheet = useRef<THREE.Group>(null)
  const slide = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const led = useRef<THREE.MeshStandardMaterial>(null)
  const held = useRef(0)
  const m = useMats(
    () => ({
      desk: plastic("#c98b5a", { clearcoat: 0.3 }),
      leg: plastic("#9a6a45"),
      body: plastic("#eef1f5"),
      top: plastic("#3d4b63"),
      head: plastic(accent),
      // A touch of self-light so the sheet reads as bright paper from either side.
      paper: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, emissive: "#ffffff", emissiveIntensity: 0.35, side: THREE.DoubleSide }),
      ink: new THREE.MeshBasicMaterial({ color: "#7c8698", side: THREE.DoubleSide }),
      title: new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide }),
    }),
    accent
  )
  const shapes = useMemo(() => ({ legs: legs(), lines: lines() }), [])
  useFrame(() => {
    const fx = fxr.current
    // A printed sheet stays out while you're here or reading the card, then slides back in.
    if (fx.started) held.current = 0
    if (fx.ended) held.current = 1
    if (!fx.beating && !fx.near && !fx.open) held.current = Math.max(0, held.current - fx.dt * 0.9)
    const p = printerSheet(fx.a, fx.t, held.current)
    if (slide.current) slide.current.position.y = (p.out - 1) * SHEET_H
    if (sheet.current) {
      sheet.current.rotation.x = -0.22 + p.tip * 2
      // A small shimmy while it feeds.
      sheet.current.rotation.z = fx.beating && fx.t < 0.7 ? Math.sin(fx.time * 40) * 0.015 : 0
    }
    if (led.current) led.current.emissiveIntensity = 1 + Math.sin(fx.time * p.blink) * 0.8
    if (head.current) head.current.position.x = Math.sin(fx.time * 7) * 0.32 * Math.max(fx.a, fx.beating ? 1 : 0)
  })
  return (
    <group>
      <RoundedBox args={[1.9, 0.14, 1.2]} radius={0.06} position-y={0.95} material={m.desk} castShadow receiveShadow />
      <mesh geometry={shapes.legs} material={m.leg} castShadow />
      <RoundedBox args={[1.2, 0.5, 0.85]} radius={0.12} smoothness={4} position-y={1.27} material={m.body} castShadow />
      <RoundedBox args={[1.0, 0.08, 0.3]} radius={0.04} position={[0, 1.53, -0.2]} material={m.top} />
      <group ref={head} position={[0, 1.56, 0.12]}>
        <RoundedBox args={[0.18, 0.08, 0.16]} radius={0.03} material={m.head} />
      </group>
      <mesh position={[0.45, 1.36, 0.43]}>
        <sphereGeometry args={[0.05, 10, 8]} />
        <meshStandardMaterial ref={led} color="#5be37a" emissive="#5be37a" emissiveIntensity={1.4} />
      </mesh>
      {/* The sheet rises out of the top slot like toast, then tips toward you. */}
      <group ref={sheet} position={[0, 1.53, -0.2]}>
        <group ref={slide}>
          <group position-y={SHEET_H / 2}>
            <mesh material={m.paper} castShadow>
              <planeGeometry args={[0.58, SHEET_H]} />
            </mesh>
            <mesh position={[-0.06, 0.21, 0.003]} material={m.title}>
              <planeGeometry args={[0.28, 0.05]} />
            </mesh>
            <mesh geometry={shapes.lines} material={m.ink} />
          </group>
        </group>
      </group>
    </group>
  )
}
