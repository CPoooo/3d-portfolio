"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { shotFor } from "@/lib/camera"
import { clampZoom, damp } from "@/lib/walk"
import { ISLAND_RADIUS, type Place } from "@/lib/world"
import { landmarkBlockers } from "../blockers"
import { FINISH, LIGHT, PALETTE } from "../palette"
import { SKY_GLOW, skyGlowUniforms, skyLights, skyUniforms } from "../sky/live"
import { world, worldStore } from "../store"
import { SEA_LEVEL, shoreRadius, type Pad } from "../terrain"
import { floatOn, moorAt, readHelm, sail, TOP_SPEED, TURN_MAX } from "./boat"
import { foamGeometry, hullGeometry, sailGeometry } from "./card"
import { BOW, DECK, HALF_BEAM, MAST, SEAT, STERN } from "./hull"
import { hopShare, launch, MOORING_ANGLE, refreshOffer, sea, viewPos } from "./sail-store"
import { coastOf, SWELL_GLSL, SWELL_MAX, waterAt } from "./sea"
import { clampSeaTilt, followBoat, lookTo, seaPose } from "./sea-camera"
import { FOAM_COUNT, foamRadius, newWake, stepWake } from "./wake"

/** Longest frame the boat sails through, so coming back to the tab doesn't fling it across the sea. */
const MAX_FRAME = 1 / 10
/** Easing rates per second: stepping in or out, and pinch zoom (the same as on land). */
const EASE = { aboard: 2.6, zoom: 14 } as const
/** Below this the blend is finished. */
const SETTLED = 0.002

/**
 * The boat, the swell it sails on and the camera that goes with it. Mount it
 * before the Character, so the explorer is carried by this frame's boat.
 */
