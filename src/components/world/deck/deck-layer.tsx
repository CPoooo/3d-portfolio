"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { damp, type Vec2 } from "@/lib/walk"
import { foamGeometry } from "../boat/card"
import { MAST } from "../boat/hull"
import { livery, PARTS } from "../boat/livery"
import { waterAt } from "../boat/sea"
import { sea } from "../boat/sail-store"
import { drawn, folding, placeOnBoat, usePaint } from "../boat/boat-layer"
import { FINISH, LIGHT, PALETTE } from "../palette"
import { skyLights, skyUniforms } from "../sky/live"
import { now, tapAllowed } from "../store"
import { SEA_LEVEL } from "../terrain"
import { onPlane } from "../travel/paper-plane"
import { travel } from "../travel/travel-store"
import { CANOPY, FLOOR, footing, shadeHides, stages, STATIONS, toDeck, type Vec3 } from "./deck"
import { canopyGeometry, deckGeometry, fishGeometry, floatGeometry, foldDeck, lanternGeometry, noteGeometry, recordGeometry, ROD_TIP, rodGeometry, spreadCanopy, whaleGeometry } from "./deck-card"
import { deck, peering } from "./deck-state"
import { deckStore, kit, pickPart, WHALE, whaleUp } from "./deck-store"
import { dip, TIMES } from "./fishing"

const MAX_FRAME = 1 / 10

/** Everything that folds out of the boat at anchor. Loaded once you're aboard. */
export default function DeckLayer() {
  const root = useRef<THREE.Group>(null)
  const card = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte.roughness, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), [])
  useEffect(() => () => card.dispose(), [card])
  useFrame(() => {
    const g = root.current
    if (!g) return
    const folds = folding()
    g.visible = deck.open > 0 && sea.aboard && !peering() && !(folds && travel.moment.fold > 0.12)
    if (!g.visible) return
    if (folds) onPlane(g)
    else placeOnBoat(g, 0, 0)
  })
  return (
    <>
      <group ref={root} visible={false}>
        <Paper card={card} />
        <Canopy />
        <Lanterns />
        <Record card={card} />
        <Tackle card={card} />
        <Taps />
      </group>
      <Easel />
      <Whale card={card} />
    </>
  )
}

/* ------------------------------------------------------------------- paper */

function useGeometry<T extends THREE.BufferGeometry>(make: () => T) {
  const [g] = useState(make)
  useEffect(() => () => g.dispose(), [g])
  return g
}
const restOf = (g: THREE.BufferGeometry) => Float32Array.from(g.attributes.position.array)

function Paper({ card }: { card: THREE.Material }) {
  const g = useGeometry(() => {
    const g = deckGeometry()
    ;(g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage)
    return g
  })
  usePaint(g)
  const rest = useMemo(() => restOf(g), [g])
  const last = useRef(0)
  useFrame(() => {
    if (deck.open === last.current || deck.open === 0) return
    last.current = deck.open
    foldDeck(g, rest, deck.open)
  })
  return <mesh geometry={g} material={card} castShadow receiveShadow frustumCulled={false} />
}

const SAIL_GLOW = 0.22

/** The shade. It rolls itself up whenever it would come between you and the explorer. */
function Canopy() {
  const g = useGeometry(canopyGeometry)
  usePaint(g)
  const rest = useMemo(() => restOf(g), [g])
  const mesh = useRef<THREE.Mesh>(null)
  const s = useRef({ spread: 0, drawn: -1 })
  const thin = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte.roughness, side: THREE.DoubleSide, emissive: PALETTE.sunDisc }), [])
  useEffect(() => () => thin.dispose(), [thin])
  useFrame(({ camera }, delta) => {
    const m = mesh.current
    if (!m) return
    const [x, , z] = footing(deck.pos, deck.open)
    const [cx, cz] = toDeck([camera.position.x, camera.position.z], sea.boat)
    const want = deck.open === 1 && !shadeHides([x, z], [cx, camera.position.y - SEA_LEVEL, cz]) ? 1 : 0
    s.current.spread += (want - s.current.spread) * damp(5, Math.min(delta, MAX_FRAME))
    if (Math.abs(want - s.current.spread) < 0.004) s.current.spread = want
    const up = stages.canopy(deck.open)
    m.visible = up > 0
    m.scale.setScalar(Math.max(0.01, up))
    m.position.set(0, CANOPY.up, 0)
    thin.emissiveIntensity = SAIL_GLOW * Math.min(1, skyLights.key.intensity / LIGHT.sunIntensity)
    if (s.current.spread === s.current.drawn) return
    s.current.drawn = s.current.spread
    spreadCanopy(g, rest, s.current.spread)
  })
  return <mesh ref={mesh} geometry={g} material={thin} castShadow frustumCulled={false} visible={false} />
}

