"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import type { ToySpot } from "@/content/toys"
import { shotFor } from "@/lib/camera"
import { CONE, emptyCone, isFull, NOZZLE, pour } from "@/lib/soft-serve"
import { besideToy } from "@/lib/toys"
import { damp } from "@/lib/walk"
import { box, fuse, paintedPlastic, type Piece, type Vec3 } from "../parts/toy-kit"
import { worldStore } from "../store"
import { heightAt } from "../terrain"
import type { ToyProps } from "./index"
import { lever, resetLever } from "./lever"
import { COUNTER, stall } from "./stall"
import { swirlMesh } from "./swirl"
import { useToy } from "./use-toy"

/** Where the middle of the cone's mouth is, from the cart's middle. In front of the counter, clear of the awning. */
const MOUTH: Vec3 = [0, 1.28, 0.9]
const STEEL = "#dfe5ee"
const DARK_STEEL = "#97a3b6"
const WAFFLE = ["#e8a95c", "#cf8a3f"]

/** The rope is drawn again at most this often while it pours, in seconds. */
const REDRAW = 1 / 30
/** A finished cone stands this long, then melts for this long. */
const STANDS = 120
const MELTS = 16
/** While a cone stands, a crumb falls at the counter's foot this often. The last few stay. */
const CRUMB_EVERY = 4
const CRUMBS = 8

/** Where the lens goes while someone pours, and what it looks at, from the cart's middle. An upright phone stands farther off and leaves room for the lever. */
const CLOSE_UP = {
  portrait: { from: [0.35, 2.75, 7.1], at: [0, 1.05, 0.9] },
  landscape: { from: [0.55, 2.5, 7.7], at: [0, 1.05, 0.9] },
} satisfies Record<string, { from: Vec3; at: Vec3 }>
const LEAN_IN = 4.5

const disc = (radius: number, depth: number, sides = 24) => new THREE.CylinderGeometry(radius, radius, depth, sides)

/** A wheel at the cart's side: a tyre, a hub and four spokes. */
function wheel(side: number): Piece[] {
  const at: Vec3 = [side * 1.1, 0.34, -0.05]
  const flat: Vec3 = [0, 0, Math.PI / 2]
  return [
    { shape: new THREE.TorusGeometry(0.33, 0.055, 8, 26), color: "#5b4636", at, turn: [0, Math.PI / 2, 0] },
    { shape: disc(0.09, 0.14, 14), color: "#ff9dbd", at, turn: flat },
    ...[0, 1].map((i): Piece => ({ shape: box(0.05, 0.6, 0.06, 0.02), color: "#fbfbf8", at, turn: [(i * Math.PI) / 2 + 0.4, 0, 0] })),
  ]
}

function cartShape() {
  return fuse([
    ...stall({ width: 2.2, awning: "pink" }),
    ...wheel(1),
    ...wheel(-1),
    // The machine, with a dial and two lamps.
    { shape: box(0.86, 0.86, 0.6, 0.12), color: STEEL, at: [0, COUNTER.top + 0.44, -0.1] },
    { shape: box(0.62, 0.22, 0.04, 0.02), color: "#2b3a55", at: [0, COUNTER.top + 0.66, 0.2] },
    { shape: disc(0.05, 0.03, 12), color: "#7be08a", at: [-0.18, COUNTER.top + 0.66, 0.23], turn: [Math.PI / 2, 0, 0] },
    { shape: disc(0.05, 0.03, 12), color: "#ffd34d", at: [0, COUNTER.top + 0.66, 0.23], turn: [Math.PI / 2, 0, 0] },
    { shape: disc(0.05, 0.03, 12), color: "#ff8a3d", at: [0.18, COUNTER.top + 0.66, 0.23], turn: [Math.PI / 2, 0, 0] },
    // Spare cones, upside down in a stack.
    ...[0, 1, 2].map((i): Piece => ({ shape: new THREE.ConeGeometry(0.17, 0.42, 16, 1, true), color: WAFFLE[i % 2], at: [0.78, COUNTER.top + 0.21 + i * 0.1, 0.12] })),
    // The mast the nozzle climbs, and the rail the cone slides along.
    { shape: box(0.13, NOZZLE.high + 0.75, 0.1, 0.03), color: DARK_STEEL, at: [0, MOUTH[1] + NOZZLE.high / 2 + 0.05, 0.62] },
    { shape: box(1.15, 0.09, 0.1, 0.03), color: DARK_STEEL, at: [0, COUNTER.top - 0.12, 0.58] },
  ])
}

