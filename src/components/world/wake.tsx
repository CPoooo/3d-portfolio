"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { PALETTE } from "./palette"
import { world } from "./store"
import { SEA_LEVEL } from "./terrain"

const RINGS = 5
/** Seconds a ring lives, and seconds between two of them, moving and still. */
const LIFE = 1.5
const EVERY = { moving: 0.32, still: 1.1 }

/** Rings that spread on the water round the explorer. Nothing is drawn while they are dry. */
export function Wake() {
  const group = useRef<THREE.Group>(null)
  const g = useMemo(() => new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), [])
  const materials = useMemo(
    () => Array.from({ length: RINGS }, () => new THREE.MeshBasicMaterial({ color: PALETTE.foam, transparent: true, depthWrite: false })),
    []
  )
  const state = useRef({ next: 0, wait: 0, age: Array.from({ length: RINGS }, () => LIFE), wasUp: false })

  useFrame((_, delta) => {
    const rings = group.current?.children
    if (!rings) return
    const dt = Math.min(delta, 0.1)
    const s = state.current
    const up = world.height > 0.05
    const inIt = world.wet > 0 && !up
    s.wait -= dt
    // One straight away for a landing.
    if (inIt && (s.wait <= 0 || s.wasUp)) {
      const ring = rings[s.next]
      ring.position.set(world.pos[0], SEA_LEVEL + 0.04, world.pos[1])
      s.age[s.next] = 0
      s.next = (s.next + 1) % RINGS
      s.wait = world.speed > 1 ? EVERY.moving : EVERY.still
    }
    s.wasUp = up
    rings.forEach((ring, i) => {
      s.age[i] = Math.min(LIFE, s.age[i] + dt)
      const t = s.age[i] / LIFE
      ring.visible = t < 1
      ring.scale.setScalar(0.45 + t * 1.5)
      materials[i].opacity = (1 - t) * 0.6
    })
  })

  return (
    <group ref={group}>
      {materials.map((m, i) => (
        <mesh key={i} geometry={g} material={m} visible={false} renderOrder={2} />
      ))}
    </group>
  )
}
