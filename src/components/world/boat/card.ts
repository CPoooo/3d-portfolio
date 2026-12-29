/**
 * The boat's shapes, cut from card: every sheet has a thickness, and its cut
 * edge is white, which is what makes it read as paper. All of it is merged into
 * two meshes (hull and sails), so the whole boat costs two draw calls.
 */
import * as THREE from "three"

import { PALETTE } from "../palette"
import { CARDS, livery, PARTS, type Colours, type Part } from "./livery"
import { holds, part as partOf, type Cut, type Point } from "./sail-cut"
import { along, BOW, DECK, DRAFT, halfWidth, MAST, sheer, STERN } from "./hull"

const CUT_EDGE = PALETTE.white

/** A colour, or the name of a part the visitor paints. */
export type Ink = Part | (string & {})

const isPart = (ink: Ink): ink is Part => (PARTS as readonly string[]).includes(ink)

/** Collects triangles with flat colours; `build` turns them into one geometry with smooth sheets and crisp edges. */
export class Card {
  private pos: number[] = []
  private col: number[] = []
  private idx: number[] = []
  private c = new THREE.Color()
  /** Which part each vertex belongs to: 0 is none, then PARTS from 1. */
  private parts: number[] = []
  private marks: { name: string; from: number }[] = []

  private ink(ink: Ink) {
    this.parts.push(isPart(ink) ? PARTS.indexOf(ink) + 1 : 0)
    this.c.set(isPart(ink) ? CARDS[livery.colours[ink]] : ink)
    this.col.push(this.c.r, this.c.g, this.c.b)
  }

  /** Everything cut from here on belongs to this piece, so that it can be moved on its own. */
  piece(name: string) {
    this.marks.push({ name, from: this.pos.length / 3 })
  }

  /** A grid of points, `rows` by `cols`, in one colour. Its corners are its own, so it never shades into its neighbours. */
  sheet(rows: number, cols: number, ink: Ink, at: (r: number, c: number) => [number, number, number], flip = false) {
    const base = this.pos.length / 3
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        this.pos.push(...at(r, k))
        this.ink(ink)
      }
    for (let r = 0; r < rows - 1; r++)
      for (let k = 0; k < cols - 1; k++) {
        const a = base + r * cols + k
        const b = a + cols
        if (flip) this.idx.push(a, b, a + 1, a + 1, b, b + 1)
        else this.idx.push(a, a + 1, b, a + 1, b + 1, b)
      }
  }

  /** Any three.js shape, its flat faces in one colour and its sides as cut edges. */
  solid(geometry: THREE.BufferGeometry, face: Ink, edge = face) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    // ExtrudeGeometry puts its two faces in group 0 and its sides in group 1.
    const faces = geometry.groups[0]?.count ?? Infinity
    const base = this.pos.length / 3
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.ink(i < faces ? face : edge)
      this.idx.push(base + i)
    }
    if (g !== geometry) g.dispose()
    geometry.dispose()
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    const end = this.pos.length / 3
    g.userData.parts = Uint8Array.from(this.parts)
    g.userData.pieces = this.marks.map(({ name, from }, i): Piece => ({ name, from, to: this.marks[i + 1]?.from ?? end }))
    return g
  }
}

/** Lets card give off some of its own colour, as if a lamp stood by it: by night paint would otherwise be hard to tell apart. */
export function lamplit(material: THREE.MeshStandardMaterial, glow: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = glow
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float uGlow;\nvoid main() {")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * uGlow;")
  }
  material.customProgramCacheKey = () => "lamplit"
  return material
}

const shade = new THREE.Color()
/** The colours of all the parts as numbers, ready for `repaint`. */
export function inks(colours: Colours) {
  const out = new Float32Array((PARTS.length + 1) * 3)
  PARTS.forEach((p, i) => shade.set(CARDS[colours[p]]).toArray(out, (i + 1) * 3))
  return out
}

/** Card is painted from stern to bow: `front` is how far the brush has come, from 0 to 1. */
export function repaint(g: THREE.BufferGeometry, from: Float32Array, to: Float32Array, front: number) {
  const parts = g.userData.parts as Uint8Array
  const colour = g.attributes.color as THREE.BufferAttribute
  const at = g.attributes.position
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i] * 3
    if (!p) continue
    const k = Math.min(1, Math.max(0, (front * 1.2 - (at.getZ(i) + 4) / 7.5) / 0.2))
    colour.setXYZ(i, from[p] + (to[p] - from[p]) * k, from[p + 1] + (to[p + 1] - from[p + 1]) * k, from[p + 2] + (to[p + 2] - from[p + 2]) * k)
  }
  colour.needsUpdate = true
}