export function BoatLayer({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const landmarks = useMemo(() => landmarkBlockers(places), [places])
  const wake = useRef(newWake())
  const zoom = useRef(1)

  useEffect(() => {
    const island = coastOf(0, 0, (a) => shoreRadius(a, pads))
    launch(moorAt(island, MOORING_ANGLE), [island])
  }, [pads])

  useFrame((state, delta) => {
    const dt = Math.min(delta, MAX_FRAME)
    const { boat, water } = sea
    if (!water.coasts.length) return

    const goal = sea.aboard ? 1 : 0
    sea.blend += (goal - sea.blend) * damp(EASE.aboard, dt)
    if (Math.abs(goal - sea.blend) < SETTLED) sea.blend = goal
    water.t += dt
    water.swell = sea.blend

    if (sea.aboard) {
      // Nobody walks to a place from here, so a place picked at sea just opens.
      if (world.goal) worldStore.open(world.goal)
      world.goal = world.target = null
      // The visitor turned the view since the last frame.
      if (sea.view && world.view.yaw !== sea.yaw) lookTo(sea.view, world.view.yaw)
      const helm = readHelm(worldStore.get().open ? [] : world.held, worldStore.get().open ? NO_STICK : world.stick)
      if (helm.throttle > 0) worldStore.markMoved()
      sail(boat, helm, world.view.yaw, water, dt)
      if (sea.view) sea.yaw = world.view.yaw = followBoat(sea.view, boat, helm.throttle > 0 || sea.blend < 1, dt)
      // The sun, the minimap and the labels all follow the explorer.
      world.pos = [boat.x, boat.z]
    }
    sea.float = floatOn(boat, water)
    stepWake(wake.current, boat, dt)
    refreshOffer()

    zoom.current += (clampZoom(world.zoom) - zoom.current) * damp(EASE.zoom, dt)
    if (sea.blend === 0) return
    const shot = shotFor(state.size.width, state.size.height)
    if (sea.aboard) world.view.tilt = clampSeaTilt(world.view.tilt, shot)
    const pose = seaPose({
      pos: viewPos(),
      yaw: world.view.yaw,
      tilt: world.view.tilt,
      zoom: zoom.current,
      aboard: sea.blend,
      shot,
      blockers: world.tall.length ? landmarks.concat(world.tall) : landmarks,
    })
    const cam = state.camera as THREE.PerspectiveCamera
    if (cam.fov !== pose.fov) {
      cam.fov = pose.fov
      cam.updateProjectionMatrix()
    }
    cam.position.set(...pose.position)
    cam.lookAt(...pose.aim)
    cam.updateMatrixWorld()
  })

  return (
    <>
      <Swell />
      <PaperBoat />
      <WakeFoam wake={wake} />
    </>
  )
}

const NO_STICK = { dir: [0, 0] as [number, number], speed: 0 }

/** True while the sea camera is in charge, so the land camera leaves the lens alone. */
export function atSea() {
  return sea.blend > 0
}

/** Stand a figure at the tiller, moving with the hull. Call it after placing the figure on the ground; ashore it does nothing. */
export function carry(figure: THREE.Object3D) {
  if (!sea.aboard) {
    if (figure.rotation.x || figure.rotation.z) figure.rotation.set(0, figure.rotation.y, 0)
    hop(figure)
    return
  }
  placeOnBoat(figure, DECK, SEAT.z)
  // The space bar still jumps, off the deck.
  figure.position.y += world.height
  hop(figure)
}

/** How high the explorer jumps between beach and boat. */
const HOP = 1.3

function hop(figure: THREE.Object3D) {
  const k = hopShare()
  if (k === 0) return
  figure.position.x += sea.hop[0] * k
  figure.position.z += sea.hop[1] * k
  figure.position.y += Math.sin(Math.PI * Math.min(1, k)) * HOP
}

function placeOnBoat(o: THREE.Object3D, up: number, fore: number) {
  const { boat, float } = sea
  o.rotation.order = "YXZ"
  o.rotation.set(-float.pitch, boat.heading, float.roll)
  o.position.set(0, up, fore).applyEuler(o.rotation)
  o.position.x += boat.x
  o.position.y += SEA_LEVEL + float.y
  o.position.z += boat.z
}

/* -------------------------------------------------------------------- boat */

/** The boom's resting angle, and how far a full turn swings it. */
const BOOM = { rest: 0.42, swing: 0.5, ease: 3.5 } as const

const SAIL_GLOW = 0.3

function PaperBoat() {
  const root = useRef<THREE.Group>(null)
  const sails = useRef<THREE.Mesh>(null)
  const boom = useRef<number>(BOOM.rest)
  const hull = useMemo(() => hullGeometry(), [])
  const canvas = useMemo(() => sailGeometry(), [])
  const card = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte.roughness }), [])
  // Sun shines through a paper sail, so its shaded side glows a little instead of going grey.
  const thin = useMemo(() => {
    const m = card.clone()
    m.emissive.set(PALETTE.sunDisc)
    m.emissiveIntensity = SAIL_GLOW
    return m
  }, [card])
  useEffect(
    () => () => {
      hull.dispose()
      canvas.dispose()
      card.dispose()
      thin.dispose()
    },
    [hull, canvas, card, thin]
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_FRAME)
    const { boat, water } = sea
    if (root.current) placeOnBoat(root.current, 0, 0)
    // The sail swings to the outside of a turn and shivers when there's no way on.
    const side = boom.current >= 0 ? 1 : -1
    const want = BOOM.rest * (Math.abs(boat.turn) > TURN_MAX * 0.3 ? Math.sign(boat.turn) : side) + (boat.turn / TURN_MAX) * BOOM.swing
    boom.current += (want - boom.current) * damp(BOOM.ease, dt)
    const slack = 1 - Math.min(1, Math.abs(boat.speed) / (TOP_SPEED * 0.5))
    thin.emissiveIntensity = SAIL_GLOW * Math.min(1, skyLights.key.intensity / LIGHT.sunIntensity)
    if (sails.current) sails.current.rotation.y = boom.current + Math.sin(water.t * 2.1) * 0.05 * slack
  })

  return (
    <group ref={root}>
      <mesh geometry={hull} material={card} castShadow receiveShadow />
      <mesh ref={sails} geometry={canvas} material={thin} position-z={MAST.z} castShadow />
    </group>
  )
}

/* -------------------------------------------------------------------- foam */

/** High enough that a flat round never dips into a curved wave. */
const FOAM_LIFT = 0.06

function WakeFoam({ wake }: { wake: React.RefObject<ReturnType<typeof newWake>> }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => foamGeometry(), [])
  // White card by day, tinted by the sky at dusk and night like the island's surf.
  const material = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ toneMapped: false })
    m.color = skyUniforms.foam.value
    return m
  }, [])
  const m = useMemo(() => new THREE.Matrix4(), [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )
  useFrame(() => {
    const im = mesh.current
    if (!im) return
    let any = false
    wake.current.foam.forEach((f, i) => {
      const r = foamRadius(f)
      if (r > 0) any = true
      m.makeScale(r, 1, r).setPosition(f.x, SEA_LEVEL + FOAM_LIFT + (r > 0 ? waterAt(f.x, f.z, sea.water) : 0), f.z)
      im.setMatrixAt(i, m)
    })
    im.visible = any
    im.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[geometry, material, FOAM_COUNT]} frustumCulled={false} visible={false} />
  )
}

