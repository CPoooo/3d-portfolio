"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { FINISH, PALETTE } from "../palette"
import type { Instance } from "../scatter"
import { Instanced } from "./instanced"

/**
 * A mesa column with layered rock bands baked into vertex colours, a pale cap,
 * and a slightly wobbly outline so no two faces catch the light the same way.
 */
function strataColumn() {
  const g = new THREE.CylinderGeometry(0.82, 1, 1, 14, 10, false)
  const p = g.attributes.position as THREE.BufferAttribute
  const colors: number[] = []
  const bands = [PALETTE.mesaDark, PALETTE.mesa, PALETTE.mesaLight, PALETTE.mesa, PALETTE.mesaDark, PALETTE.mesaLight].map((c) => new THREE.Color(c))
  const cap = new THREE.Color(PALETTE.mesaCap)
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const a = Math.atan2(x, z)
    const r = Math.hypot(x, z)
    const top = y > 0.499 && r < 0.83
    if (r > 0.01) {
      const wob = 1 + Math.sin(a * 3 + y * 4) * 0.05 + Math.sin(a * 7) * 0.025
      p.setX(i, x * wob)
      p.setZ(i, z * wob)
    }
    if (top) c.copy(cap)
    else {
      const t = (y + 0.5) * (bands.length - 1)
      const k = Math.floor(t)
      c.copy(bands[k]).lerp(bands[Math.min(bands.length - 1, k + 1)], t - k)
    }
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

/** Tall eroded mesas along the red coast: the signature skyline of the mesa biome. */
export function Mesas({ items }: { items: Instance[] }) {
  const geometry = useMemo(() => strataColumn(), [])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.rock.roughness }), [])
  return <Instanced items={items} castShadow geometry={geometry} material={material} />
}