/** Paper lanterns: plain card by day, lit from inside as the island's own lamps come on. */
function Lanterns() {
  const g = useGeometry(lanternGeometry)
  const mesh = useRef<THREE.Mesh>(null)
  const { material, glow } = useMemo(() => {
    const glow = { value: 0 }
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte.roughness })
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uGlow = glow
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "uniform float uGlow;\nvoid main() {")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += (vColor.rgb + 0.12) * uGlow;")
    }
    return { material, glow }
  }, [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const up = stages.popUp(deck.open, 6)
    m.visible = up > 0
    m.scale.y = Math.max(0.01, up)
    m.position.y = FLOOR * (1 - up)
    glow.value = 0.08 + 1.5 * Math.min(1, skyLights.lamps)
  })
  return <mesh ref={mesh} geometry={g} material={material} />
}

/* ------------------------------------------------------------------- music */

const NOTES = 5
const NOTE_LIFE = 3.2

function Record({ card }: { card: THREE.Material }) {
  const disc = useGeometry(recordGeometry)
  const note = useGeometry(noteGeometry)
  const mesh = useRef<THREE.Mesh>(null)
  const notes = useRef<THREE.InstancedMesh>(null)
  const spin = useRef(0)
  const t = useRef(0)
  const o = useMemo(() => new THREE.Object3D(), [])
  const box = STATIONS[3]
  useFrame((_, delta) => {
    const dt = Math.min(delta, MAX_FRAME)
    if (mesh.current) {
      mesh.current.visible = deck.open > 0.95
      spin.current += ((deck.music ? 3.2 : 0) - spin.current) * damp(2.5, dt)
      mesh.current.rotation.y -= spin.current * dt
    }
    const im = notes.current
    if (!im) return
    t.current = deck.music ? t.current + dt : 0
    im.visible = t.current > 0
    if (!im.visible) return
    for (let i = 0; i < NOTES; i++) {
      const at = t.current - i * (NOTE_LIFE / NOTES)
      const k = at < 0 ? 0 : (at % NOTE_LIFE) / NOTE_LIFE
      o.position.set(box.at[0] + 0.35 + Math.sin(k * 7 + i * 2) * 0.22, FLOOR + 1.4 + k * 1.7, box.at[1] + 0.25 + Math.cos(k * 5 + i) * 0.2)
      o.rotation.set(0, k * 5 + i, Math.sin(k * 9 + i) * 0.35)
      o.scale.setScalar(Math.min(1, k * 6) * Math.min(1, (1 - k) * 4) * 0.95)
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
    }
    im.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh ref={mesh} geometry={disc} material={card} position={[box.at[0], FLOOR + 0.48, box.at[1]]} />
      <instancedMesh ref={notes} args={[note, card, NOTES]} frustumCulled={false} visible={false} />
    </>
  )
}

/* ----------------------------------------------------------------- fishing */

/** Where the float lands, on the deck's own measures, and where it hangs when nobody is fishing. */
const CAST: Vec2 = [6.4, -2.4]
const LINE_POINTS = 14
const REST_BEND = 0

function Tackle({ card }: { card: THREE.Material }) {
  const rodGeo = useGeometry(rodGeometry)
  const floatGeo = useGeometry(floatGeometry)
  const rod = useRef<THREE.Group>(null)
  const float = useRef<THREE.Mesh>(null)
  const fish = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const foam = useGeometry(foamGeometry)
  const white = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true })
    m.color = skyUniforms.foam.value
    return m
  }, [])
  const string = useRef<THREE.Mesh>(null)
  const line = useGeometry(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 6), 3).setUsage(THREE.DynamicDrawUsage))
    const idx: number[] = []
    for (let i = 0; i < LINE_POINTS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    g.setIndex(idx)
    return g
  })
  const thread = useMemo(() => new THREE.MeshBasicMaterial({ color: PALETTE.white, side: THREE.DoubleSide }), [])
  useEffect(
    () => () => {
      thread.dispose()
      white.dispose()
    },
    [thread, white]
  )
  const s = useMemo(() => ({ bend: 0, tip: new THREE.Vector3(), bob: new THREE.Vector3(), at: new THREE.Vector3(), of: "", bobbed: 0 }), [])
  const spot = STATIONS[2]
  const base = useMemo(() => new THREE.Vector3(spot.at[0], FLOOR, spot.at[1]), [spot])

  useFrame((_, delta) => {
    const r = rod.current
    const b = float.current
    const f = fish.current
    if (!r || !b || !f) return
    const dt = Math.min(delta, MAX_FRAME)
    const up = stages.popUp(deck.open, 5)
    r.visible = b.visible = up > 0.5
    if (string.current) string.current.visible = r.visible
    const game = kit.fishing
    const { phase, t } = game
    // Back over the shoulder, whipped forward, and bent double by a fish.
    const throwing = phase === "cast" ? Math.min(1, t / (TIMES.cast * 0.45)) : 1
    const bend = phase === "cast" ? (throwing < 1 ? 0.75 * Math.sin(throwing * Math.PI) : -0.12) : phase === "bite" ? -0.3 + Math.sin(t * 34) * 0.05 : phase === "reel" ? 0.5 : REST_BEND
    s.bend += (bend - s.bend) * damp(phase === "bite" ? 26 : 13, dt)
    r.position.copy(base)
    r.scale.setScalar(Math.max(0.01, up))
    r.rotation.set(0, spot.turn, s.bend)
    r.updateMatrix()
    s.tip.set(...ROD_TIP).applyMatrix4(r.matrix)

    // The float: hanging, flying out, riding the water, coming back.
    const hang = s.at.set(s.tip.x + 0.06, s.tip.y - 1.15, s.tip.z)
    const [wx, wz] = CAST
    const water = -sea.float.y + 0.02 + Math.sin(sea.water.t * 2.3) * 0.03
    s.bobbed += (dip(game) - s.bobbed) * damp(phase === "bite" ? 24 : 16, dt)
    const out = phase === "cast" ? Math.max(0, (t / TIMES.cast - 0.4) / 0.6) : phase === "wait" || phase === "bite" ? 1 : phase === "reel" ? Math.max(0, 1 - t / TIMES.reel) : 0
    const goal = s.bob
    if (out > 0) {
      const k = phase === "reel" ? out : out * (2 - out)
      goal.set(hang.x + (wx - hang.x) * k, hang.y + (water - s.bobbed * 0.42 - hang.y) * k + Math.sin(Math.PI * k) * (phase === "reel" ? 2.6 : 1.7), hang.z + (wz - hang.z) * k)
      if (phase === "bite") goal.x += Math.sin(t * 11) * 0.18
    } else goal.lerp(hang, damp(9, dt))
    b.position.copy(goal)
    b.scale.setScalar(phase === "landed" ? 0.001 : 1)
    b.rotation.set(Math.sin(sea.water.t * 1.7) * 0.12, 0, Math.sin(sea.water.t * 2.1) * 0.12)

    // Rounds of foam where it lands, and where a fish pulls it under.
    if (ring.current) {
      const since = phase === "wait" ? t : phase === "bite" ? t % 0.45 : 9
      const long = phase === "wait" ? 0.7 : 0.45
      ring.current.visible = since < long
      const k = since / long
      ring.current.position.set(wx, water + 0.03, wz)
      ring.current.scale.setScalar(0.25 + k * (phase === "bite" ? 1 : 0.6))
      white.opacity = (1 - k) * 0.9
    }

    stringLine(line, s.tip, goal, out > 0 && phase !== "bite" && phase !== "reel" ? 0.35 : 0)

    // What's on the end of it.
    const got = phase === "reel" || phase === "landed" ? game.caught : null
    f.visible = !!got
    if (got) {
      if (s.of !== got.fish.id) {
        s.of = got.fish.id
        f.geometry.dispose()
        f.geometry = fishGeometry(got.fish)
      }
      const small = 0.75 + 0.5 * ((got.cm - got.fish.size[0]) / (got.fish.size[1] - got.fish.size[0]))
      f.scale.setScalar(small)
      const wag = Math.sin(sea.water.t * (phase === "reel" ? 26 : 9)) * (phase === "reel" ? 0.5 : 0.22 / (1 + t))
      f.position.set(goal.x, goal.y - 0.12 - got.fish.cut[0] * 0.5 * small, goal.z)
      // Hung by the mouth, side on to you.
      f.rotation.set(0, spot.turn + 0.5 + wag, Math.PI / 2 + wag * 0.4)
      if (got.fish.id === "boot") f.rotation.z = wag
    }
  })
  return (
    <>
      <group ref={rod}>
        <mesh geometry={rodGeo} material={card} castShadow />
      </group>
      <mesh ref={float} geometry={floatGeo} material={card} />
      <mesh ref={ring} geometry={foam} material={white} visible={false} />
      <mesh ref={string} geometry={line} material={thread} frustumCulled={false} />
      <mesh ref={fish} material={card} castShadow visible={false} />
    </>
  )
}

