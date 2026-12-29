"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { shotFor } from "@/lib/camera"
import { clampZoom, damp } from "@/lib/walk"
import type { Place } from "@/lib/world"
import { landmarkBlockers } from "../blockers"
import { baseOf, fitChart, riseAt, type Base } from "../chart/chart-view"
import { busy, chart, isleCoasts, recall, stepChart, stepCourse } from "../chart/chart-store"
import { Isles } from "../chart/isles-layer"
import { Ribbon } from "../chart/ribbon"
import { atAnchor, deck, peering } from "../deck/deck-state"
import { FINISH, LIGHT, PALETTE } from "../palette"
import { SKY_GLOW, skyGlowUniforms, skyLights, skyUniforms } from "../sky/live"
import { world, worldStore } from "../store"
import { SEA_LEVEL, shoreRadius, type Pad } from "../terrain"
import { onPlane } from "../travel/paper-plane"
import { dressPlane, flying, travel } from "../travel/travel-store"
import { floatOn, moorAt, readHelm, sail, TOP_SPEED, TURN_MAX } from "./boat"
import { foamGeometry, hullGeometry, inks, lamplit, repaint, sailGeometry } from "./card"
import { BOW, DECK, HALF_BEAM, hullShape, MAST, SEAT, STERN } from "./hull"
import { CARDS, livery, liveryStore, recallLivery } from "./livery"
import { hopShare, launch, MOORING_ANGLE, refreshOffer, sea, viewPos } from "./sail-store"
import { coastOf, SWELL_GLSL, SWELL_MAX, waterAt } from "./sea"
import { PATCH } from "./patch"
import { seaEye } from "./sea-eye"
import { COASTS, setShores, SHORES_GLSL, shoreUniforms } from "./shores"
import { clampSeaTilt, followBoat, lookTo, seaPose } from "./sea-camera"
import { FOAM_COUNT, foamRadius, newWake, stepWake } from "./wake"

/** Longest frame the boat sails through, so coming back to the tab doesn't fling it across the sea. */
const MAX_FRAME = 1 / 10
/** Easing rates per second: stepping in or out, and pinch zoom (the same as on land). */
const EASE = { aboard: 2.6, zoom: 14 } as const
/** Below this the blend is finished. */
const SETTLED = 0.002

/** What folds out of the boat at anchor. It arrives once you're aboard, so the island never waits for it. */
const Deck = lazy(() => import("../deck/deck-layer"))

/**
 * The boat, the swell it sails on and the camera that goes with it. Mount it
 * before the Character, so the explorer is carried by this frame's boat.
 */
