"use client"

import { useRef, type ReactNode } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

/**
 * The middle of the sea you can see. On the island that is the plaza, as it
 * always was. At sea it moves with the boat, so the water, the haze, the sky
 * and the far hills never run out.
 */
export const seaEye = {
  uEye: { value: new THREE.Vector2() },
  /** How much further than on land you can see: 1 there, more at sea and from high up. */
  uReach: { value: 1 },
}

/** Keeps what's inside it centred on the eye. `spread` pushes it out as far as you can see. */
export function AtEye({ children, spread = false }: { children: ReactNode; spread?: boolean }) {
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    g.position.set(seaEye.uEye.value.x, 0, seaEye.uEye.value.y)
    if (spread) g.scale.setScalar(seaEye.uReach.value)
  })
  return <group ref={group}>{children}</group>
}
