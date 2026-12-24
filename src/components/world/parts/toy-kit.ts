/** For models made of many shapes: they are fused into one mesh, so a detailed building costs one draw call. */
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { FINISH } from "../palette"

export type Vec3 = [number, number, number]

export type Piece = { shape: THREE.BufferGeometry; color: string; at?: Vec3; turn?: Vec3 }

/** Bakes painted shapes into one geometry, so a detailed model costs one draw call. Uses up the shapes. */
export function fuse(pieces: Piece[]) {
  const baked = pieces.map(({ shape, color, at = [0, 0, 0], turn = [0, 0, 0] }) => {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at))
    const c = new THREE.Color(color)
    const count = g.attributes.position.count
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3))
    g.deleteAttribute("uv")
    g.clearGroups()
    return g
  })
  return mergeGeometries(baked)
}

/** The toy plastic every fused model wears; its colours are in the geometry. */
export const paintedPlastic = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, ...FINISH.plastic })
/** Lamps, screens and signs: their own light, untouched by sun or shade. */
export const paintedGlow = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })

export const box = (w: number, h: number, d: number, radius = 0.06) => new RoundedBoxGeometry(w, h, d, 1, radius)