/** The nozzle, its opening at the origin: a spout, a round tank, and the clasp that holds it to the mast. */
const nozzleShape = () =>
  fuse([
    { shape: new THREE.CylinderGeometry(0.15, 0.105, 0.16, 18), color: DARK_STEEL, at: [0, 0.08, 0] },
    { shape: box(0.42, 0.34, 0.36, 0.09), color: STEEL, at: [0, 0.33, 0] },
    { shape: box(0.2, 0.2, 0.3, 0.04), color: "#ff8a3d", at: [0, 0.33, -0.25] },
  ])

/** A waffle cone, the middle of its mouth at the origin, in the ring that carries it. */
function coneShape() {
  const [round, tall] = [18, 7]
  const cone = new THREE.ConeGeometry(CONE.mouth, CONE.depth, round, tall, true).toNonIndexed()
  cone.rotateX(Math.PI).translate(0, -CONE.depth / 2, 0)
  const holder = -0.3
  const g = fuse([
    { shape: cone, color: WAFFLE[0] },
    { shape: new THREE.TorusGeometry(CONE.mouth, 0.03, 8, 28), color: "#dc9a4c", turn: [Math.PI / 2, 0, 0] },
    { shape: new THREE.TorusGeometry(0.25, 0.035, 8, 24), color: DARK_STEEL, at: [0, holder, 0], turn: [Math.PI / 2, 0, 0] },
    { shape: box(0.12, 0.1, 0.2, 0.03), color: DARK_STEEL, at: [0, holder, -0.29] },
  ])
  // Every other diamond of the waffle is darker. The cone's triangles come first, two to a square.
  const dark = new THREE.Color(WAFFLE[1])
  for (let square = 0; square < round * tall; square++) {
    if ((Math.floor(square / round) + (square % round)) % 2) continue
    for (let v = square * 6; v < square * 6 + 6; v++) g.attributes.color.setXYZ(v, dark.r, dark.g, dark.b)
  }
  return g
}

/** Crumbs on the ground by the cart, newest last, in the island's own space. The ants will come for them. */
export const crumbs: Vec3[] = []

/**
 * The soft-serve cart: hold its lever and thick cream falls into a cone, and coils by itself (lib/soft-serve.ts).
 * The lens leans in for as long as someone pours. This frame runs after the camera rig's and only moves on from
 * where that put it, so letting go hands the old view back.
 */
