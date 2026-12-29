/** Soft serve as a mesh: one tube along the rope lying in the cone and the rope still falling into it. */
import * as THREE from "three"

import { NOZZLE, ROPE, type Swirl } from "@/lib/soft-serve"

const CREAM = new THREE.Color("#fdf6ee")
/** Where one loop rests on the next. Without it, white on white is one white lump. */
const CREASE = new THREE.Color("#e3b98f")
const SIDES = 9
/** Points along the falling rope. */
const FALLING = 12
/** Enough for a full cone let go and started again many times over. */
const MOST = Math.ceil(ROPE.length / ROPE.step) * 2

type Ring = { x: number; y: number; z: number; r: number }

/** Room for the longest rope, filled in again each time it grows. */
export function swirlMesh() {
  const rings = MOST + FALLING
  const position = new Float32Array(rings * SIDES * 3)
  const normal = new Float32Array(position.length)
  const color = new Float32Array(position.length)
  const index: number[] = []
  for (let i = 0; i + 1 < rings; i++)
    for (let k = 0; k < SIDES; k++) {
      const [a, b] = [i * SIDES + k, i * SIDES + ((k + 1) % SIDES)]
      index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute("color", new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage))
  g.setIndex(index)
  g.setDrawRange(0, 0)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, NOZZLE.high / 2, 0), NOZZLE.high)

  const [along, last, side, up, out, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()]
  const turn = new THREE.Quaternion()

  return {
    g,
    draw(s: Swirl) {
      const rope: Ring[] = s.laid.slice(0, MOST).concat(falling(s))
      last.set(0, 1, 0)
      side.set(1, 0, 0)
      rope.forEach((p, i) => {
        const [a, b] = [rope[Math.max(0, i - 1)], rope[Math.min(rope.length - 1, i + 1)]]
        along.set(b.x - a.x, b.y - a.y, b.z - a.z)
        if (along.lengthSq() < 1e-10) along.copy(last)
        along.normalize()
        // Carry the ring along the bend without twisting it.
        side.applyQuaternion(turn.setFromUnitVectors(last, along)).addScaledVector(along, -side.dot(along)).normalize()
        up.crossVectors(along, side)
        last.copy(along)
        for (let k = 0; k < SIDES; k++) {
          const angle = (k / SIDES) * 2 * Math.PI
          out.set(0, 0, 0).addScaledVector(side, Math.cos(angle)).addScaledVector(up, Math.sin(angle))
          const at = (i * SIDES + k) * 3
          position[at] = p.x + out.x * p.r
          position[at + 1] = p.y + out.y * p.r
          position[at + 2] = p.z + out.z * p.r
          out.toArray(normal, at)
          // Only where it lies flat: the falling rope has no underside.
          const under = Math.max(0, -out.y) * (1 - Math.abs(along.y))
          c.copy(CREAM).lerp(CREASE, Math.min(1, under * 0.9)).toArray(color, at)
        }
      })
      for (const name of ["position", "normal", "color"]) g.attributes[name].needsUpdate = true
      g.setDrawRange(0, Math.max(0, rope.length - 1) * SIDES * 6)
    },
  }
}

/** The rope in the air, from where it lands up to the nozzle: it stretches as it falls and sweeps round with its foot. */
function falling(s: Swirl): Ring[] {
  if (s.rope === "none") return []
  const landed = s.rope !== "falling"
  const end = s.rope === "ending" ? s.top + (s.nozzle - s.top) * Math.max(0, s.left) * 2 : s.nozzle
  const foot = landed ? { x: s.foot[0], y: s.top, z: s.foot[1] } : { x: 0, y: s.nozzle - s.left, z: 0 }
  const fall = end - foot.y
  // It comes straight down, and leans over into the bend at its foot.
  const bend = landed ? Math.min(0.16, Math.hypot(foot.x, foot.z)) : 0
  const [bx, bz] = [foot.x - Math.cos(s.way) * bend, foot.z - Math.sin(s.way) * bend]
  return Array.from({ length: FALLING }, (_, i) => {
    const u = i / (FALLING - 1)
    const v = 1 - u
    const [w0, w1, w2, w3] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]
    const thin = 1 - 0.38 * Math.sin(Math.min(1, u * 1.25) * Math.PI)
    const tip = landed ? 1 : Math.min(1, u * 5)
    return {
      x: foot.x * w0 + bx * w1 - s.cone,
      y: foot.y * w0 + (foot.y + fall * 0.12) * w1 + (foot.y + fall * 0.6) * w2 + end * w3,
      z: foot.z * w0 + bz * w1,
      r: ROPE.radius * thin * tip * (s.rope === "ending" ? Math.max(0.15, 1 - u) : 1),
    }
  })
}
