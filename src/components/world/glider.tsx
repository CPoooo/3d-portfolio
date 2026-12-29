"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { sparks } from "@/lib/sparks"
import { damp } from "@/lib/walk"
import { PALETTE } from "./palette"
import { fuse, paintedPlastic } from "./parts/toy-kit"
import { world } from "./store"

const GORES = 8
const WIDE = 1.5

/** A striped canopy on two lines, about as wide as the explorer is tall. It hangs over their head. */
function canopy() {
  const pieces = Array.from({ length: GORES }, (_, i) => ({
    shape: new THREE.SphereGeometry(WIDE, 5, 7, (i / GORES) * Math.PI * 2, (Math.PI * 2) / GORES, 0, Math.PI * 0.4),
    color: i % 2 ? PALETTE.white : PALETTE.accent,
  }))
  const line = (x: number) => ({ shape: new THREE.CylinderGeometry(0.018, 0.018, 1.75, 5), color: PALETTE.bark, at: [x * 0.86, -0.42, 0] as [number, number, number], turn: [0, 0, -x * 0.52] as [number, number, number] })
  return fuse([...pieces, line(1), line(-1), { shape: new THREE.SphereGeometry(0.13, 10, 8), color: PALETTE.seaShallow, at: [0, WIDE + 0.04, 0] }])
}

/** The explorer's glider (lib/glide.ts): folded away on foot, open over their head in the air. */
export function Glider() {
  const ref = useRef<THREE.Mesh>(null)
  const g = useMemo(() => canopy(), [])
  const m = useMemo(() => {
    const plastic = paintedPlastic()
    plastic.side = THREE.DoubleSide
    return plastic
  }, [])
  const open = useRef(0)
  const lean = useRef({ heading: 0, roll: 0 })

  useFrame((_, delta) => {
    const mesh = ref.current
    if (!mesh) return
    const dt = Math.min(delta, 1 / 12)
    open.current += ((world.gliding ? 1 : 0) - open.current) * damp(world.gliding ? 13 : 20, dt)
    const k = open.current
    mesh.visible = k > 0.02
    // Solid gold for whoever has found every spark.
    m.color.set(sparks.all() ? "#ffd15c" : "#ffffff")
    m.metalness = sparks.all() ? 0.55 : 0
    // Into a turn, like anything that flies.
    const turned = Math.atan2(Math.sin(world.heading - lean.current.heading), Math.cos(world.heading - lean.current.heading)) / Math.max(dt, 1e-3)
    lean.current.heading = world.heading
    lean.current.roll += (Math.max(-0.45, Math.min(0.45, -turned * 0.2)) - lean.current.roll) * damp(6, dt)
    mesh.rotation.set(0.14, 0, lean.current.roll)
    mesh.scale.set(k, 0.4 + k * 0.6, k)
    mesh.position.y = 1.5 + k * 0.5
  })

  return <mesh ref={ref} geometry={g} material={m} visible={false} castShadow />
}