const across = new THREE.Vector3()

/** The line as a thin strip, sagging a little when nothing pulls on it. */
function stringLine(g: THREE.BufferGeometry, a: THREE.Vector3, b: THREE.Vector3, sag: number) {
  const p = g.attributes.position as THREE.BufferAttribute
  across.set(b.z - a.z, 0, a.x - b.x)
  // Straight down it has no side of its own.
  if (across.lengthSq() < 0.02) across.set(1, 0, 1)
  across.setLength(0.011)
  for (let i = 0; i < LINE_POINTS; i++) {
    const t = i / (LINE_POINTS - 1)
    const [x, y, z] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag, a.z + (b.z - a.z) * t]
    p.setXYZ(i * 2, x - across.x, y - 0.008, z - across.z)
    p.setXYZ(i * 2 + 1, x + across.x, y + 0.008, z + across.z)
  }
  p.needsUpdate = true
}

/* -------------------------------------------------------------------- taps */

let pressed: { x: number; y: number; t: number } | null = null

/** Tap the floor to walk there, or a thing to go and use it. Nothing here is drawn. */
function Taps() {
  const tap = (send: (at: Vec2) => void) => ({
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      pressed = { x: e.clientX, y: e.clientY, t: now() }
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const d = pressed
      if (!deck.down || deck.open < 1 || deck.doing === "spyglass") return
      e.stopPropagation()
      pressed = null
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || now() - d.t > 600 || !tapAllowed()) return
      send(toDeck([e.point.x, e.point.z], sea.boat))
    },
  })
  return (
    <>
      <mesh visible={false} position-y={FLOOR} rotation-x={-Math.PI / 2} {...tap((pos) => (deck.target = { pos, use: null }))}>
        <planeGeometry args={[7, 7.6]} />
      </mesh>
      {STATIONS.map((s) => (
        <mesh key={s.id} visible={false} position={[s.at[0], FLOOR + 0.7, s.at[1]]} {...tap(() => (deck.target = { pos: [...s.stand], use: s.id }))}>
          <boxGeometry args={[Math.max(1, s.radius * 1.3), 1.5, Math.max(1, s.radius * 1.3)]} />
        </mesh>
      ))}
    </>
  )
}

