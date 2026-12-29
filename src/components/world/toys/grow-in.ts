"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import type * as THREE from "three"

/** How long a toy takes to come up out of the ground once the explorer is near enough to see it built. */
export const GROW_SECONDS = 0.45

/** 0 to 1 and a little past it, then settles: the same pop every toy uses as it appears. */
export function growScale(t: number) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const back = 1.6
  const u = t - 1
  return 1 + (back + 1) * u * u * u + back * u * u
}

/** Put the returned ref on a toy's outermost group: it rises out of the ground instead of popping into view. */
export function useGrowIn<T extends THREE.Object3D>() {
  const ref = useRef<T>(null)
  const age = useRef(0)
  useFrame((_, dt) => {
    const o = ref.current
    if (!o || age.current >= GROW_SECONDS) return
    age.current = Math.min(GROW_SECONDS, age.current + dt)
    const s = growScale(age.current / GROW_SECONDS)
    o.scale.setScalar(Math.max(0.001, s))
  })
  return ref
}
