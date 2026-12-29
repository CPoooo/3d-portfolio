/**
 * A model with moving limbs that still costs one draw call (spec 41, stage 5).
 *
 * toy-kit's `fuse` makes one draw of a thing that keeps its shape, and one more for each piece that
 * moves. A crab has a dozen moving pieces, and shadows double them. So here every limb is baked into
 * one geometry, and each frame the points of a limb are moved by that limb's own matrix, on the
 * processor. It is about a thousand points for each islander, and the material stays the one everything else wears.
 */
import * as THREE from "three"

import type { Piece, Vec3 } from "../parts/toy-kit"

export type Limb<Name extends string> = {
  name: Name
  parent?: Name
  /** The joint it turns about, in the model's own space. */
  at?: Vec3
  /** Shapes in the model's own space, or measured from the joint when `local`. */
  pieces: Piece[]
  local?: boolean
  /** Too small for its shadow to be missed. */
  noShadow?: boolean
}

export type Puppet<Name extends string> = {
  geometry: THREE.BufferGeometry
  /** Joints to turn, move and scale. */
  limbs: Record<Name, THREE.Object3D>
  /** Triangles in the shadow, which come first. */
  shadowCount: number
  /** Move the points to where the joints are now. */
  pose: () => void
}

/** A point far enough out to hold any pose, so a model is never dropped from view half way through a jump. */
const REACH = 3.4

export function buildPuppet<Name extends string>(limbs: Limb<Name>[]): Puppet<Name> {
  // Those with a shadow first: the shadow pass draws only the front part of the list.
  const order = [...limbs].sort((a, b) => Number(!!a.noShadow) - Number(!!b.noShadow))
  const joints = {} as Record<Name, THREE.Object3D>
  const at = (name?: Name) => limbs.find((l) => l.name === name)?.at ?? [0, 0, 0]
  const top = new THREE.Object3D()
  for (const { name } of limbs) joints[name] = new THREE.Object3D()
  for (const { name, parent } of limbs) {
    const [a, b] = [at(name), at(parent)]
    joints[name].position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    ;(parent ? joints[parent] : top).add(joints[name])
  }

  const rest: number[] = []
  const lie: number[] = []
  const colors: number[] = []
  const index: number[] = []
  const spans: { joint: THREE.Object3D; from: number; to: number }[] = []
  let shadowCount = 0
  const m = new THREE.Matrix4()
  for (const limb of order) {
    const from = rest.length / 3
    const off = limb.local ? [0, 0, 0] : at(limb.name)
    for (const { shape, color, at: [x, y, z] = [0, 0, 0], turn = [0, 0, 0] } of limb.pieces) {
      shape.applyMatrix4(m.makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x - off[0], y - off[1], z - off[2]))
      const start = rest.length / 3
      const { position, normal } = shape.attributes
      const c = new THREE.Color(color)
      for (let i = 0; i < position.count; i++) {
        rest.push(position.getX(i), position.getY(i), position.getZ(i))
        lie.push(normal.getX(i), normal.getY(i), normal.getZ(i))
        colors.push(c.r, c.g, c.b)
      }
      const list = shape.index
      for (let i = 0; i < (list ? list.count : position.count); i++) index.push(start + (list ? list.getX(i) : i))
      shape.dispose()
    }
    spans.push({ joint: joints[limb.name], from, to: rest.length / 3 })
    if (!limb.noShadow) shadowCount = index.length
  }

  const geometry = new THREE.BufferGeometry()
  const points = new Float32Array(rest.length)
  const normals = new Float32Array(rest.length)
  const position = new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage)
  const normal = new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute("position", position)
  geometry.setAttribute("normal", normal)
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), REACH)

  const from = Float32Array.from(rest)
  const was = Float32Array.from(lie)
  const pose = () => {
    top.updateMatrixWorld()
    for (const span of spans) {
      // Plain numbers all the way: Safari makes a real array for every [x, y, z] in a loop this hot.
      const e = span.joint.matrixWorld.elements
      const e0 = e[0], e1 = e[1], e2 = e[2]
      const e4 = e[4], e5 = e[5], e6 = e[6]
      const e8 = e[8], e9 = e[9], e10 = e[10]
      const e12 = e[12], e13 = e[13], e14 = e[14]
      const end = span.to * 3
      for (let i = span.from * 3; i < end; i += 3) {
        const x = from[i], y = from[i + 1], z = from[i + 2]
        points[i] = e0 * x + e4 * y + e8 * z + e12
        points[i + 1] = e1 * x + e5 * y + e9 * z + e13
        points[i + 2] = e2 * x + e6 * y + e10 * z + e14
        const u = was[i], v = was[i + 1], w = was[i + 2]
        // The shader makes these unit length again.
        normals[i] = e0 * u + e4 * v + e8 * w
        normals[i + 1] = e1 * u + e5 * v + e9 * w
        normals[i + 2] = e2 * u + e6 * v + e10 * w
      }
    }
    position.needsUpdate = true
    normal.needsUpdate = true
  }
  pose()
  return { geometry, limbs: joints, shadowCount, pose }
}

/* ------------------------------------------------------------- the shapes */

/** A ball, or an egg with three radii. */
export const ball = (at: Vec3, r: number | Vec3, color: string, [round, tall] = [8, 6], turn?: Vec3): Piece => {
  const [x, y, z] = typeof r === "number" ? [r, r, r] : r
  return { shape: new THREE.SphereGeometry(1, round, tall).scale(x, y, z), color, at, turn }
}

/** The upper half of a ball, for eyelids and lenses. */
export const cap = (at: Vec3, r: number, color: string, [round, tall] = [8, 3], turn?: Vec3): Piece => ({
  shape: new THREE.SphereGeometry(r, round, tall, 0, Math.PI * 2, 0, Math.PI / 2),
  color,
  at,
  turn,
})

/** A stick from one point to another. Its ends are open, because they are always inside something. */
export function rod(a: Vec3, b: Vec3, ra: number, rb: number, color: string, round = 6): Piece {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const way = to.clone().sub(from)
  const shape = new THREE.CylinderGeometry(rb, ra, way.length(), round, 1, true)
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()))
  const mid = from.add(to).multiplyScalar(0.5)
  return { shape, color, at: [mid.x, mid.y, mid.z] }
}

export const ring = (at: Vec3, r: number, tube: number, color: string, [thick, round] = [5, 12], turn?: Vec3, arc?: number): Piece => ({
  shape: new THREE.TorusGeometry(r, tube, thick, round, arc),
  color,
  at,
  turn,
})