/** A run of vertices cut under one name. */
export type Piece = { name: string; from: number; to: number }

/* -------------------------------------------------------------------- hull */

const STATIONS = 30

/** One strip of card bent round the hull. Heights are given along the boat; `out` is how far it stands proud of the hull. */
type Strip = { color: Part; low: (u: number) => number; high: (u: number) => number; out: number }

/** The hull's half width at a height: full at the top edge, drawn in toward the keel. */
function flare(u: number, y: number) {
  const t = Math.min(1, Math.max(0, (y + DRAFT) / (sheer(u) + DRAFT)))
  return halfWidth(u) * (0.5 + 0.5 * Math.pow(t, 0.55))
}

const THICK = 0.055

/** Bottom to top. Each overlaps the one below like stacked card, and the middle one is cut in waves. */
const STRIPS: Strip[] = [
  { color: "hull", low: () => -DRAFT, high: (u) => sheer(u) - 0.3, out: 0 },
  { color: "band", low: (u) => 0.1 + 0.055 * Math.cos(u * Math.PI * 2 * 7), high: (u) => sheer(u) - 0.12, out: 0.05 },
  { color: "trim", low: (u) => sheer(u) - 0.22, high: sheer, out: 0.1 },
]

function addStrip(card: Card, { color, low, high, out }: Strip) {
  for (const side of [1, -1] as const) {
    const at = (u: number, y: number, proud: number): [number, number, number] => [side * (flare(u, y) + proud), y, along(u)]
    const u = (k: number) => k / (STATIONS - 1)
    const levels = 5
    const y = (k: number, r: number) => low(u(k)) + ((high(u(k)) - low(u(k))) * r) / (levels - 1)
    card.sheet(levels, STATIONS, color, (r, k) => at(u(k), y(k, r), out + THICK), side === 1)
    card.sheet(levels, STATIONS, color, (r, k) => at(u(k), y(k, r), out), side === -1)
    card.sheet(2, STATIONS, CUT_EDGE, (r, k) => at(u(k), high(u(k)), out + (r ? 0 : THICK)), side === 1)
    card.sheet(2, STATIONS, CUT_EDGE, (r, k) => at(u(k), low(u(k)), out + (r ? THICK : 0)), side === 1)
  }
}

/** The flat floor, and the board that closes the stern. */
function addBoards(card: Card) {
  const inside = (u: number) => Math.max(0, flare(u, DECK) + 0.02)
  card.sheet(2, STATIONS, "floor", (r, k) => {
    const u = k / (STATIONS - 1)
    return [(r ? -1 : 1) * inside(u), DECK, along(u)]
  }, true)

  const stern = new THREE.Shape()
  const top = sheer(0) + 0.1
  stern.moveTo(-flare(0, -DRAFT), -DRAFT)
  stern.lineTo(flare(0, -DRAFT), -DRAFT)
  stern.lineTo(flare(0, sheer(0)) + 0.12, sheer(0) - 0.02)
  stern.quadraticCurveTo(0, top + 0.16, -flare(0, sheer(0)) - 0.12, sheer(0) - 0.02)
  stern.closePath()
  const board = new THREE.ExtrudeGeometry(stern, { depth: 0.08, bevelEnabled: false, curveSegments: 10 })
  board.translate(0, 0, STERN - 0.06)
  card.solid(board, "band", CUT_EDGE)

  // A bench by the mast and the stem post that ties the bow together.
  const bench = new THREE.BoxGeometry(flare(0.55, 0.5) * 2, 0.07, 0.34)
  bench.translate(0, 0.5, along(0.55))
  card.solid(bench, "stripe")
  const stem = new THREE.BoxGeometry(0.13, sheer(1) + DRAFT * 0.4 + 0.16, 0.16)
  stem.translate(0, (sheer(1) - DRAFT * 0.4 + 0.16) / 2, BOW + 0.03)
  card.solid(stem, CUT_EDGE)
}

/** The hull, with its mast, cut into a stack of card. The deck cuts the same one, to fold it down. */
export function cutHull(card: Card) {
  STRIPS.forEach((s) => addStrip(card, s))
  addBoards(card)
  const mast = new THREE.CylinderGeometry(0.05, 0.075, MAST.top - DECK, 10)
  mast.translate(0, (MAST.top + DECK) / 2, MAST.z)
  card.piece("mast")
  card.solid(mast, PALETTE.bark)
}

export function hullGeometry() {
  const card = new Card()
  cutHull(card)
  return card.build()
}

/* ------------------------------------------------------------------- sails */

