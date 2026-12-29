"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
 

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { FINISH, PALETTE } from "../palette"
import { heightAt, SEA_LEVEL, type Pad } from "../terrain"
import { folding, CREASE } from "./flight"
import { flying, sheetCard, stepTrip, travel } from "./travel-store"

const MAX_FRAME = 1 / 10

/** Mount this before the Character, and `FlightCamera` after whatever moves the camera. */
export function PaperPlane({ pads }: { pads: Pad[] }) {
  const mesh = useRef<THREE.Group>(null)
  const dressed = useRef(0)
  const { geometry, fold, dress } = useMemo(() => sheetGeometry(), [])
  const [top, under] = useMemo(() => {
    const paper = { vertexColors: true, flatShading: true, roughness: FINISH.matte.roughness, emissive: PALETTE.sunDisc, emissiveIntensity: 0.1 }
    return [
      new THREE.MeshStandardMaterial({ ...paper, side: THREE.FrontSide }),
      new THREE.MeshStandardMaterial({ ...paper, vertexColors: false, color: PALETTE.accent, emissive: PALETTE.accent, side: THREE.BackSide }),
    ]
  }, [])
  useEffect(
    () => () => {
      geometry.dispose()
      top.dispose()
      under.dispose()
    },
    [geometry, top, under]
  )
  useFrame((_, dt) => {
    stepTrip(Math.min(dt, MAX_FRAME))
    const g = mesh.current
    if (!g) return
    const { trip, moment } = travel
    g.visible = !!trip && !trip.plain && moment.fold > 0
    if (!trip || !g.visible) return
    if (dressed.current !== sheetCard.version) {
      dressed.current = sheetCard.version
      dress()
      under.color.set(sheetCard.edge ?? PALETTE.accent)
      under.emissive.copy(under.color)
    }
    fold(folding(trip.cut ? trip.after : trip.before, moment.fold))
    onPlane(g, pads)
    // An open sheet slides out from under your feet instead of appearing.
    g.scale.setScalar(Math.min(1, moment.fold * 5))
  })
  return (
    <group ref={mesh} visible={false}>
      <mesh geometry={geometry} material={top} castShadow frustumCulled={false} />
      <mesh geometry={geometry} material={under} frustumCulled={false} />
    </group>
  )
}

/** Where the plane leaves from, or is coming to. */
const spot = (trip: NonNullable<typeof travel.trip>) => (trip.cut ? trip.to : trip.from)

const DECK = 0.36

/** Hold something to the plane. Without the island's `pads` it stands on the water. */
export function onPlane(o: THREE.Object3D, pads?: Pad[], up = 0) {
  const { trip, moment } = travel
  if (!trip) return
  const { pos, heading, up: above = 0 } = spot(trip)
  // A shallow bank out of the fold, so it leaves like something with wings.
  const bank = Math.sin(Math.min(1, Math.abs(moment.along) / 12) * Math.PI) * 0.22
  o.rotation.order = "YXZ"
  o.rotation.set(-moment.pitch, heading, bank)
  o.position.set(0, up, up ? -0.7 : 0).applyEuler(o.rotation)
  o.position.x += Math.sin(heading) * moment.along + pos[0]
  o.position.z += Math.cos(heading) * moment.along + pos[1]
  o.position.y += (pads ? Math.max(SEA_LEVEL, heightAt(pos[0], pos[1], pads)) : SEA_LEVEL) + above + moment.lift
}

/** The figure still leans from the flight that just ended. */
let tipped = false

/** Stand a figure on the plane. Call it after placing the figure on the ground; not flying, it does nothing. */
export function ride(figure: THREE.Object3D, pads: Pad[]) {
  const { trip, moment } = travel
  if (!trip || trip.plain) {
    if (tipped) figure.rotation.set(0, figure.rotation.y, 0)
    tipped = false
    return
  }
  tipped = true
  const { x, z } = figure.position
  const y = figure.position.y
  onPlane(figure, pads, DECK * Math.min(1, moment.fold * 2) + 0.001)
  if (moment.fold >= 1) return
  // Stepping on and off: from the spot you stand on to your place on the plane.
  figure.position.set(x + (figure.position.x - x) * moment.fold, y + (figure.position.y - y) * Math.min(1, moment.fold * 2), z + (figure.position.z - z) * moment.fold)
}

/** How much of the climb the camera takes part in. The rest shows as the plane rising in the picture. */
const FOLLOW = 0.82

/** Lifts whatever camera is in charge along with the plane, so land and sea keep their own. */
export function FlightCamera() {
  useFrame(({ camera }) => {
    if (!flying() || !travel.moment.lift) return
    camera.position.y += travel.moment.lift * FOLLOW
    camera.updateMatrixWorld()
  })
  return null
}

/* ------------------------------------------------------------------- sheet */

const ALONG = 8
/** Bands across the sheet, from the keel out: plain, a teal stripe, an orange edge. */
const BANDS: { to: number; color: string; of?: "main" | "stripe" | "edge" }[] = [
  { to: CREASE, color: PALETTE.sunDisc, of: "main" },
  { to: 0.5, color: PALETTE.sunDisc, of: "main" },
  { to: 0.74, color: PALETTE.sunDisc, of: "main" },
  { to: 0.84, color: PALETTE.seaShallow, of: "stripe" },
  { to: 0.96, color: PALETTE.accent, of: "edge" },
  { to: 1, color: PALETTE.white },
]

/** Both halves of the sheet, with a function that holds it in a shape. */
function sheetGeometry() {
  const uv: [number, number, 1 | -1][] = []
  const color: number[] = []
  const c = new THREE.Color()
  let from = 0
  for (const band of BANDS) {
    c.set(band.color)
    for (const side of [1, -1] as const)
      for (let i = 0; i < ALONG; i++) {
        const [u0, u1] = [i / ALONG, (i + 1) / ALONG]
        const quad: [number, number][] = [[u0, from], [u1, from], [u0, band.to], [u0, band.to], [u1, from], [u1, band.to]]
        for (const [u, v] of side === 1 ? quad : [...quad].reverse()) {
          uv.push([u, v, side])
          color.push(c.r, c.g, c.b)
        }
      }
    from = band.to
  }
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(new Float32Array(uv.length * 3), 3)
  position.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute("position", position)
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3))
  const fold = (shape: ReturnType<typeof folding>) => {
    uv.forEach(([u, v, side], i) => {
      const [x, y, z] = shape(u, v)
      position.setXYZ(i, x * side, y, z)
    })
    position.needsUpdate = true
  }
  /** In the colours handed over (sheetCard). Every band has as many corners as the next. */
  const dress = () => {
    const colours = geometry.attributes.color as THREE.BufferAttribute
    const each = colours.count / BANDS.length
    BANDS.forEach(({ color, of }, b) => {
      c.set((of && sheetCard[of]) ?? color)
      for (let i = b * each; i < (b + 1) * each; i++) colours.setXYZ(i, c.r, c.g, c.b)
    })
    colours.needsUpdate = true
  }
  return { geometry, fold, dress }
}