export function BoatLayer({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const wake = useRef(newWake())
  const [boarded, setBoarded] = useState(false)
  return (
    <>
      {/* First, so that everything below is drawn from this frame's boat. */}
      <Helm places={places} pads={pads} wake={wake} onBoard={() => setBoarded(true)} />
      <Isles />
      <Swell />
      <Ribbon />
      <PaperBoat />
      <Suspense fallback={null}>{boarded && <Deck />}</Suspense>
      <WakeFoam wake={wake} />
    </>
  )
}

/** Steers, floats and points the camera. It draws nothing. */
function Helm({ places, pads, wake, onBoard }: { places: Place[]; pads: Pad[]; wake: React.RefObject<ReturnType<typeof newWake>>; onBoard: () => void }) {
  const landmarks = useMemo(() => landmarkBlockers(places), [places])
  const zoom = useRef(1)
  const met = useRef(false)
  /** The camera as it stood when the view began to rise, so the way back down ends where it began. */
  const base = useRef<Base | null>(null)

  useEffect(() => {
    const island = coastOf(0, 0, (a) => shoreRadius(a, pads))
    const coasts = [island, ...isleCoasts()]
    launch(moorAt(island, MOORING_ANGLE), coasts)
    setShores(coasts)
    recall()
    recallLivery()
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

    stepChart(dt)
    if (sea.aboard && !met.current) {
      met.current = true
      onBoard()
    }
    const anchored = atAnchor()
    if (sea.aboard && !flying()) {
      // Nobody walks to a place from here, so a place picked at sea just opens.
      if (world.goal) worldStore.open(world.goal)
      world.goal = world.target = null
      // The visitor turned the view since the last frame.
      if (!anchored && sea.view && world.view.yaw !== sea.yaw) lookTo(sea.view, world.view.yaw)
      const still = !!worldStore.get().open || busy() || anchored
      const helm = readHelm(still ? [] : world.held, still ? NO_STICK : world.stick)
      if (helm.throttle > 0) worldStore.markMoved()
      sail(boat, helm, world.view.yaw, water, dt)
      if (!anchored && sea.view) sea.yaw = world.view.yaw = followBoat(sea.view, boat, helm.throttle > 0 || sea.blend < 1, dt)
      // The sun, the minimap and the labels all follow the explorer.
      world.pos = [boat.x, boat.z]
      stepCourse()
    }
    sea.float = floatOn(boat, water)
    deck.run?.step(dt)
    stepWake(wake.current, boat, dt)
    refreshOffer(!busy())

    zoom.current += (clampZoom(world.zoom) - zoom.current) * damp(EASE.zoom, dt)
    seeFurther(state.scene)
    if (!atSea()) {
      base.current = null
      return
    }
    const shot = shotFor(state.size.width, state.size.height)
    if (sea.aboard) world.view.tilt = clampSeaTilt(world.view.tilt, shot)
    const pose = seaPose({
      pos: viewPos(),
      yaw: world.view.yaw,
      tilt: world.view.tilt,
      zoom: zoom.current,
      aboard: sea.blend,
      base: world.base,
      shot,
      blockers: world.tall.length ? landmarks.concat(world.tall) : landmarks,
    })
    // At the paint table the boat stands higher in the picture, clear of the sheet of colours.
    if (deck.shop > 0) {
      const drop = Math.min(pose.position[1] - SEA_LEVEL - 1.6, (state.size.height < 500 ? SHOP_DROP.short : SHOP_DROP.tall) * deck.shop)
      pose.position[1] -= drop
      pose.aim[1] -= drop
    }
    const cam = state.camera as THREE.PerspectiveCamera
    if (chart.pull === 0 && deck.run?.lens(cam, state.size)) {
      setReach(state.scene, GLASS_REACH)
      return
    }
    if (chart.pull > 0) {
      if (sea.blend > 0) base.current = baseOf(pose.position, pose.aim, pose.fov)
      base.current ??= standing(cam, pose)
      const { width, height } = state.size
      rise.now = riseAt(chart.pull, base.current, fitChart(width, height), height, SEA_LEVEL)
      const { position, aim, up } = rise.now
      cam.up.set(...up)
      cam.position.set(...position)
      cam.lookAt(...aim)
      cam.up.set(0, 1, 0)
      cam.updateMatrixWorld()
      // Under the paper there is nothing to draw.
      state.scene.visible = rise.now.paper.share < 1
      setReach(state.scene, Math.max(seaEye.uReach.value, 1 + position[1] / 55))
      return
    }
    base.current = null
    state.scene.visible = true
    if (cam.fov !== pose.fov) {
      cam.fov = pose.fov
      cam.updateProjectionMatrix()
    }
    cam.position.set(...pose.position)
    cam.lookAt(...pose.aim)
    cam.updateMatrixWorld()
  })

  return null
}

/** How far the camera sinks at the paint table: further where the sheet covers half the screen. */
const SHOP_DROP = { tall: 2.6, short: 4 } as const
const NO_STICK = { dir: [0, 0] as [number, number], speed: 0 }

/** True while the sea camera is in charge, so the land camera leaves the lens alone. The rising view belongs to it too, wherever you stand. */
export function atSea() {
  return sea.blend > 0 || chart.pull > 0
}

/** Carried by the boat or the plane: the sea below is not one they are standing in. */
export const carried = () => sea.aboard || flying()

/** This frame's rising view, for the paper that has to line up with it. */
export const rise = { now: null as ReturnType<typeof riseAt> | null }

/** The land camera taken apart. Near a place it frames differently from `pose`, so its own position and direction count. */
function standing(cam: THREE.PerspectiveCamera, pose: ReturnType<typeof seaPose>): Base {
  const away = cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(Math.hypot(...pose.position.map((v, i) => v - pose.aim[i])))
  const [x, y, z] = cam.position.toArray()
  return baseOf([x, y, z], [x + away.x, y + away.y, z + away.z], cam.fov)
}

/** How much further you see from a boat than from the beach, and the haze that goes with it on land. */
const SEA_REACH = 1.75
/** And how much further through the spyglass. */
const GLASS_REACH = 3.4
const HAZE = { near: 70, far: 240 } as const

/** At sea the middle of the world is the boat, and the haze stands further off. */
function seeFurther(scene: THREE.Scene) {
  const k = sea.blend
  seaEye.uEye.value.set(world.pos[0] * k, world.pos[1] * k)
  setReach(scene, 1 + (SEA_REACH - 1) * k)
}

function setReach(scene: THREE.Scene, reach: number) {
  seaEye.uReach.value = reach
  if (scene.fog instanceof THREE.Fog) {
    scene.fog.near = HAZE.near * reach
    scene.fog.far = HAZE.far * reach
  }
}

/** Stand a figure at the tiller, moving with the hull. Call it after placing the figure on the ground; ashore it does nothing. */
export function carry(figure: THREE.Object3D) {
  figure.visible = !peering()
  if (!sea.aboard) {
    if (figure.rotation.x || figure.rotation.z) figure.rotation.set(0, figure.rotation.y, 0)
    hop(figure)
    return
  }
  if (deck.open > 0 && deck.run) deck.run.place(figure)
  else placeOnBoat(figure, DECK, SEAT.z)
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

/** Put something in the boat, in the boat's own measures, moving with it. */
export function placeOnBoat(o: THREE.Object3D, up: number, fore: number, port = 0) {
  const { boat, float } = sea
  o.rotation.order = "YXZ"
  o.rotation.set(-float.pitch, boat.heading, float.roll)
  o.position.set(port, up, fore).applyEuler(o.rotation)
  o.position.x += boat.x
  o.position.y += SEA_LEVEL + float.y
  o.position.z += boat.z
}

/* -------------------------------------------------------------------- boat */

/** The boom's resting angle, and how far a full turn swings it. */
const BOOM = { rest: 0.42, swing: 0.5, ease: 3.5 } as const

const SAIL_GLOW = 0.3

/** Further off than any shader looks. */
const NOWHERE = 1e5

/** The boat is the sheet being folded, flown or unfolded this moment. */
export function folding() {
  const { trip, moment } = travel
  return !!trip && !trip.plain && moment.fold > 0 && [hullShape, deck.run?.shape].includes(trip.cut ? trip.after : trip.before)
}

/** Seconds the brush takes from stern to bow. */
const BRUSH = 0.45

/** Keeps a geometry in the visitor's colours: new paint runs along it instead of blinking on. */
export function usePaint(g: THREE.BufferGeometry) {
  const s = useRef({ version: -1, from: null as Float32Array | null, to: null as Float32Array | null, t: 1 })
  useEffect(() => {
    // A new cut starts in the colours of the day.
    s.current.version = -1
    s.current.t = 1
  }, [g])
  useFrame((_, delta) => {
    const p = s.current
    if (p.version !== liveryStore.get()) {
      const first = p.version < 0
      p.version = liveryStore.get()
      p.from = p.to
      p.to = inks(livery.colours)
      p.t = first || !p.from ? 1 : 0
      if (p.t === 1) repaint(g, p.to, p.to, 1)
    }
    if (p.t >= 1 || !p.from || !p.to) return
    p.t = Math.min(1, p.t + Math.min(delta, MAX_FRAME) / BRUSH)
    repaint(g, p.from, p.to, p.t)
  })
}

/** What there is to tap while painting: the drawn boat itself, and how its sail stands. */
export const drawn = { hull: null as THREE.BufferGeometry | null, sail: null as THREE.BufferGeometry | null, boom: 0 }

function PaperBoat() {
  const root = useRef<THREE.Group>(null)
  const sails = useRef<THREE.Mesh>(null)
  const hulls = useRef<THREE.Mesh>(null)
  const boom = useRef<number>(BOOM.rest)
  const hull = useMemo(() => hullGeometry(), [])
  useSyncExternalStore(liveryStore.subscribe, liveryStore.get, () => 0)
  const { cut, colours } = livery
  const canvas = useMemo(() => sailGeometry(cut), [cut])
  /** 0 as a new sail goes up, 1 once it stands. */
  const hoist = useRef(1)
  usePaint(hull)
  usePaint(canvas)
  useEffect(() => {
    drawn.hull = hull
    drawn.sail = canvas
    hoist.current = 0
    return () => canvas.dispose()
  }, [hull, canvas])
  useEffect(() => dressPlane({ main: CARDS[colours.trim], stripe: CARDS[colours.stripe], edge: CARDS[colours.band] }), [colours])
  const lamp = useMemo(() => ({ value: 0 }), [])
  const card = useMemo(() => lamplit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte.roughness }), lamp), [lamp])
  // Sun shines through a paper sail, so its shaded side glows a little instead of going grey.
  const thin = useMemo(() => {
    const m = lamplit(card.clone(), lamp)
    m.emissive.set(PALETTE.sunDisc)
    m.emissiveIntensity = SAIL_GLOW
    return m
  }, [card, lamp])
  useEffect(
    () => () => {
      hull.dispose()
      card.dispose()
      thin.dispose()
    },
    [hull, card, thin]
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_FRAME)
    const { boat, water } = sea
    // While the hull itself is the sheet being folded, only the sail is left to come down.
    const { moment } = travel
    // By night someone holds a lamp to the paint table.
    lamp.value = 0.5 * deck.shop * (1 - Math.min(1, skyLights.key.intensity / LIGHT.sunIntensity))
    const folds = folding()
    // Out on the deck the hull is part of what folds, so the deck draws it.
    if (hulls.current) hulls.current.visible = !folds && deck.open === 0
    if (sails.current) {
      hoist.current = Math.min(1, hoist.current + dt * 2.2)
      const raised = 1 - (1 - hoist.current) ** 3
      const up = raised * Math.max(0, 1 - (folds && deck.open === 0 ? moment.fold * 2.5 : deck.open * 2.8))
      sails.current.visible = up > 0
      sails.current.scale.set(1, Math.max(0.01, up), up)
    }
    if (root.current) {
      root.current.visible = !peering()
      if (folds) onPlane(root.current)
      else placeOnBoat(root.current, 0, 0)
    }
    // The sail swings to the outside of a turn and shivers when there's no way on.
    const side = boom.current >= 0 ? 1 : -1
    const want = BOOM.rest * (Math.abs(boat.turn) > TURN_MAX * 0.3 ? Math.sign(boat.turn) : side) + (boat.turn / TURN_MAX) * BOOM.swing
    boom.current += (want - boom.current) * damp(BOOM.ease, dt)
    const slack = 1 - Math.min(1, Math.abs(boat.speed) / (TOP_SPEED * 0.5))
    thin.emissiveIntensity = SAIL_GLOW * Math.min(1, skyLights.key.intensity / LIGHT.sunIntensity)
    drawn.boom = boom.current + Math.sin(water.t * 2.1) * 0.05 * slack
    if (sails.current) sails.current.rotation.y = drawn.boom
  })

  return (
    <group ref={root}>
      <mesh ref={hulls} geometry={hull} material={card} castShadow receiveShadow />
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
  uniform float uDeck;
  uniform vec4 uBoat;
  uniform vec3 uCoasts[COASTS];
  varying vec2 vAt;
  varying float vShow;
  ${SWELL_GLSL}
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vAt = w.xz;
    vShow = exposureAt(vAt) * uSwell * (1.0 - smoothstep(${PATCH.fadeFrom.toFixed(1)}, ${(PATCH.radius - 1).toFixed(1)}, length(position.xz)));
    // At anchor the water round the deck lies down.
    vShow *= 1.0 - uDeck * (1.0 - smoothstep(3.6, 11.0, distance(vAt, uBoat.xy)));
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
  uniform vec2 uEye;
  uniform float uReach;
  ${SKY_GLOW}
  uniform vec3 uCoasts[COASTS];
  uniform vec4 uBoat; // x, z, sin and cos of the heading
  uniform float uWay; // 0 still, 1 top speed
  uniform float uDeck; // 0 the boat, 1 the whole deck
  varying vec2 vAt;
  varying float vShow;
  ${SWELL_GLSL}
  ${SHORES_GLSL}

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
    float shore = shoreGlow(vAt);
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
    vec2 under2 = vAt + uKey.xz * 0.55;
    float shadow = 1.0 - smoothstep(-0.25, 0.5, offHull(under2, 0.05));
    if (uDeck > 0.0) {
      vec2 d = under2 - uBoat.xy;
      vec2 flat2 = vec2(d.x * uBoat.w - d.y * uBoat.z, d.x * uBoat.z + d.y * uBoat.w + 0.15);
      shadow = max(shadow, 1.0 - smoothstep(0.86, 1.04, length(flat2 / vec2(mix(1.0, 3.35, uDeck), 2.9))));
    }
    col = mix(col, uShade, 0.34 * shadow);
    float lap = 0.1 + 0.05 * sin(uTime * 2.2 + vAt.x * 5.0) * sin(vAt.y * 5.0 - uTime * 1.7) + 0.12 * uWay;
    float foam = 1.0 - smoothstep(lap, lap + 0.03, offHull(vAt, 0.06));
    col = mix(col, uFoam * 1.25, foam);

    vec2 toward = vAt - uEye;
    float far = smoothstep(40.0, 190.0, length(toward) / uReach);
    if (far > 0.0) col = mix(col, skyGlow(uHorizon, normalize(vec3(toward.x, 0.0, toward.y))), far);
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
        defines: { COASTS },
        uniforms: {
          uTime: { value: 0 },
          uSwell: { value: 0 },
          ...shoreUniforms,
          ...seaEye,
          uBoat: { value: new THREE.Vector4(0, 0, 0, 1) },
          uWay: { value: 0 },
          uDeck: { value: 0 },
          uDeep: skyUniforms.seaDeep,
          uShallow: skyUniforms.seaShallow,
          uHorizon: skyUniforms.horizon,
          uShade: { value: new THREE.Color(PALETTE.shade) },
          uFoam: skyUniforms.foam,
          uGlint: skyUniforms.glint,
          ...skyGlowUniforms,
          uKey: { value: new THREE.Vector3() },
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
    u.uTime.value = water.t
    u.uKey.value.copy(skyLights.key.offset).normalize()
    u.uSwell.value = water.swell
    // Up in the air it leaves no shadow or foam on the water.
    u.uBoat.value.set(folding() ? NOWHERE : boat.x, boat.z, Math.sin(boat.heading), Math.cos(boat.heading))
    u.uDeck.value = folding() ? 0 : deck.open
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
