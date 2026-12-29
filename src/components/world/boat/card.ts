/**
 * The boat's shapes, cut from card: every sheet has a thickness, and its cut
 * edge is white, which is what makes it read as paper. All of it is merged into
 * two meshes (hull and sails), so the whole boat costs two draw calls.
 */
import * as THREE from "three"

import { PALETTE } from "../palette"
import { along, BOW, DECK, DRAFT, halfWidth, MAST, sheer, STERN } from "./hull"

const CUT_EDGE = PALETTE.white

/** Collects triangles with flat colours; `build` turns them into one geometry with smooth sheets and crisp edges. */
export class Card {
  private pos: number[] = []
  private col: number[] = []
  private idx: number[] = []
  private c = new THREE.Color()
  private marks: { name: string; from: number }[] = []

  /** Everything cut from here on belongs to this piece, so that it can be moved on its own. */
  piece(name: string) {
    this.marks.push({ name, from: this.pos.length / 3 })
  }

  /** A grid of points, `rows` by `cols`, in one colour. Its corners are its own, so it never shades into its neighbours. */
  sheet(rows: number, cols: number, color: string, at: (r: number, c: number) => [number, number, number], flip = false) {
    const base = this.pos.length / 3
    this.c.set(color)
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        this.pos.push(...at(r, k))
        this.col.push(this.c.r, this.c.g, this.c.b)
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
  solid(geometry: THREE.BufferGeometry, face: string, edge = face) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    // ExtrudeGeometry puts its two faces in group 0 and its sides in group 1.
    const faces = geometry.groups[0]?.count ?? Infinity
    const base = this.pos.length / 3
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.c.set(i < faces ? face : edge)
      this.col.push(this.c.r, this.c.g, this.c.b)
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
    g.userData.pieces = this.marks.map(({ name, from }, i): Piece => ({ name, from, to: this.marks[i + 1]?.from ?? end }))
    return g
  }
}

/** A run of vertices cut under one name. */
export type Piece = { name: string; from: number; to: number }

/* -------------------------------------------------------------------- hull */

const STATIONS = 30

/** One strip of card bent round the hull. Heights are given along the boat; `out` is how far it stands proud of the hull. */
type Strip = { color: string; low: (u: number) => number; high: (u: number) => number; out: number }

/** The hull's half width at a height: full at the top edge, drawn in toward the keel. */
function flare(u: number, y: number) {
  const t = Math.min(1, Math.max(0, (y + DRAFT) / (sheer(u) + DRAFT)))
  return halfWidth(u) * (0.5 + 0.5 * Math.pow(t, 0.55))
}

const THICK = 0.055

/** Bottom to top. Each overlaps the one below like stacked card, and the middle one is cut in waves. */
const STRIPS: Strip[] = [
  { color: PALETTE.mesaDark, low: () => -DRAFT, high: (u) => sheer(u) - 0.3, out: 0 },
  { color: PALETTE.accent, low: (u) => 0.1 + 0.055 * Math.cos(u * Math.PI * 2 * 7), high: (u) => sheer(u) - 0.12, out: 0.05 },
  { color: PALETTE.sunDisc, low: (u) => sheer(u) - 0.22, high: sheer, out: 0.1 },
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
  card.sheet(2, STATIONS, PALETTE.path, (r, k) => {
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
  card.solid(board, PALETTE.accent, CUT_EDGE)

  // A bench by the mast and the stem post that ties the bow together.
  const bench = new THREE.BoxGeometry(flare(0.55, 0.5) * 2, 0.07, 0.34)
  bench.translate(0, 0.5, along(0.55))
  card.solid(bench, PALETTE.sunDisc)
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
/** How sharply the sail is creased, as if it had been folded once and opened. */
const CREASE = 0.24

/**
 * The sails, turning round the mast at x = z = 0. The mainsail is one sheet folded
 * along a line from the foot of the mast, with a round window cut in it.
 */
export function sailGeometry() {
  const card = new Card()
  const foot = 1.25
  const head = MAST.top - 0.15
  const boom = 1.75
  // Drawn flat with +x aft, then stood up along the boat.
  const fold: [number, number] = [boom * 0.8, foot + 1.35]
  const flat = (shape: THREE.Shape, color: string, bend = 0) => {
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

  const lower = new THREE.Shape()
  lower.moveTo(0, foot)
  lower.lineTo(boom, foot + 0.12)
  lower.quadraticCurveTo(boom * 0.98, foot + 0.8, fold[0], fold[1])
  lower.closePath()
  flat(lower, PALETTE.sunDisc, CREASE)

  const upper = new THREE.Shape()
  upper.moveTo(0, foot)
  upper.lineTo(fold[0], fold[1])
  upper.quadraticCurveTo(boom * 0.45, head - 0.7, 0, head)
  upper.closePath()
  const window = new THREE.Path()
  window.absarc(0.46, foot + 1.42, 0.24, 0, Math.PI * 2, true)
  upper.holes.push(window)
  flat(upper, PALETTE.white)

  const spar = new THREE.CylinderGeometry(0.035, 0.035, boom + 0.15, 8)
  spar.rotateX(Math.PI / 2)
  spar.translate(0, foot - 0.03, -(boom + 0.1) / 2)
  card.solid(spar, PALETTE.bark)

  // A swallow-tailed pennant, always trailing aft.
  const flag = new THREE.Shape()
  flag.moveTo(0, head + 0.1)
  flag.lineTo(0.85, head + 0.22)
  flag.lineTo(0.62, head + 0.34)
  flag.lineTo(0.85, head + 0.46)
  flag.lineTo(0, head + 0.52)
  flag.closePath()
  flat(flag, PALETTE.accent)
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
