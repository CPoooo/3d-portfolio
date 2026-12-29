"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { groundColour } from "../ground-paint"
import { HOME_RADIUS, landAt } from "../land"
import { FINISH } from "../palette"
import type { Pad } from "../terrain"
import { useGroundTap } from "./use-ground-tap"

const RINGS = 52
const SEGS = 150
/** It reaches a little past the seam and dips there, under the big land's own edge. */
const OUTER = HOME_RADIUS + 1.5
const DIP = 0.3

/** The ground round the plaza, finer than the rest because everybody starts here. The big land (land.tsx) goes on from its edge. */
export function Ground({ pads }: { pads: Pad[] }) {
  const geometry = useMemo(() => {
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const c = new THREE.Color()
    const put = (x: number, z: number, dip = 0) => {
      const y = landAt(x, z, pads)
      pos.push(x, y - dip, z)
      groundColour(c, x, y, z).toArray(col, col.length)
    }
    put(0, 0)
    for (let i = 1; i <= RINGS; i++) {
      // Rings get denser toward the edge, as they always have.
      const r = OUTER * Math.pow(i / RINGS, 0.85)
      for (let j = 0; j < SEGS; j++) {
        const a = (j / SEGS) * Math.PI * 2
        put(Math.sin(a) * r, -Math.cos(a) * r, DIP * Math.max(0, (r - HOME_RADIUS) / (OUTER - HOME_RADIUS)))
      }
    }
    for (let j = 0; j < SEGS; j++) idx.push(0, 1 + ((j + 1) % SEGS), 1 + j)
    for (let i = 1; i < RINGS; i++) {
      const a0 = 1 + (i - 1) * SEGS
      const a1 = 1 + i * SEGS
      for (let j = 0; j < SEGS; j++) {
        const j1 = (j + 1) % SEGS
        idx.push(a0 + j, a0 + j1, a1 + j, a0 + j1, a1 + j1, a1 + j)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [pads])

  const tap = useGroundTap()

  return (
    <mesh geometry={geometry} receiveShadow {...tap}>
      <meshStandardMaterial vertexColors roughness={FINISH.ground.roughness} metalness={0} />
    </mesh>
  )
}