const SAIL_THICK = 0.035
/** The card a sail is cut from, in the boat's measures (see sail-cut.ts), and where its two colours meet. */
export const CUT_SIZE = { wide: 1.95, tall: MAST.top - 0.15 - 1.25 } as const
const HEM = 0.24
/** How sharply the sail is creased, as if it had been folded once and opened. */
const CREASE = 0.24

/**
 * The sails, turning round the mast at x = z = 0. The mainsail is one sheet folded
 * along a line from the foot of the mast, with a round window cut in it.
 */
export function sailGeometry(cut: Cut | null = null) {
  const card = new Card()
  const foot = 1.25
  const head = MAST.top - 0.15
  const boom = 1.75
  // Drawn flat with +x aft, then stood up along the boat.
  const fold: [number, number] = [boom * 0.8, foot + 1.35]
  const flat = (shape: THREE.Shape, color: Part, bend = 0) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: SAIL_THICK, bevelEnabled: false, curveSegments: 18 })
    g.translate(0.06, 0, -SAIL_THICK / 2)
    if (bend) {
      const line = new THREE.Vector3(fold[0], fold[1] - foot, 0).normalize()
      g.translate(-0.06, -foot, 0)
      g.applyMatrix4(new THREE.Matrix4().makeRotationAxis(line, bend))
      g.translate(0.06, foot, 0)
    }
    g.rotateY(Math.PI / 2)
    card.solid(g, color, CUT_EDGE)
  }

  /** How far aft the sail reaches at the boom. */
  let reach = boom
  if (cut) {
    // The visitor's own: one sheet in two colours, with the window wherever it still fits.
    const shape = (points: Point[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * CUT_SIZE.wide, foot + y * CUT_SIZE.tall)))
    const [low, high] = [partOf(cut, HEM, false), partOf(cut, HEM, true)]
    if (low.length > 2) flat(shape(low), "foot")
    if (high.length > 2) {
      const sheet = shape(high)
      const size = 0.24
      const spots: Point[] = [[0.24, 0.49], [0.34, 0.6], [0.4, 0.42], [0.2, 0.68]]
      const spot = spots.find((p) => {
        const grown = high.map(([x, y]): Point => [x * CUT_SIZE.wide, y * CUT_SIZE.tall])
        return holds(grown, [p[0] * CUT_SIZE.wide, p[1] * CUT_SIZE.tall], size + 0.1)
      })
      if (spot) sheet.holes.push(new THREE.Path().absarc(spot[0] * CUT_SIZE.wide, foot + spot[1] * CUT_SIZE.tall, size, 0, Math.PI * 2, true))
      flat(sheet, "sail")
    }
    reach = Math.max(0.5, ...cut.filter(([, y]) => y < 0.3).map(([x]) => x * CUT_SIZE.wide))
  } else {
    const lower = new THREE.Shape()
    lower.moveTo(0, foot)
    lower.lineTo(boom, foot + 0.12)
    lower.quadraticCurveTo(boom * 0.98, foot + 0.8, fold[0], fold[1])
    lower.closePath()
    flat(lower, "foot", CREASE)

    const upper = new THREE.Shape()
    upper.moveTo(0, foot)
    upper.lineTo(fold[0], fold[1])
    upper.quadraticCurveTo(boom * 0.45, head - 0.7, 0, head)
    upper.closePath()
    const window = new THREE.Path()
    window.absarc(0.46, foot + 1.42, 0.24, 0, Math.PI * 2, true)
    upper.holes.push(window)
    flat(upper, "sail")
  }

  const spar = new THREE.CylinderGeometry(0.035, 0.035, reach + 0.15, 8)
  spar.rotateX(Math.PI / 2)
  spar.translate(0, foot - 0.03, -(reach + 0.1) / 2)
  card.solid(spar, PALETTE.bark)

  // A swallow-tailed pennant, always trailing aft.
  const flag = new THREE.Shape()
  flag.moveTo(0, head + 0.1)
  flag.lineTo(0.85, head + 0.22)
  flag.lineTo(0.62, head + 0.34)
  flag.lineTo(0.85, head + 0.46)
  flag.lineTo(0, head + 0.52)
  flag.closePath()
  flat(flag, "flag")
  return card.build()
}

/** A round of foam with a cut-out, scalloped edge, lying flat. */
export function foamGeometry() {
  const s = new THREE.Shape()
  const bumps = 7
  const steps = bumps * 4
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const r = 0.86 + 0.14 * Math.abs(Math.sin((a * bumps) / 2))
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.moveTo(r, 0)
  }
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2)
}
