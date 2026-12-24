"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { PALETTE } from "../palette"
import type { Instance } from "../scatter"
import { blobTexture } from "../wind"
import { Instanced } from "./instanced"

/** Soft contact shadows under everything that stands on the ground (blob ambient occlusion). */
export function GroundShadows({ items }: { items: Instance[] }) {
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: PALETTE.shade,
        alphaMap: blobTexture(),
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    []
  )
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), [])
  return <Instanced items={items} geometry={geometry} material={material} receiveShadow={false} renderOrder={1} />
}