export default function SoftServe({ toy, pads }: ToyProps & { toy: ToySpot }) {
  const taps = useToy(toy)
  const nozzle = useRef<THREE.Mesh>(null)
  const cone = useRef<THREE.Group>(null)
  const holder = useRef<THREE.Mesh>(null)
  const cream = useRef<THREE.Mesh>(null)
  const drip = useRef<THREE.Mesh>(null)
  const crumbMesh = useRef<THREE.InstancedMesh>(null)
  const shapes = useMemo(() => ({ cart: cartShape(), nozzle: nozzleShape(), cone: coneShape(), swirl: swirlMesh() }), [])
  const material = useMemo(() => paintedPlastic(), [])
  const y = heightAt(...toy.position, pads)
  const state = useRef({ swirl: emptyCone(), using: false, drawn: 0, moving: false, age: 0, crumbs: 0, lean: 0, wobble: 0, sway: 0 })
  const lens = useMemo(() => ({ from: new THREE.Vector3(), at: new THREE.Vector3(), view: new THREE.Matrix4(), turn: new THREE.Quaternion() }), [])

  useEffect(() => () => void (crumbs.length = 0), [])

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const s = state.current
    const using = worldStore.get().toy === toy.id
    const fresh = () => {
      s.swirl = emptyCone()
      s.age = 0
      s.moving = true
    }
    if (using && !s.using) {
      resetLever()
      if (s.swirl.laid.length) fresh()
    }
    if (!using) lever.held = false
    s.using = using

    // Pouring, and whatever is still in the air after it.
    const was = s.swirl.cone
    if (using || s.swirl.rope !== "none") {
      pour(s.swirl, lever, dt)
      if (s.swirl.rope !== "none") s.moving = true
      lever.full = isFull(s.swirl)
    }
    s.drawn += dt
    if (s.moving && (s.drawn >= REDRAW || s.swirl.rope === "none")) {
      shapes.swirl.draw(s.swirl)
      s.drawn = 0
      s.moving = false
    }

    // It is soft: it leans back when the cone slides, and swings a little after.
    const pull = dt > 0 ? (s.swirl.cone - was) / dt : 0
    s.sway += (-(pull * 14) - s.wobble * 160 - s.sway * 9) * dt
    s.wobble += s.sway * dt

    // A finished cone stands a while, melts, and makes room for a new one.
    const filled = s.swirl.laid.length > 0
    if (filled && !using) s.age += dt
    const melt = Math.max(0, (s.age - STANDS) / MELTS)
    if (melt >= 1) fresh()
    const gone = Math.max(0, Math.min(1, (melt - 0.8) / 0.2))
    if (cream.current) {
      cream.current.visible = filled || s.swirl.rope !== "none"
      cream.current.rotation.z = Math.max(-0.14, Math.min(0.14, s.wobble))
      cream.current.scale.set(1 + melt * 0.06, 1 - melt * 0.1, 1 + melt * 0.06).multiplyScalar(1 - gone)
    }
    if (drip.current) {
      drip.current.visible = melt > 0 && melt < 1
      // Down the front of the cone, slower as it goes.
      const down = Math.min(1, melt * 1.4) ** 0.7 * CONE.depth * 0.8
      drip.current.position.set(0.1, -down, CONE.mouth * (1 - down / CONE.depth) + 0.02)
      drip.current.scale.set(0.045, 0.08, 0.045).multiplyScalar(1 - gone)
    }

    if (nozzle.current) {
      nozzle.current.position.y = MOUTH[1] + s.swirl.nozzle
      // Too small to miss from afar, and a shadow costs a drawing each.
      nozzle.current.castShadow = using || filled
    }
    if (holder.current) holder.current.castShadow = using || filled
    if (cone.current) cone.current.position.x = MOUTH[0] + s.swirl.cone

    s.crumbs = filled ? s.crumbs + dt : 0
    if (s.crumbs >= CRUMB_EVERY && crumbMesh.current) {
      s.crumbs = 0
      const spread = Math.sin(s.age * 7.3 + s.swirl.laid.length)
      const [x, z] = besideToy(toy, [spread * 0.5, 1.15 + Math.abs(Math.cos(s.age * 3.1)) * 0.35])
      crumbs.push([x, heightAt(x, z, pads) + 0.03, z])
      if (crumbs.length > CRUMBS) crumbs.shift()
      const m = new THREE.Matrix4()
      crumbs.forEach(([cx, cy, cz], i) => crumbMesh.current!.setMatrixAt(i, m.makeRotationY(i * 2).setPosition(cx, cy, cz)))
      crumbMesh.current.count = crumbs.length
      crumbMesh.current.instanceMatrix.needsUpdate = true
    }

    // Lean in from where the camera rig put the lens this frame, and back out the same way.
    s.lean += ((using ? 1 : 0) - s.lean) * damp(LEAN_IN, dt)
    if (s.lean < 0.002) s.lean = 0
    if (!s.lean) return
    const shot = CLOSE_UP[shotFor(size.width, size.height)]
    const place = (v: THREE.Vector3, [right, up, out]: Vec3) => {
      const [x, z] = besideToy(toy, [right, out])
      return v.set(x, y + up, z)
    }
    lens.view.lookAt(place(lens.from, shot.from), place(lens.at, shot.at), camera.up)
    lens.turn.setFromRotationMatrix(lens.view)
    camera.position.lerp(lens.from, s.lean)
    camera.quaternion.slerp(lens.turn, s.lean)
    camera.updateMatrixWorld()
  })

  return (
    <>
      <group position={[toy.position[0], y, toy.position[1]]} rotation-y={toy.facing} {...taps}>
        <mesh name="soft-serve" geometry={shapes.cart} material={material} castShadow receiveShadow />
        <mesh ref={nozzle} geometry={shapes.nozzle} material={material} position={[MOUTH[0], MOUTH[1] + NOZZLE.rest, MOUTH[2]]} />
        <group ref={cone} position={MOUTH}>
          <mesh ref={holder} geometry={shapes.cone} material={material} />
          <mesh ref={cream} name="soft-serve-cream" geometry={shapes.swirl.g} material={material} castShadow />
          <mesh ref={drip} material={material} visible={false}>
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        </group>
      </group>
      <instancedMesh ref={crumbMesh} args={[undefined, undefined, CRUMBS]} count={0} frustumCulled={false}>
        <boxGeometry args={[0.07, 0.05, 0.06]} />
        <meshStandardMaterial color={WAFFLE[1]} roughness={0.9} />
      </instancedMesh>
    </>
  )
}
