"use client"

import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { TOYS, type ToySpot } from "@/content/toys"
import { ANTS, colonyFrame, newColony, type Trail } from "@/lib/ants"
import { besideToy } from "@/lib/toys"
import { dist, type Vec2 } from "@/lib/walk"
import { FINISH } from "../palette"
import { fuse, paintedPlastic, type Piece } from "../parts/toy-kit"
import { world } from "../store"
import { heightAt } from "../terrain"
import { useGrowIn } from "./grow-in"
import type { ToyProps } from "./index"

/** The mound: how wide and how tall, and how far it sits into the ground so its edge never floats on a slope. */
const MOUND = { radius: 0.5, height: 0.24, sink: 0.05 }
const EARTH = ["#a8764b", "#8f6140", "#c08c5c"]
const DOOR = "#26170f"
const ANT = "#3b1d14"
const CRUMB = "#cf8a3f"
/** Farther than this and nobody is there to watch: the ants stand where they are. */
const WATCHED = 25

/** Where the scouts look when there are no crumbs: the cart's foot, or beside the hill if the cart has gone elsewhere. */
function sniffSpot(hill: Vec2): Vec2 {
  const cart = (TOYS as readonly ToySpot[]).find((t) => t.id === "soft-serve")
  return cart ? besideToy(cart, [0, 1.3]) : [hill[0] + 1.6, hill[1]]
}

/** A low, lumpy dome of dug earth, darker in its folds, with a dark door at the top. One shape. */
function moundShape() {
  const dome = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed()
  const p = dome.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    // The same lumps at the same place on every triangle that shares it, so the dome stays whole.
    const lump = 1 + Math.sin(x * 9.1 + z * 4.3) * Math.cos(z * 7.7 - x * 2.9) * 0.07 * Math.min(1, y * 3 + 0.2)
    p.setXYZ(i, x * MOUND.radius * lump, y * MOUND.height * lump - MOUND.sink, z * MOUND.radius * lump)
  }
  dome.computeVertexNormals()
  const pieces: Piece[] = [
    { shape: dome, color: EARTH[0] },
    { shape: new THREE.CircleGeometry(0.075, 12), color: DOOR, at: [0, MOUND.height - MOUND.sink + 0.004, 0], turn: [-Math.PI / 2, 0, 0] },
  ]
  // Three little heaps of dug-out grains round the door.
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3 + 0.4
    const r = 0.14
    const at = [Math.cos(a) * r, 0, Math.sin(a) * r] as const
    const y = MOUND.height * Math.sqrt(1 - (r / MOUND.radius) ** 2) - MOUND.sink
    pieces.push({ shape: new THREE.SphereGeometry(0.035, 5, 3), color: EARTH[1 + (i % 2)], at: [at[0], y, at[2]] })
  }
  return fuse(pieces)
}

/** One ant: three small beads, head, waist and a fat back end, in 24 triangles. Its colour comes from the instance. */
function antShape() {
  const bead = (r: number, long: number) => new THREE.OctahedronGeometry(r).scale(1, 0.8, long)
  return fuse([
    { shape: bead(0.03, 1.45), color: "#ffffff", at: [0, 0.03, -0.045] },
    { shape: bead(0.016, 1.5), color: "#d9c6be", at: [0, 0.026, 0.002] },
    { shape: bead(0.022, 1.1), color: "#e8d6cc", at: [0, 0.03, 0.04] },
  ])
}

/** How high the mound stands this far from its middle, over the hill's foot. */
const moundAt = (r: number) => (r < MOUND.radius ? MOUND.height * Math.sqrt(1 - (r / MOUND.radius) ** 2) - MOUND.sink : -Infinity)

/**
 * An anthill, and a line of ants between it and the soft-serve cart's crumbs that parts round the explorer's feet
 * and closes up behind them. The walking is lib/ants.ts. Every ant, and every crumb one carries, is one instance:
 * the whole line is one drawing.
 */
