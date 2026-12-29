"use client"

import { useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"

import { butterflyFrame, nearestFlower, noButterfly } from "@/lib/butterfly"
import type { Vec3 } from "@/lib/camera"
import { FINISH, PALETTE } from "../palette"
import { world, worldStore } from "../store"
import { biomeWeights } from "../terrain"
import type { ToyProps } from "./index"

/** Slower than this is standing still. */
const STILL = 0.05
/** The top of the helmet, a little off its middle, in the head's own space (character.tsx). */
const PERCH: Vec3 = [-0.08, 0.6, 0.14]
const SIZE = 1.9
const BODY = "#3b2f3a"

/** One side's wings, flat: out from the body and forward along it. Each is a fan from its root, dark at the tips. */
const WINGS: { root: [number, number]; rim: [number, number, tip?: boolean][] }[] = [
  { root: [0.012, 0.04], rim: [[0.07, 0.17], [0.2, 0.25, true], [0.29, 0.21, true], [0.27, 0.08], [0.13, 0]] },
  { root: [0.012, 0], rim: [[0.15, 0], [0.22, -0.07], [0.19, -0.18, true], [0.1, -0.2], [0.03, -0.1]] },
]

/** Body, feelers and four wings in one geometry of 26 triangles. `flap` lifts the wings and `paint` colours them. */
function butterflyShape() {
  const at: number[] = []
  const color: THREE.Color[] = []
  /** Which way out each wing corner lies, 0 for the body, and how far along it is dark. */
  const wing: { side: number; out: number; along: number; tip: boolean; index: number }[] = []
  const add = (x: number, y: number, z: number, c = BODY) => {
    at.push(x, y, z)
    color.push(new THREE.Color(c))
  }
  const [nose, tail] = [[0, 0.01, 0.14], [0, 0, -0.16]] as const
  const waist = [[0.026, 0, 0.03], [0, 0.03, 0.03], [-0.026, 0, 0.03], [0, -0.026, 0.03]] as const
  waist.forEach((a, i) => {
    const b = waist[(i + 1) % 4]
    for (const p of [nose, a, b, tail, b, a]) add(p[0], p[1], p[2])
  })
  for (const s of [1, -1]) for (const p of [[0, 0.01, 0.12], [0.006 * s, 0.012, 0.12], [0.07 * s, 0.08, 0.22]]) add(p[0], p[1], p[2])
  for (const side of [1, -1])
    for (const { root, rim } of WINGS)
      for (let i = 0; i + 1 < rim.length; i++)
        for (const [out, along, tip = false] of [[...root] as [number, number], rim[i], rim[i + 1]] as [number, number, boolean?][]) {
          wing.push({ side, out, along, tip, index: at.length / 3 })
          add(out * side, 0, along)
        }
  const g = new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(at, 3)
  const colors = new THREE.Float32BufferAttribute(color.flatMap((c) => [c.r, c.g, c.b]), 3)
  g.setAttribute("position", position)
  g.setAttribute("color", colors)
  g.computeVertexNormals()
  const [main, dark] = [new THREE.Color(), new THREE.Color()]
  return {
    g,
    flap(raised: number) {
      const [c, s] = [Math.cos(raised), Math.sin(raised)]
      for (const w of wing) position.setXYZ(w.index, w.out * w.side * c, w.out * s, w.along)
      position.needsUpdate = true
      g.computeVertexNormals()
    },
    paint(flower: string) {
      main.set(flower)
      dark.set(flower).lerp(new THREE.Color(PALETTE.visor), 0.78)
      for (const w of wing) (w.tip ? dark : main).toArray(colors.array, w.index * 3)
      colors.needsUpdate = true
    },
  }
}

/** Stand still near flowers and one lands on your helmet. The rules are in lib/butterfly.ts. */
export default function Butterfly({ flowers }: ToyProps) {
  const mesh = useRef<THREE.Mesh>(null)
  const scene = useThree((s) => s.scene)
  const shape = useMemo(() => butterflyShape(), [])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...FINISH.foliage, emissive: "#ffffff", emissiveIntensity: 0.12 }), [])
  const state = useRef({ b: noButterfly(), at: new THREE.Vector3(), way: new THREE.Vector3() })

  useFrame((_, delta) => {
    const m = mesh.current
    const head = scene.getObjectByName("explorer-head")
    if (!m || !head) return
    const s = state.current
    const [x, z] = world.pos
    const { open, toy } = worldStore.get()
    const still =
      world.speed < STILL && !world.target && world.stick.speed === 0 && world.height === 0 && world.wet === 0 && !open && !toy && !world.pendingOpen && biomeWeights(x, z).mesa < 0.5
    // The head has already moved this frame, but nothing has drawn it yet.
    head.updateWorldMatrix(true, false)
    head.localToWorld(s.at.set(...PERCH))
    head.getWorldDirection(s.way)
    const before = s.b.color
    s.b = butterflyFrame(s.b, { still, perch: s.at.toArray(), facing: Math.atan2(s.way.x, s.way.z) }, () => nearestFlower(flowers, [x, z]), Math.min(delta, 1 / 12))
    const { b } = s
    m.visible = b.phase !== "away"
    if (!m.visible) return
    if (b.color !== before) shape.paint(b.color)
    shape.flap(b.wings)
    m.position.set(...b.pos)
    m.rotation.set(b.phase === "resting" ? 0.45 : -0.35, b.heading, 0, "YXZ")
    m.scale.setScalar(b.size * SIZE)
  })

  // Its corners move every frame, so three.js can't tell by itself whether it is in view.
  return <mesh ref={mesh} name="butterfly" geometry={shape.g} material={material} visible={false} frustumCulled={false} />
}
