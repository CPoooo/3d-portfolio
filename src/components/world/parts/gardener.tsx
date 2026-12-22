"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { SPOTS, type GardenerPose } from "@/lib/gardener"
import { FINISH, PALETTE } from "../palette"

/**
 * The gardener (spec 30): a flowerpot that got up and looked after the others.
 * One skeleton with a bone per moving part carries two meshes: the robot, which
 * casts a shadow, and its flowerbeds and water, which don't. The shed is a third.
 * That is 5 draw calls for everything. None of it knows about the world's store.
 */

/* ------------------------------------------------------------ building blocks */

type Vec3 = [number, number, number]
type Look = { at?: Vec3; turn?: Vec3; size?: number | Vec3; bone?: number; glow?: number; matte?: boolean }

/** One coloured piece, moved into place, tagged with the bone that carries it and its finish. */
function piece(geometry: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, bone = 0, glow = 0, matte = false }: Look = {}) {
  const scale = typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size)
  geometry.applyMatrix4(
    new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), scale)
  )
  geometry.deleteAttribute("uv")
  const n = geometry.attributes.position.count
  const c = new THREE.Color(color)
  const fill = (size: number, ...values: number[]) =>
    new THREE.Float32BufferAttribute(Array.from({ length: n * size }, (_, i) => values[i % size]), size)
  geometry.setAttribute("color", fill(3, c.r, c.g, c.b))
  geometry.setAttribute("finish", fill(2, glow, matte ? 1 : 0))
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : bone)), 4))
  geometry.setAttribute("skinWeight", fill(4, 1, 0, 0, 0))
  return geometry
}

const ball = (r = 1, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h)
const tube = (top: number, bottom: number, height: number, sides = 10) => new THREE.CylinderGeometry(top, bottom, height, sides)
const pill = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 2, 6)
/** A shallow round lens facing +z. */
const lens = (r: number, depth: number, sides = 16) =>
  new THREE.SphereGeometry(r, sides, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, depth / r)
const turned = (profile: [number, number][], sides = 16) =>
  new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides)

function merged(pieces: THREE.BufferGeometry[]) {
  const geometry = mergeGeometries(pieces)
  pieces.forEach((p) => p.dispose())
  return geometry
}