/** At the paint table: tap any part of the boat to put it under the brush. It is only there while you paint. */
function Easel() {
  useSyncExternalStore(deckStore.subscribe, deckStore.get, () => 0)
  const { cut } = livery
  const root = useRef<THREE.Group>(null)
  const sails = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (root.current) placeOnBoat(root.current, 0, 0)
    if (sails.current) sails.current.rotation.y = drawn.boom
  })
  if (deck.doing !== "paint" || !drawn.hull || !drawn.sail) return null
  const tap = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      pressed = { x: e.clientX, y: e.clientY, t: now() }
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      const d = pressed
      pressed = null
      if (!d || !e.face || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || !tapAllowed()) return
      const parts = (e.object as THREE.Mesh).geometry.userData.parts as Uint8Array
      // The white cut edges belong to nobody, so take the first corner that does.
      const part = [e.face.a, e.face.b, e.face.c].map((i) => parts[i]).find(Boolean)
      if (part) pickPart(PARTS[part - 1])
    },
  }
  return (
    <group ref={root}>
      <mesh visible={false} geometry={drawn.hull} {...tap}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </mesh>
      <mesh key={cut?.length ?? 0} ref={sails} visible={false} geometry={drawn.sail} position-z={MAST.z} {...tap}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------- whale */

function Whale({ card }: { card: THREE.Material }) {
  const g = useGeometry(whaleGeometry)
  const mesh = useRef<THREE.Mesh>(null)
  const at = useMemo<Vec3>(() => [0, 0, 0], [])
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    const up = peering() ? whaleUp(sea.water.t) : 0
    m.visible = up > 0
    if (!m.visible) return
    const { yaw } = kit.whale
    at[0] = sea.boat.x + Math.sin(yaw) * WHALE.far
    at[2] = sea.boat.z + Math.cos(yaw) * WHALE.far
    const k = (sea.water.t % WHALE.every) / WHALE.up
    m.position.set(at[0], SEA_LEVEL + waterAt(at[0], at[2], sea.water) - 3.4 + up * 3.7, at[2])
    // Side on, nose up as it rises and down as it goes.
    m.rotation.set(0, yaw + Math.PI, (0.5 - k) * 0.5, "YXZ")
  })
  return <mesh ref={mesh} geometry={g} material={card} visible={false} />
}