export default function Anthill({ toy, pads }: ToyProps & { toy: ToySpot }) {
  const grow = useGrowIn<THREE.Group>()
  const ants = useRef<THREE.InstancedMesh>(null)
  const shapes = useMemo(() => ({ mound: moundShape(), ant: antShape() }), [])
  const materials = useMemo(() => ({ earth: new THREE.MeshStandardMaterial({ vertexColors: true, ...FINISH.ground }), ant: paintedPlastic() }), [])
  const foot = heightAt(...toy.position, pads)
  const sniff = useMemo(() => sniffSpot(toy.position), [toy.position])
  const state = useMemo(
    () => ({
      colony: newColony(),
      trail: { door: toy.position, crumbs: [], sniff } as Trail,
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(0, 0, 0, "YXZ"),
      at: new THREE.Vector3(),
      size: new THREE.Vector3(),
      none: new THREE.Matrix4().makeScale(0, 0, 0),
    }),
    [toy.position, sniff]
  )

  // The cart's crumbs, read where the cart keeps them. It is its own download, and nearly always here first;
  // until it is, or if it never comes, there is nothing to fetch and only the scouts come out.
  useEffect(() => {
    let live = true
    import("./soft-serve").then(
      (cart) => live && (state.trail.crumbs = cart.crumbs),
      () => {}
    )
    return () => void (live = false)
  }, [state])

  useLayoutEffect(() => {
    const mesh = ants.current
    if (!mesh) return
    const c = new THREE.Color()
    for (let i = 0; i < ANTS * 2; i++) mesh.setColorAt(i, c.set(i < ANTS ? ANT : CRUMB))
    // The line never reaches past the cart's foot, so three.js can skip it when it is out of view.
    const [hx, hz] = toy.position
    const middle = new THREE.Vector3((sniff[0] - hx) / 2, 0.2, (sniff[1] - hz) / 2)
    mesh.boundingSphere = new THREE.Sphere(middle, dist(sniff, toy.position) / 2 + 2)
    for (let i = 0; i < ANTS * 2; i++) mesh.setMatrixAt(i, state.none)
  }, [toy.position, sniff, state])

  useFrame((_, delta) => {
    const mesh = ants.current
    if (!mesh) return
    const s = state
    const dt = Math.min(delta, 1 / 20)
    if (dist(world.pos, toy.position) > WATCHED) return
    const feet = world.height > 0.3 ? null : { pos: world.pos, speed: world.speed }
    colonyFrame(s.colony, s.trail, feet, dt)
    const [hx, hz] = toy.position
    s.colony.ants.forEach((a, i) => {
      if (a.home) {
        mesh.setMatrixAt(i, s.none)
        mesh.setMatrixAt(ANTS + i, s.none)
        return
      }
      const [x, z] = a.pos
      const y = Math.max(heightAt(x, z, pads) - foot + 0.01, moundAt(Math.hypot(x - hx, z - hz)))
      // A scurry: the body rocks from side to side as the legs go, and stands still when it does.
      const going = a.wait === 0 ? 1 : 0.15
      s.e.set(0, a.heading, Math.sin(s.colony.time * 38 + a.phase) * 0.14 * going)
      s.q.setFromEuler(s.e)
      mesh.setMatrixAt(i, s.m.compose(s.at.set(x - hx, y, z - hz), s.q, s.size.set(1, 1, 1)))
      if (!a.carrying) return mesh.setMatrixAt(ANTS + i, s.none)
      // The crumb, held up in front of the head: the same three beads, squashed into a lump.
      const [fx, fz] = [Math.sin(a.heading) * 0.07, Math.cos(a.heading) * 0.07]
      mesh.setMatrixAt(ANTS + i, s.m.compose(s.at.set(x - hx + fx, y + 0.035, z - hz + fz), s.q, s.size.set(1.3, 1.6, 0.38)))
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={grow} position={[toy.position[0], foot, toy.position[1]]} scale={0.001}>
      <mesh name="anthill" geometry={shapes.mound} material={materials.earth} receiveShadow />
      <instancedMesh ref={ants} name="ants" args={[shapes.ant, materials.ant, ANTS * 2]} />
    </group>
  )
}
