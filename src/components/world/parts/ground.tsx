"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { ISLAND_RADIUS } from "@/lib/world"
import { FINISH, PALETTE } from "../palette"
import { beachAt, biomeWeights, heightAt, SEA_LEVEL, type Pad } from "../terrain"
import { useGroundTap } from "./use-ground-tap"

export function Ground({ pads }: { pads: Pad[] }) {
  const geometry = useMemo(() => {
    const rings = 72
    const segs = 180
    const outer = ISLAND_RADIUS + 3.5
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const c = new THREE.Color()
    const grass = new THREE.Color(PALETTE.grass)
    const grassLight = new THREE.Color(PALETTE.grassLight)
    const mesa = new THREE.Color(PALETTE.mesa)
    const mesaLight = new THREE.Color(PALETTE.mesaLight)
    const coast = new THREE.Color(PALETTE.coast)
    const sand = new THREE.Color(PALETTE.sand)
    const wet = new THREE.Color(PALETTE.wetSand)
    const deep = new THREE.Color(PALETTE.grassDeep)
    const tmp = new THREE.Color()

    pos.push(0, heightAt(0, 0, pads), 0)
    col.push(grass.r, grass.g, grass.b)
    for (let i = 1; i <= rings; i++) {
      // Rings get denser toward the shore, where the shape changes fastest.
      const r = outer * Math.pow(i / rings, 0.85)
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2
        const x = Math.sin(a) * r
        const z = -Math.cos(a) * r
        const y = heightAt(x, z, pads)
        pos.push(x, y, z)
        const w = biomeWeights(x, z)
        const n = Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.5 + 0.5
        c.setRGB(0, 0, 0)
        c.add(tmp.copy(grass).lerp(grassLight, n * 0.55 + y * 0.4).lerp(deep, Math.max(0, -y) * 1.4).multiplyScalar(w.meadow))
        // Mesa: layered red bands that follow height, like eroded rock.
        const band = Math.sin(y * 9 + x * 0.05) * 0.5 + 0.5
        c.add(tmp.copy(mesa).lerp(mesaLight, band * 0.6 + n * 0.2).multiplyScalar(w.mesa))
        c.add(tmp.copy(coast).lerp(grassLight, (1 - n) * 0.25).multiplyScalar(w.coast))
        c.lerp(sand, beachAt(x, z))
        if (y < SEA_LEVEL + 0.15) c.lerp(wet, Math.min(1, (SEA_LEVEL + 0.15 - y) * 2))
        col.push(c.r, c.g, c.b)
      }
    }
    for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j)
    for (let i = 1; i < rings; i++) {
      const a0 = 1 + (i - 1) * segs
      const a1 = 1 + i * segs
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs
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
