"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { groundColour } from "../ground-paint"
import { CORNER, FACET, FACETS, heights, HOME_RADIUS, NEEDLE } from "../land"
import { FINISH } from "../palette"
import type { Pad } from "../terrain"
import { useGroundTap } from "./use-ground-tap"

const ROW = FACETS + 1
/** Drawn in this many pieces each way, so what is behind the camera costs nothing. */
const PIECES = 2
/** The sea floor below this is never seen. */
const TOO_DEEP = -2.6
/** Nothing is drawn this close to the middle of the Needle: its last turn at the foot is 12.7 wide, and stands on the grass. */
const UNDER_NEEDLE = 9
/** Its edge dips under the ground round the plaza, inside the seam. */
const DIP = 0.35

/** Hills, plateau, canyon and beaches: the grid from land.ts, cut into pieces. */
function pieces(pads: Pad[]) {
  const at = heights(pads)
  const x = (i: number) => CORNER[0] + i * FACET
  const z = (j: number) => CORNER[1] + j * FACET
  const y = (i: number, j: number) => at[Math.min(FACETS, Math.max(0, j)) * ROW + Math.min(FACETS, Math.max(0, i))]
  const c = new THREE.Color()
  const size = Math.ceil(FACETS / PIECES)
  const out: THREE.BufferGeometry[] = []
  for (let pj = 0; pj < PIECES; pj++)
    for (let pi = 0; pi < PIECES; pi++) {
      const seen = new Map<number, number>()
      const pos: number[] = []
      const nor: number[] = []
      const col: number[] = []
      const idx: number[] = []
      const corner = (i: number, j: number) => {
        const k = j * ROW + i
        const known = seen.get(k)
        if (known !== undefined) return known
        // Across the pieces, so no seam shows between them.
        const [dx, dz] = [(y(i + 1, j) - y(i - 1, j)) / (2 * FACET), (y(i, j + 1) - y(i, j - 1)) / (2 * FACET)]
        const l = Math.hypot(dx, 1, dz)
        const home = Math.hypot(x(i), z(j)) < HOME_RADIUS
        pos.push(x(i), y(i, j) - (home ? DIP : 0), z(j))
        nor.push(-dx / l, 1 / l, -dz / l)
        groundColour(c, x(i), y(i, j), z(j), Math.hypot(dx, dz)).toArray(col, col.length)
        seen.set(k, seen.size)
        return seen.size - 1
      }
      for (let j = pj * size; j < Math.min(FACETS, (pj + 1) * size); j++)
        for (let i = pi * size; i < Math.min(FACETS, (pi + 1) * size); i++) {
          const [mx, mz] = [x(i + 0.5), z(j + 0.5)]
          if (Math.max(y(i, j), y(i + 1, j), y(i, j + 1), y(i + 1, j + 1)) < TOO_DEEP) continue
          if (Math.hypot(mx, mz) < HOME_RADIUS - FACET || Math.hypot(mx - NEEDLE.at[0], mz - NEEDLE.at[1]) < UNDER_NEEDLE) continue
          const [a, b, d, e] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)]
          idx.push(a, d, b, b, d, e)
        }
      if (!idx.length) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
      g.setIndex(idx)
      out.push(g)
    }
  return out
}

/** The big land round and beyond the plaza (spec 42). */
export function Land({ pads }: { pads: Pad[] }) {
  const geometries = useMemo(() => pieces(pads), [pads])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.ground.roughness }), [])
  const tap = useGroundTap()
  return (
    <group {...tap}>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={material} receiveShadow />
      ))}
    </group>
  )
}
