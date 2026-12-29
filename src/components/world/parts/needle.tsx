"use client"

import { useMemo } from "react"
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { NEEDLE, walkway } from "../land"
import { FINISH, PALETTE } from "../palette"
import { fuse, paintedGlow, type Piece } from "./toy-kit"
import { useGroundTap } from "./use-ground-tap"

const { foot, top, turns, half, at } = NEEDLE
/** Slices of the walkway for each time round, and bands of rock down each wall. */
const SLICES = 60
const BANDS = 5
const STAIRS = 170
const LAMPS = 24

/** The walkway, the walls under it and the flat top, exactly where land.ts says the ground is. */
function rock() {
  const pos: number[] = []
  const col: number[] = []
  const strata = [PALETTE.mesaDark, PALETTE.mesa, PALETTE.mesaLight, PALETTE.mesa].map((c) => new THREE.Color(c))
  const [tread, cap] = [new THREE.Color(PALETTE.mesaCap), new THREE.Color(PALETTE.coast)]
  type Corner = [r: number, a: number, y: number]
  const put = ([r, a, y]: Corner, c: THREE.Color) => {
    pos.push(Math.sin(a) * r, y, Math.cos(a) * r)
    c.toArray(col, col.length)
  }
  /** Seen from outside or above: a is the low or outer corner on the left. */
  const quad = (a: Corner, b: Corner, c: Corner, d: Corner, low: THREE.Color, high = low) => {
    for (const at of [a, b]) put(at, low)
    put(c, high)
    put(b, low)
    for (const at of [d, c]) put(at, high)
  }
  const n = Math.round(turns * SLICES)
  for (let i = 0; i < n; i++) {
    const [p, q] = [walkway(i / n), walkway((i + 1) / n)]
    const [po, qo, pi, qi] = [p.radius + half, q.radius + half, p.radius - half, q.radius - half]
    quad([po, p.angle, p.height], [qo, q.angle, q.height], [pi, p.angle, p.height], [qi, q.angle, q.height], tread)
    // Down to the turn below, or to the ground.
    const under = (t: number) => (t > 1 / turns ? walkway(t - 1 / turns).height : foot - 0.4)
    const [pu, qu] = [under(i / n), under((i + 1) / n)]
    for (let b = 0; b < BANDS; b++) {
      const [s, e] = [b / BANDS, (b + 1) / BANDS]
      // The layers wind up with the walkway, like the stripes on a shell.
      const c = strata[b % strata.length]
      // A little proud of the wall in the middle, so it isn't a pipe.
      const out = (k: number) => 0.16 * Math.sin(k * Math.PI)
      quad([po + out(s), p.angle, pu + (p.height - pu) * s], [qo + out(s), q.angle, qu + (q.height - qu) * s], [po + out(e), p.angle, pu + (p.height - pu) * e], [qo + out(e), q.angle, qu + (q.height - qu) * e], c)
    }
    // Round the last turn, up to the flat top.
    if (i / n >= 1 - 1 / turns) {
      quad([pi, p.angle, p.height], [qi, q.angle, q.height], [pi, p.angle, top], [qi, q.angle, top], strata[1])
      quad([pi, p.angle, top], [qi, q.angle, top], [0, 0, top], [0, 0, top], cap)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** Radius of the ring on top, and how thick it is. Its lowest part is let into the stone, so the way through is level. */
const RING = { radius: 4.6, thick: 0.95 }
const RING_AT = top + RING.radius - RING.thick - 0.04

/** Low steps along the walkway, and the ring: everything on it made of cut stone. */
function stonework() {
  const pieces: Piece[] = [
    { shape: new THREE.TorusGeometry(RING.radius, RING.thick, 12, 44), color: PALETTE.mesaLight, at: [0, RING_AT, 0] },
    { shape: new THREE.TorusGeometry(RING.radius, RING.thick * 1.06, 10, 8, 0.5), color: PALETTE.accent, at: [0, RING_AT, 0], turn: [0, 0, Math.PI / 2 - 0.25] },
  ]
  for (let i = 1; i < STAIRS; i++) {
    const { angle, radius, height } = walkway(i / STAIRS)
    pieces.push({ shape: new THREE.BoxGeometry(half * 1.75, 0.16, 0.3), color: i % 2 ? "#fbe3bd" : PALETTE.mesaCap, at: [Math.sin(angle) * radius, height - 0.03, Math.cos(angle) * radius], turn: [0, angle, 0] })
  }
  return fuse(pieces)
}

const lamps = () =>
  fuse(
    Array.from({ length: LAMPS }, (_, i) => {
      const { angle, radius, height } = walkway((i + 0.5) / LAMPS)
      const r = radius + half - 0.14
      return { shape: new THREE.IcosahedronGeometry(0.17, 0), color: "#ffc24a", at: [Math.sin(angle) * r, height + 0.2, Math.cos(angle) * r] as [number, number, number] }
    })
  )

/** The Needle: a red tower in the middle of the land, with a way up its outside and a ring on top (spec 42). */
export function Needle() {
  const parts = useMemo(() => ({ stone: mergeGeometries([rock(), stonework()]), lamps: lamps() }), [])
  const mats = useMemo(
    () => ({
      rock: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.rock.roughness }),
      lamp: paintedGlow(),
    }),
    []
  )
  const tap = useGroundTap()
  return (
    <group position={[at[0], 0, at[1]]}>
      <mesh geometry={parts.stone} material={mats.rock} castShadow receiveShadow {...tap} />
      <mesh geometry={parts.lamps} material={mats.lamp} />
    </group>
  )
}