/* ------------------------------------------------------------------- swell */

/** The raised sea around the boat: rings of points that get wider apart with distance, so it is fine where you look. */
const PATCH = { radius: 68, rings: 44, around: 72, /** The swell fades to the flat sea between here and the rim. */ fadeFrom: 44, /** How much of it is drawn while nobody sails. */ moored: 5 } as const

function patchGeometry() {
  const pos: number[] = [0, 0, 0]
  const idx: number[] = []
  const { radius, rings, around } = PATCH
  for (let i = 1; i <= rings; i++) {
    const r = radius * Math.pow(i / rings, 1.5)
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r)
    }
  }
  for (let j = 0; j < around; j++) idx.push(0, 1 + j, 1 + ((j + 1) % around))
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * around
    const a1 = a0 + around
    for (let j = 0; j < around; j++) {
      const j1 = (j + 1) % around
      idx.push(a0 + j, a1 + j, a0 + j1, a0 + j1, a1 + j, a1 + j1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), PATCH.moored)
  return g
}

/** Ashore only the middle is drawn: the water round the moored boat, for its shadow and foam. */
const MOORED_RINGS = Math.ceil(PATCH.rings * Math.pow(PATCH.moored / PATCH.radius, 1 / 1.5))
const MOORED_INDICES = PATCH.around * (3 + (MOORED_RINGS - 1) * 6)

