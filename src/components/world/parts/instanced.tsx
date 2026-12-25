"use client"

import { useLayoutEffect, useRef } from "react"
import * as THREE from "three"

import type { Instance } from "../scatter"

/** One draw for every copy of the same thing. */
export function Instanced({
  items,
  children,
  castShadow = false,
  receiveShadow = true,
  color,
  geometry,
  material,
  renderOrder,
}: {
  items: Instance[]
  children?: React.ReactNode
  castShadow?: boolean
  receiveShadow?: boolean
  color?: boolean
  geometry?: THREE.BufferGeometry
  material?: THREE.Material
  renderOrder?: number
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const turn = new THREE.Euler()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      q.setFromEuler(turn.set(it.lean ?? 0, it.r ?? 0, 0, "YXZ"))
      m.compose(new THREE.Vector3(...it.p), q, new THREE.Vector3(...it.s))
      ref.current!.setMatrixAt(i, m)
      if (color && it.color) ref.current!.setColorAt(i, c.set(it.color))
    })
    ref.current!.instanceMatrix.needsUpdate = true
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
  }, [items, color])
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      renderOrder={renderOrder}
    >
      {children}
    </instancedMesh>
  )
}