/** Toy plastic in each piece's own colour. Glowing pieces add their colour as light; matte ones lose the shine. */
function paint() {
  const material = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...FINISH.plastic })
  const after = (source: string, chunk: string, code: string) => source.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`)
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = after(shader.vertexShader, "common", "attribute vec2 finish;\nvarying vec2 vFinish;")
    shader.vertexShader = after(shader.vertexShader, "begin_vertex", "vFinish = finish;")
    let fragment = after(shader.fragmentShader, "common", "varying vec2 vFinish;")
    fragment = after(fragment, "roughnessmap_fragment", `roughnessFactor = mix(roughnessFactor, ${FINISH.ground.roughness}, vFinish.y);`)
    fragment = after(fragment, "lights_physical_fragment", "material.clearcoat *= 1.0 - vFinish.y;")
    shader.fragmentShader = after(fragment, "emissivemap_fragment", "totalEmissiveRadiance += diffuseColor.rgb * vFinish.x;")
  }
  material.customProgramCacheKey = () => "gardener"
  return material
}

/* ------------------------------------------------------------ the robot */

const DROPS = 12
/** One bone per moving part. Beds and plants have one per spot. */
const BONES = ["root", "body", "head", "eye", "shut", "hat", "leafL", "leafR", "arm", "can", "wave", "footL", "footR"] as const
type BoneName = (typeof BONES)[number]
const BED = BONES.length
const PLANT = BED + SPOTS.length
const DROP = PLANT + SPOTS.length
const bone = (name: BoneName) => BONES.indexOf(name)

/** The robot is modelled about 1.3 units tall, then scaled: up to the explorer's chest. */
const SCALE = 1.12
/** How far the body drops when it sits, so the pot rests on the grass. */
const SIT_DROP = 0.13
const HEAD_AT: Vec3 = [0, 0.74, 0]
const SHOULDER: Vec3 = [0.35, 0.46, 0.12]
const HAND = 0.38
const EYE_AT: Vec3 = [0, 0.2, 0.345]
/** Where its two leaves meet, just above the hat's crown. */
const SPROUT_AT: Vec3 = [0, 0.7, -0.05]
const HAT_AT: Vec3 = [0, 0.37, -0.03]
/** Worn on the back of the head, so the camera above still sees its eye. Asleep, it slips down over it. */
const HAT_TILT = { worn: -0.27, asleep: 0.12 } as const
/** Where the water leaves the can, from the can's handle. */
const ROSE = new THREE.Vector3(0, -0.06, 0.45)

const POT: [number, number][] = [
  [0.1, 0], [0.21, 0.005], [0.26, 0.05], [0.33, 0.2], [0.36, 0.38], [0.355, 0.52],
]

/** A straw hat with a blue ribbon and a daisy tucked in it. The underside is lit a little, or the grass turns it green. */
function hatPieces(on: (name: BoneName, look?: Look) => Look) {
  const straw: Look = { matte: true, glow: 0.22 }
  // One line from under the brim, around its edge and up over the crown.
  const shape: [number, number][] = [
    [0.27, -0.02], [0.49, -0.008], [0.49, 0.022], [0.295, 0.015], [0.285, 0.13], [0.24, 0.215], [0.15, 0.25], [0, 0.262],
  ]
  return [
    piece(turned(shape), PALETTE.coast, on("hat", straw)),
    piece(turned([[0.475, -0.022], [0.515, 0.003], [0.475, 0.034]]), PALETTE.wetSand, on("hat", straw)),
    piece(turned([[0.303, 0.015], [0.298, 0.105]]), PALETTE.skyTop, on("hat")),
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2
      return piece(ball(0.04, 5, 3), PALETTE.white, on("hat", { at: [0.17 + Math.sin(a) * 0.052, 0.075 + Math.cos(a) * 0.052, 0.262 - Math.sin(a) * 0.03], size: [1, 1, 0.6], glow: 0.15 }))
    }),
    piece(ball(0.03, 6, 4), PALETTE.accent, on("hat", { at: [0.18, 0.075, 0.282] })),
  ]
}

function robotPieces() {
  const on = (name: BoneName, look: Look = {}): Look => ({ ...look, bone: bone(name) })
  const leaf = (name: BoneName, side: number) => [
    piece(ball(1, 9, 5), side > 0 ? PALETTE.leafLight : PALETTE.leaf, on(name, { at: [side * 0.17, 0.03, 0], size: [0.18, 0.035, 0.1], turn: [0, 0, side * 0.12] })),
  ]
  return [
    // The pot it lives in, its thick rim, and the soil its head sits in.
    piece(turned(POT), PALETTE.accent, on("body")),
    piece(turned([[0.35, 0.5], [0.42, 0.52], [0.435, 0.56], [0.43, 0.64], [0.385, 0.675], [0.335, 0.62]], 18), PALETTE.mesaCap, on("body")),
    piece(tube(0.34, 0.34, 0.02, 12), PALETTE.bark, on("body", { at: [0, 0.63, 0], matte: true })),
    // A daisy badge.
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2
      return piece(ball(0.045, 6, 3), PALETTE.white, on("body", { at: [Math.sin(a) * 0.058, 0.3 + Math.cos(a) * 0.058, 0.342], size: [1, 1, 0.5], glow: 0.15 }))
    }),
    piece(ball(0.036, 7, 4), PALETTE.sunDisc, on("body", { at: [0, 0.3, 0.358], size: [1, 1, 0.6] })),

    // Head: a cream dome with a dark face.
    piece(new THREE.SphereGeometry(0.35, 18, 8, 0, Math.PI * 2, 0.45, Math.PI - 0.45), PALETTE.suit, on("head", { at: [0, 0.19, 0], size: [1, 0.92, 1], glow: 0.12 })),
    piece(new THREE.SphereGeometry(0.357, 18, 3, 0, Math.PI * 2, 0, 0.8), PALETTE.visor, on("head", { at: [0, 0.19, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.92] })),
    ...[-1, 1].map((side) =>
      piece(ball(0.05, 9, 4), PALETTE.mesaLight, on("head", { at: [side * 0.265, 0.1, 0.205], turn: [0, side * 0.9, 0], size: [1.15, 0.8, 0.35], glow: 0.2, matte: true }))
    ),
    // The stalk its two leaves grow from, up through its hat.
    piece(tube(0.022, 0.032, 0.2, 7), PALETTE.leaf, on("head", { at: [0, 0.61, SPROUT_AT[2]] })),
    ...hatPieces(on),
    ...leaf("leafL", 1),
    ...leaf("leafR", -1),

    // One round eye like a lamp, wide open, with a glint.
    piece(lens(0.165, 0.05), PALETTE.accent, on("eye", { glow: 0.45 })),
    piece(lens(0.137, 0.045), PALETTE.sunDisc, on("eye", { at: [0, 0, 0.02], glow: 0.9 })),
    piece(lens(0.08, 0.02, 14), PALETTE.visor, on("eye", { at: [0, 0, 0.056] })),
    piece(lens(0.03, 0.012, 9), PALETTE.white, on("eye", { at: [0.03, 0.034, 0.069], glow: 1 })),
    piece(lens(0.015, 0.012, 7), PALETTE.white, on("eye", { at: [-0.032, -0.03, 0.069], glow: 1 })),
    // The same eye shut: an arc that curves up when it's happy, and hangs down when it's asleep.
    piece(new THREE.TorusGeometry(0.115, 0.027, 4, 9, Math.PI), PALETTE.sunDisc, on("shut", { at: [0, -0.04, 0], glow: 0.9 })),

    // The arm that carries the can, and the one that waves.
    ...(["arm", "wave"] as const).flatMap((name) => [
      piece(pill(0.055, HAND - 0.08), PALETTE.suit, on(name, { at: [0, -HAND / 2, 0] })),
      piece(ball(0.088, 8, 5), PALETTE.mesaCap, on(name, { at: [0, -HAND, 0] })),
    ]),

    // The can hangs from its handle.
    piece(new THREE.TorusGeometry(0.105, 0.024, 5, 8, Math.PI), PALETTE.skyTop, on("can", { at: [0, -0.1, 0], turn: [0, Math.PI / 2, 0] })),
    piece(tube(0.15, 0.17, 0.2, 13), PALETTE.seaShallow, on("can", { at: [0, -0.2, 0] })),
    piece(tube(0.155, 0.155, 0.035, 13), PALETTE.skyTop, on("can", { at: [0, -0.1, 0] })),
    piece(tube(0.026, 0.045, 0.34, 7), PALETTE.seaShallow, on("can", { at: [0, -0.175, 0.27], turn: [0.95, 0, 0] })),
    piece(tube(0.085, 0.03, 0.07, 9), PALETTE.skyTop, on("can", { at: [0, -0.08, 0.41], turn: [0.95, 0, 0] })),

    ...(["footL", "footR"] as const).map((name) => piece(ball(0.13, 11, 6), PALETTE.visor, on(name, { at: [0, 0.085, 0.035], size: [1, 0.72, 1.3] }))),
  ]
}

/** What grows in each bed: petals and heart. Blue at the last one, where the orange robot stands behind it in the first view. */
const BLOOMS = [
  [PALETTE.white, PALETTE.accent],
  [PALETTE.mesaCap, PALETTE.mesa],
  [PALETTE.accent, PALETTE.sunDisc],
  [PALETTE.white, PALETTE.accent],
  [PALETTE.skyMid, PALETTE.sunDisc],
] as const

function bedPieces(spot: number) {
  const [petal, heart] = BLOOMS[spot]
  const ground: Look = { bone: BED + spot }
  const plant: Look = { bone: PLANT + spot }
  const stalk = (x: number, z: number, h: number) => piece(new THREE.CylinderGeometry(0.02, 0.026, h, 5, 1, true), PALETTE.leaf, { ...plant, at: [x, h / 2, z] })
  const petals = 5
  return [
    piece(new THREE.SphereGeometry(0.4, 12, 2, 0, Math.PI * 2, 0, Math.PI / 2), PALETTE.bark, { ...ground, size: [1, 0.2, 1], matte: true }),
    // One proud flower, facing up and out, and two buds.
    stalk(0, 0, 0.44),
    ...Array.from({ length: petals }, (_, i) => {
      const a = (i / petals) * Math.PI * 2
      const across = Math.cos(a) * 0.125
      return piece(ball(0.098, 6, 3), petal, { ...plant, at: [Math.sin(a) * 0.125, 0.48 + across * 0.55, 0.03 - across * 0.83], size: [1, 0.62, 0.9], turn: [0.58, 0, 0], glow: 0.15 })
    }),
    piece(ball(0.075, 7, 4), heart, { ...plant, at: [0, 0.505, 0.045] }),
    ...[-1, 1].flatMap((s) => [
      piece(ball(0.13, 5, 3), PALETTE.leafLight, { ...plant, at: [s * 0.11, 0.14, 0], size: [1, 0.18, 0.5], turn: [0, 0, s * 0.5] }),
      stalk(s * 0.21, 0.08 * s, s > 0 ? 0.27 : 0.2),
      piece(ball(0.085, 6, 4), petal, { ...plant, at: [s * 0.21, s > 0 ? 0.31 : 0.24, 0.08 * s], glow: 0.15 }),
    ]),
  ]
}

/** Robot, beds and water, and the bones that move them. Every piece is modelled at its bone's origin, so the rest pose is the identity. */
export function buildGardener() {
  const material = paint()
  const robot = new THREE.SkinnedMesh(merged(robotPieces()), material)
  const garden = new THREE.SkinnedMesh(
    merged([
      ...SPOTS.flatMap((_, i) => bedPieces(i)),
      ...Array.from({ length: DROPS }, (_, i) => piece(ball(0.036, 5, 3), PALETTE.seaShallow, { bone: DROP + i, size: [1, 1.5, 1], glow: 0.35 })),
    ]),
    material
  )
  const bones = Array.from({ length: DROP + DROPS }, () => new THREE.Bone())
  const parts = Object.fromEntries(BONES.map((name, i) => [name, bones[i]])) as Record<BoneName, THREE.Bone>

  robot.add(parts.root, ...bones.slice(BED))
  parts.root.add(parts.body, parts.footL, parts.footR)
  parts.body.add(parts.head, parts.arm, parts.wave)
  parts.head.add(parts.eye, parts.shut, parts.hat, parts.leafL, parts.leafR)
  parts.arm.add(parts.can)
  parts.root.scale.setScalar(SCALE)
  parts.head.position.set(...HEAD_AT)
  parts.eye.position.set(...EYE_AT)
  parts.shut.position.set(EYE_AT[0], EYE_AT[1], EYE_AT[2] + 0.015)
  parts.leafL.position.set(...SPROUT_AT)
  parts.leafR.position.set(...SPROUT_AT)
  parts.arm.position.set(-SHOULDER[0], SHOULDER[1], SHOULDER[2])
  parts.wave.position.set(...SHOULDER)
  parts.can.position.set(0, -HAND, 0)

  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()))
  robot.castShadow = true
  garden.receiveShadow = true
  // Round the whole garden, so both are skipped when it's out of view. Bones move inside it.
  const [cx, cz] = SPOTS.reduce(([x, z], { bed }) => [x + bed[0] / SPOTS.length, z + bed[1] / SPOTS.length], [0, 0])
  for (const mesh of [robot, garden]) {
    mesh.bind(skeleton, new THREE.Matrix4())
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 0.5, cz), 6.5)
    // Taps land on the simple shape around the robot instead: testing every triangle of moving bones is slow.
    mesh.raycast = () => {}
  }

  return {
    robot,
    garden,
    parts,
    beds: bones.slice(BED, PLANT),
    plants: bones.slice(PLANT, DROP),
    drops: bones.slice(DROP),
    dispose() {
      robot.geometry.dispose()
      garden.geometry.dispose()
      material.dispose()
      skeleton.dispose()
    },
  }
}

export type GardenerRig = ReturnType<typeof buildGardener>

const rose = new THREE.Vector3()
/** Too small to see. A scale of exactly 0 would break the normals. */
const HIDDEN = 0.001
/** Seconds a drop falls, and how fast it leaves the can. */
const FALL = 0.36
const SPLASH = 0.75

/** Put every bone where the pose says. Reuses what it has: nothing is made here. */
export function applyPose({ parts, beds, plants, drops }: GardenerRig, p: GardenerPose, groundAt: (x: number, z: number) => number) {
  const [x, z] = p.position
  const lift = Math.sin(p.stride)
  const standing = 1 - p.sit
  const breath = Math.sin(p.time * 2.2) * 0.012

  parts.root.position.set(x, groundAt(x, z) + p.hop, z)
  parts.root.rotation.y = p.heading

  const { body, head, eye, shut, hat, leafL, leafR, arm, can, wave, footL, footR } = parts
  body.position.y = 0.13 - p.sit * SIT_DROP + Math.abs(lift) * 0.035 * p.stepping
  body.rotation.set(p.pitch - p.sit * 0.1, 0, p.roll)
  body.scale.set(1 - breath, 1 + breath, 1 - breath)
  footL.position.set(0.16, Math.max(0, lift) * 0.11 * p.stepping, Math.cos(p.stride) * 0.12 * p.stepping + p.sit * 0.3)
  footR.position.set(-0.16, Math.max(0, -lift) * 0.11 * p.stepping, -Math.cos(p.stride) * 0.12 * p.stepping + p.sit * 0.3)
  // Sitting, it shows you its soles.
  footL.rotation.x = footR.rotation.x = -p.sit * 0.7

  head.rotation.set(p.nod, p.turn, p.tilt, "YXZ")
  const closed = Math.abs(p.smile)
  const open = p.eye * (1 - Math.min(1, closed * 1.5))
  eye.scale.set(open > 0.02 ? 1 : HIDDEN, Math.max(HIDDEN, open), 1)
  shut.scale.setScalar(Math.max(HIDDEN, Math.min(1, closed * 3 - 1.6)))
  shut.rotation.z = p.smile < 0 ? Math.PI : 0
  // The hat jumps when it does, a moment longer in the air than its head.
  const asleep = Math.max(0, -p.smile)
  hat.position.set(HAT_AT[0], HAT_AT[1] + p.hop * 0.5, HAT_AT[2] + asleep * 0.05)
  hat.rotation.set(HAT_TILT.worn + (HAT_TILT.asleep - HAT_TILT.worn) * asleep, 0, 0.07 - p.roll * 0.5)
  const flutter = Math.sin(p.time * 3.1) * 0.05 + lift * 0.1 * p.stepping
  leafL.rotation.z = 0.25 + p.leaves * 0.6 + flutter
  leafR.rotation.z = -0.25 - p.leaves * 0.6 + flutter

  // The can stays level under the hand until it's time to tip it.
  const raise = -0.8 - p.reach * 1.1
  arm.rotation.set(raise, 0, -0.42 + p.reach * 0.98 + p.sit * 0.1)
  can.rotation.set(-raise - p.pitch + p.reach * 0.66 + lift * 0.12 * p.stepping, 0, -arm.rotation.z - p.roll)
  // Sat down, the can stands on the grass beside it.
  can.position.y = -HAND + p.sit * 0.07
  wave.rotation.set(-0.15 + lift * 0.4 * p.stepping * standing, 0, 0.32 + p.wave * (2.3 + Math.sin(p.time * 11) * 0.3))

  beds.forEach((b, i) => {
    const [bx, bz] = SPOTS[i].bed
    const up = p.flowers[i]
    const facing = Math.atan2(SPOTS[i].stand[0] - bx, SPOTS[i].stand[1] - bz)
    b.position.set(bx, groundAt(bx, bz), bz)
    plants[i].position.copy(b.position)
    // Thirsty flowers hang to one side; watered ones stand up and look at whoever did it.
    plants[i].rotation.set(0, facing, (1 - up) * 0.75 + Math.sin(p.time * 1.7 + i) * 0.035)
    plants[i].scale.setScalar(0.72 + 0.33 * up)
  })

  const pouring = p.pour > 0.01
  if (pouring) {
    can.updateWorldMatrix(true, false)
    rose.copy(ROSE).applyMatrix4(can.matrixWorld)
  }
  drops.forEach((d, i) => {
    const t = ((p.time / FALL + i / DROPS) % 1) * FALL
    d.scale.setScalar(pouring ? p.pour : HIDDEN)
    if (!pouring) return
    const spread = ((i * 0.618) % 1) - 0.5
    d.position.set(
      rose.x + (Math.sin(p.heading) * SPLASH + Math.cos(p.heading) * spread * 0.5) * t,
      Math.max(groundAt(rose.x, rose.z) + 0.05, rose.y - 4.4 * t * t),
      rose.z + (Math.cos(p.heading) * SPLASH - Math.sin(p.heading) * spread * 0.5) * t
    )
  })
}

export type GardenerProps = {
  /** This frame's pose, from gardenerPose. Its owner replaces it every frame. */
  pose: { readonly current: GardenerPose }
  /** Height of the island at a point. */
  groundAt: (x: number, z: number) => number
  onClick?: (e: ThreeEvent<MouseEvent>) => void
}

/** The robot, its five beds and its water, in the island's own coordinates. */
export function Gardener({ pose, groundAt, onClick }: GardenerProps) {
  const rig = useMemo(() => buildGardener(), [])
  const touch = useRef<THREE.Mesh>(null)
  useEffect(() => () => rig.dispose(), [rig])
  useFrame(() => {
    const p = pose.current
    applyPose(rig, p, groundAt)
    touch.current?.position.set(p.position[0], groundAt(...p.position) + 0.75, p.position[1])
  })
  return (
    <>
      <primitive object={rig.robot} />
      <primitive object={rig.garden} />
      {/* A generous shape to tap, never drawn. */}
      <mesh
        ref={touch}
        visible={false}
        onClick={onClick}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <capsuleGeometry args={[0.6, 0.6, 2, 8]} />
      </mesh>
    </>
  )
}

/* ------------------------------------------------------------ the shed */

const SHED_TURNED: [number, number][] = [
  [0.95, 0.38], [0.88, 0.8], [0.76, 1.3], [0.7, 1.44], [0.58, 1.5], [0.1, 1.5],
]

export function buildShed() {
  const arch = (r: number, h: number, depth: number) => {
    const s = new THREE.Shape()
    s.moveTo(-r, 0)
    s.lineTo(-r, h)
    s.absarc(0, h, r, Math.PI, 0, true)
    s.lineTo(r, 0)
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 6 })
  }
  // Extruded shapes have no index, so every piece drops its own before they merge.
  const loose = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)
  const petals = 5
  return merged([
    // A big flowerpot turned over, with a door, and a light left on behind its round window.
    piece(loose(turned(SHED_TURNED, 20)), PALETTE.mesa),
    piece(loose(turned([[1.05, 0], [1.075, 0.06], [1.075, 0.32], [1.04, 0.39], [0.93, 0.42]], 20)), PALETTE.mesaLight),
    piece(arch(0.44, 0.6, 0.3), PALETTE.mesaCap, { at: [0, 0, 0.76] }),
    piece(arch(0.33, 0.58, 0.3), PALETTE.bark, { at: [0, 0, 0.8] }),
    piece(loose(ball(0.17, 12, 4)), PALETTE.sunDisc, { at: [0, 0.62, 1.12], size: [1, 1, 0.2], glow: 0.5 }),
    piece(loose(ball(0.045, 6, 4)), PALETTE.mesaCap, { at: [0.22, 0.34, 1.14] }),
    // Its own flower, out through the hole in the top.
    piece(loose(tube(0.035, 0.045, 0.5, 7)), PALETTE.leaf, { at: [0, 1.72, 0] }),
    ...[-1, 1].map((s) => piece(loose(ball(0.2, 7, 4)), PALETTE.leafLight, { at: [s * 0.17, 1.66, 0], size: [1, 0.18, 0.55], turn: [0, 0, s * 0.45] })),
    ...Array.from({ length: petals }, (_, i) => {
      const a = (i / petals) * Math.PI * 2
      return piece(loose(ball(0.16, 6, 4)), PALETTE.white, { at: [Math.sin(a) * 0.2, 2.06 + Math.cos(a) * 0.2, 0.05], size: [1, 1, 0.55], glow: 0.15 })
    }),
    piece(loose(ball(0.12, 7, 4)), PALETTE.accent, { at: [0, 2.06, 0.1], size: [1, 1, 0.7] }),
  ])
}

/** Its shed, built facing +z like every landmark. */
export function GardenShed() {
  const { geometry, material } = useMemo(() => ({ geometry: buildShed(), material: paint() }), [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />
}