const swellVertex = /* glsl */ `
  uniform float uTime;
  uniform float uSwell;
  uniform vec3 uCoasts[COASTS];
  varying vec2 vAt;
  varying float vShow;
  ${SWELL_GLSL}
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vAt = w.xz;
    vShow = exposureAt(vAt) * uSwell * (1.0 - smoothstep(${PATCH.fadeFrom.toFixed(1)}, ${(PATCH.radius - 1).toFixed(1)}, length(position.xz)));
    w.y += swellAt(vAt, uTime).x * vShow;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

/**
 * The base colour is the island's own sea (seaFragment in parts/sea.tsx), line for
 * line, so the patch can't be told from the water around it. On top of it, only
 * where there is swell: crests cut like layers of paper, sun on the slopes, and
 * the boat's shadow and bow foam.
 */
const swellFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uHorizon;
  uniform vec3 uShade;
  uniform vec3 uFoam;
  uniform vec3 uKey; // toward the sun, or the moon at night
  uniform float uGlint;
  uniform float uIsland;
  ${SKY_GLOW}
  uniform vec3 uCoasts[COASTS];
  uniform vec4 uBoat; // x, z, sin and cos of the heading
  uniform float uWay; // 0 still, 1 top speed
  varying vec2 vAt;
  varying float vShow;
  ${SWELL_GLSL}

  // Distance outside a boat-shaped outline (halfWidth in hull.ts, rounder at the stern): 0 on the hull's side.
  float offHull(vec2 p, float grow) {
    vec2 d = p - uBoat.xy;
    vec2 local = vec2(d.x * uBoat.w - d.y * uBoat.z, d.x * uBoat.z + d.y * uBoat.w);
    float size = ${(BOW - STERN).toFixed(2)} + 2.0 * grow;
    float u = (local.y - (${STERN.toFixed(2)}) + grow) / size;
    float wide = (${HALF_BEAM.toFixed(2)} + grow) * pow(max(0.0, 1.0 - pow(clamp(u, 0.0, 1.0), 3.0)), 0.8);
    wide *= mix(0.72, 1.0, smoothstep(0.0, 0.25, u));
    return max(abs(local.x) - wide, max(-u, u - 1.0) * size);
  }

  void main() {
    float r = length(vAt);
    float shore = smoothstep(uIsland + 9.0, uIsland - 1.0, r);
    vec3 col = mix(uDeep, uShallow, shore);
    vec2 p = vAt * 0.35;
    float w = sin(p.x * 1.7 + uTime * 0.9) * sin(p.y * 1.9 - uTime * 0.7) + sin((p.x + p.y) * 2.3 + uTime * 1.3) * 0.5;
    col += smoothstep(1.05, 1.4, w) * uGlint * (0.4 + shore);

    vec3 s = swellAt(vAt, uTime);
    float h = s.x / ${SWELL_MAX.toFixed(4)};
    // Two sheets of lighter paper laid on the crests, each with a soft shade under its edge.
    float sheet1 = smoothstep(0.56, 0.575, h);
    float sheet2 = smoothstep(0.76, 0.775, h);
    float under = smoothstep(0.50, 0.56, h) * (1.0 - sheet1) + smoothstep(0.71, 0.76, h) * (1.0 - sheet2);
    vec3 paper = mix(col, uShallow, 0.16 * sheet1 + 0.2 * sheet2);
    paper = mix(paper, uShade, 0.09 * under);
    // Slopes toward the sun are brighter.
    vec3 n = normalize(vec3(-s.y, 1.0, -s.z));
    paper *= 1.0 + 1.1 * (dot(n, uKey) - uKey.y);
    col = mix(col, paper, vShow);

    // The boat sits on the water: its shadow falls away from the sun, foam gathers round the hull.
    float shadow = 1.0 - smoothstep(-0.25, 0.5, offHull(vAt + uKey.xz * 0.55, 0.05));
    col = mix(col, uShade, 0.34 * shadow);
    float lap = 0.1 + 0.05 * sin(uTime * 2.2 + vAt.x * 5.0) * sin(vAt.y * 5.0 - uTime * 1.7) + 0.12 * uWay;
    float foam = 1.0 - smoothstep(lap, lap + 0.03, offHull(vAt, 0.06));
    col = mix(col, uFoam * 1.25, foam);

    float far = smoothstep(40.0, 190.0, r);
    if (far > 0.0) col = mix(col, skyGlow(uHorizon, normalize(vec3(vAt.x, 0.0, vAt.y))), far);
    // Flat water with nothing of the boat's on it is left to the sea underneath.
    if (vShow < 0.004 && foam < 0.01 && shadow < 0.01) discard;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** Just above the flat sea, and under the island's surf. */
const PATCH_LIFT = 0.008

function Swell() {
  const mesh = useRef<THREE.Mesh>(null)
  const geometry = useMemo(() => patchGeometry(), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: swellVertex,
        fragmentShader: swellFragment,
        defines: { COASTS: 1 },
        uniforms: {
          uTime: { value: 0 },
          uSwell: { value: 0 },
          uCoasts: { value: [new THREE.Vector3(0, 0, ISLAND_RADIUS)] },
          uBoat: { value: new THREE.Vector4(0, 0, 0, 1) },
          uWay: { value: 0 },
          uDeep: skyUniforms.seaDeep,
          uShallow: skyUniforms.seaShallow,
          uHorizon: skyUniforms.horizon,
          uShade: { value: new THREE.Color(PALETTE.shade) },
          uFoam: skyUniforms.foam,
          uGlint: skyUniforms.glint,
          ...skyGlowUniforms,
          uKey: { value: new THREE.Vector3() },
          uIsland: { value: ISLAND_RADIUS },
        },
      }),
    []
  )
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )

  useFrame(() => {
    const { boat, water } = sea
    const u = material.uniforms
    if (water.coasts.length !== material.defines.COASTS) {
      if (!water.coasts.length) return
      material.defines.COASTS = water.coasts.length
      u.uCoasts.value = water.coasts.map(() => new THREE.Vector3())
      material.needsUpdate = true
    }
    water.coasts.forEach((c, i) => u.uCoasts.value[i].set(c.x, c.z, c.reach))
    u.uTime.value = water.t
    u.uKey.value.copy(skyLights.key.offset).normalize()
    u.uSwell.value = water.swell
    u.uBoat.value.set(boat.x, boat.z, Math.sin(boat.heading), Math.cos(boat.heading))
    u.uWay.value = Math.min(1, Math.abs(boat.speed) / TOP_SPEED)
    const m = mesh.current
    if (!m) return
    m.position.set(boat.x, SEA_LEVEL + PATCH_LIFT, boat.z)
    const sailing = water.swell > 0
    geometry.setDrawRange(0, sailing ? Infinity : MOORED_INDICES)
    // At sea the patch surrounds the camera, so there is nothing to gain from testing it.
    m.frustumCulled = !sailing
  })

  return <mesh ref={mesh} geometry={geometry} material={material} />
}
