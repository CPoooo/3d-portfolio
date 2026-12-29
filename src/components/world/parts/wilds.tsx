"use client"

import { useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { Herd } from "../herd"
import type { Wilds as Planted } from "../land-scatter"
import { FINISH, PALETTE } from "../palette"
import { lookAtChest, seeThrough } from "../see-through"
import { world } from "../store"
import { sway } from "../wind"
import { fuse, type Piece, type Vec3 } from "./toy-kit"

const puff = (r: number, detail: number, at: Vec3, color: string, flat = 0.86): Piece => ({ shape: new THREE.IcosahedronGeometry(r, detail).scale(1, flat, 1), color, at })

/** Rounds a fused model's shading, which fusing leaves in facets where its shapes came without shared corners. */
function rounded(g: THREE.BufferGeometry, middles: Vec3[]) {
  const [p, n] = [g.attributes.position, g.attributes.normal]
  const [v, m, best] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    if (v.y < middles[0][1] - 0.75) continue
    let gap = Infinity
    for (const at of middles) if (m.set(...at).distanceTo(v) < gap) [gap] = [m.distanceTo(v), best.copy(m)]
    v.sub(best).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

const tree = (detail: number) =>
  rounded(
    fuse([
      { shape: new THREE.CylinderGeometry(0.15, 0.25, 1.6, detail > 1 ? 7 : 5, 1, true), color: PALETTE.bark, at: [0, 0.8, 0] },
      puff(1.05, detail, [0, 2.05, 0], PALETTE.leaf),
      puff(0.72, detail, [0.35, 2.72, 0.12], PALETTE.leafLight),
    ]),
    [[0, 2.05, 0], [0.35, 2.72, 0.12]]
  )

function palm(detail: number) {
  const bark = "#b98a5c"
  const trunk = Array.from({ length: 4 }, (_, i): Piece => {
    const lean = 0.08 + i * 0.09
    return { shape: new THREE.CylinderGeometry(0.13 - i * 0.012, 0.17 - i * 0.012, 0.8, detail > 1 ? 7 : 4, 1, true), color: bark, at: [0, 0.38 + i * 0.74, 0.03 + i * i * 0.075], turn: [lean, 0, 0] }
  })
  const top: Vec3 = [0, 3.05, 0.85]
  const fronds = Array.from({ length: 7 }, (_, i): Piece => {
    const a = (i / 7) * Math.PI * 2
    return { shape: new THREE.SphereGeometry(1, detail > 1 ? 7 : 4, detail > 1 ? 5 : 4).scale(0.28, 0.07, 1).translate(0, 0, 0.85).rotateX(0.34), color: i % 2 ? "#3fae49" : "#4fc052", at: top, turn: [0, a, 0] }
  })
  return fuse([...trunk, ...fronds, puff(0.14, 0, [0.12, 2.92, 0.88], PALETTE.bark), puff(0.14, 0, [-0.1, 2.9, 0.98], PALETTE.bark)])
}

function cactus(detail: number) {
  const green = "#58b05a"
  const [round, tall] = detail > 1 ? [8, 3] : [5, 2]
  const arm = (side: number, y: number, up: number): Piece[] => [
    { shape: new THREE.CapsuleGeometry(0.15, 0.4, tall, round), color: green, at: [side * 0.4, y, 0], turn: [0, 0, Math.PI / 2] },
    { shape: new THREE.CapsuleGeometry(0.15, up, tall, round), color: green, at: [side * 0.62, y + up / 2 + 0.05, 0] },
  ]
  return fuse([
    { shape: new THREE.CapsuleGeometry(0.27, 1.7, tall, round + 1), color: green, at: [0, 1.1, 0] },
    ...arm(1, 1.05, 0.55),
    ...arm(-1, 0.75, 0.45),
    puff(0.15, 0, [0, 2.24, 0], "#ff7fa8"),
  ])
}

/** Woods, palms, cacti, boulders, grass and flowers on the big land, planted by land-scatter.ts. */
export function Wilds({ planted }: { planted: Planted }) {
  const shapes = useMemo(
    () => ({ tree: tree(2), treeFar: tree(1), palm: palm(2), palmFar: palm(1), cactus: cactus(2), cactusFar: cactus(1), boulder: new THREE.DodecahedronGeometry(1, 0), tuft: new THREE.ConeGeometry(1, 1, 5), flower: new THREE.IcosahedronGeometry(1, 0) }),
    []
  )
  const mats = useMemo(
    () => ({
      plant: seeThrough(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.foliage.roughness })),
      boulder: new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }),
      tuft: sway(new THREE.MeshStandardMaterial({ roughness: 0.8 }), 0.3, 2.1),
      flower: sway(new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: "#ffffff", emissiveIntensity: 0.08 }), 0.6, 2.1),
    }),
    []
  )
  useFrame(({ camera }) => lookAtChest(camera, world.pos[0], world.feet + world.height + 1.1, world.pos[1]))
  return (
    <>
      <Herd items={planted.trees} geometry={shapes.tree} far={shapes.treeFar} material={mats.plant} reach={170} />
      <Herd items={planted.palms} geometry={shapes.palm} far={shapes.palmFar} material={mats.plant} reach={150} />
      <Herd items={planted.cacti} geometry={shapes.cactus} far={shapes.cactusFar} material={mats.plant} reach={110} />
      <Herd items={planted.boulders} geometry={shapes.boulder} material={mats.boulder} reach={150} />
      <Herd items={planted.tufts} geometry={shapes.tuft} material={mats.tuft} reach={48} />
      <Herd items={planted.flowers} geometry={shapes.flower} material={mats.flower} reach={42} />
    </>
  )
}
