import { PALETTE as P } from "@/components/world/palette"
import { KINDS, type Kind } from "./rules"
import type { Creature } from "./sim"
import { SHADOW, alpha, both, disc, mix, poly, type Ctx } from "./paper"

/**
 * The folded creatures. Each is drawn in a space where 1 is its half-width and
 * down is the way it swims, so it always faces the beach.
 */
type Facet = readonly [Path2D, string]
type Cutout = { edge: Path2D; facets: Facet[] }

const flip = (p: number[]) => p.map((v, i) => (i % 2 ? v : -v))
/** The same facet on both sides, one lighter, the way a crease catches light. */
const pair = (p: number[], dark: string, light: string): Facet[] => [
  [poly(...p), light],
  [poly(...flip(p)), dark],
]

const cut = (facets: Facet[]): Cutout => ({ edge: both(...facets.map(([path]) => path)), facets })

const INK = P.visor
const navy = mix(P.visor, P.seaDeep, 0.3)

const ring = (points: number, outer: number, inner: number) => {
  const p: number[] = []
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    const r = i % 2 ? inner : outer
    p.push(Math.cos(a) * r, Math.sin(a) * r)
  }
  return p
}

function makeCutouts() {
  const shell = [0, -0.86, 0.66, -0.46, 0.7, 0.3, 0.32, 0.7, 0, 0.74]
  return {
    fold: cut([
      ...pair([0, -0.3, 0.52, -1, 0.2, -0.98, 0, -0.72], P.mesaDark, P.mesa),
      ...pair([0, 1, 0.74, 0.06, 0.34, -0.42, 0, -0.52], P.mesa, P.accent),
      ...pair([0.74, 0.06, 0.34, -0.42, 0.26, 0.02], P.mesaDark, P.mesaLight),
    ]),
    dart: cut([
      ...pair([0, 1.05, 0.6, -0.86, 0.16, -0.62, 0, -0.2], P.cloudShade, P.white),
      ...pair([0, 1.05, 0.2, -0.62, 0, -0.96], P.accent, mix(P.accent, P.white, 0.35)),
    ]),
    crab: cut([
      ...pair([0.42, 0.1, 0.98, 0.22, 0.9, 0.86, 0.7, 0.52, 0.5, 0.8], P.mesaDark, P.mesa),
      ...pair([0, -0.62, 0.42, -0.56, 0.74, -0.14, 0.46, 0.36, 0, 0.42], P.mesa, mix(P.mesa, P.white, 0.22)),
      ...pair([0, -0.3, 0.34, -0.14, 0, 0.02], P.mesaDark, P.mesa),
    ]),
    puffer: cut([
      [poly(...ring(11, 1, 0.76)), P.leaf],
      [poly(...ring(11, 0.76, 0.7)), P.leafLight],
      [poly(-0.62, 0.34, 0.62, 0.34, 0.36, 0.68, 0, 0.78, -0.36, 0.68), P.white],
    ]),
    turtle: cut([
      ...pair([0.42, 0.32, 1, 0.72, 0.62, 0.86, 0.26, 0.6], P.leaf, P.leafLight),
      ...pair([0.42, -0.5, 0.86, -0.86, 0.56, -0.94, 0.2, -0.7], P.leaf, P.leafLight),
      [poly(-0.26, 0.56, 0.26, 0.56, 0.22, 1, 0, 1.08, -0.22, 1), P.leafLight],
      ...pair(shell, mix(P.grassDeep, P.visor, 0.42), mix(P.grassDeep, P.visor, 0.26)),
      ...pair([0, -0.5, 0.36, -0.26, 0.36, 0.2, 0, 0.42], P.grassDeep, P.grass),
    ]),
    turtleBelly: cut([
      ...pair([0.42, 0.32, 1, 0.62, 0.66, 0.84, 0.26, 0.6], P.leaf, P.leafLight),
      ...pair([0.42, -0.5, 0.92, -0.78, 0.6, -0.94, 0.2, -0.7], P.leaf, P.leafLight),
      [poly(-0.26, 0.56, 0.26, 0.56, 0.22, 1, 0, 1.08, -0.22, 1), P.leafLight],
      ...pair(shell, P.mesaLight, P.mesaCap),
      [poly(-0.5, -0.2, 0.5, -0.2, 0.52, -0.1, -0.52, -0.1), P.mesaLight],
      [poly(-0.5, 0.16, 0.5, 0.16, 0.46, 0.26, -0.46, 0.26), P.mesa],
    ]),
    whale: cut([
      ...pair([0, -0.86, 0.12, -1.3, 0.5, -1.55, 0.36, -1.14, 0.1, -0.8], navy, mix(navy, P.white, 0.14)),
      ...pair([0.78, -0.1, 1.16, 0.26, 1.02, 0.5, 0.7, 0.36], navy, mix(navy, P.white, 0.2)),
      ...pair([0, -0.96, 0.44, -0.86, 0.88, -0.4, 0.96, 0.12, 0.66, 0.72, 0.24, 1, 0, 1.02], navy, mix(navy, P.white, 0.12)),
      [poly(-0.6, 0.42, 0.6, 0.42, 0.42, 0.86, 0, 0.98, -0.42, 0.86), P.white],
      ...[-0.36, -0.12, 0.12, 0.36].map((x): Facet => [poly(x - 0.025, 0.46, x + 0.025, 0.46, x * 0.8 + 0.02, 0.84, x * 0.8 - 0.02, 0.84), P.cloudShade]),
    ]),
  }
}

let cutouts: ReturnType<typeof makeCutouts> | null = null

/** Where each one's eyes sit: across, down, size. */
const EYES: Record<Kind, readonly [number, number, number]> = {
  fold: [0.2, 0.32, 0.15],
  dart: [0.16, 0.3, 0.11],
  crab: [0.22, 0.34, 0.16],
  puffer: [0.32, 0.12, 0.17],
  turtle: [0.12, 0.84, 0.09],
  whale: [0.56, 0.2, 0.07],
}

/** `stretch` undoes the whale's flattening, so its eyes stay round. */
function eyes(ctx: Ctx, kind: Kind, stranded: boolean, stretch: number) {
  const [x, down, r] = EYES[kind]
  const y = down / stretch
  ctx.scale(1, stretch)
  for (const side of [-1, 1]) {
    disc(ctx, side * x, y, r, P.white)
    if (stranded && kind !== "crab") {
      // Out of water: two crossed creases for eyes.
      ctx.strokeStyle = INK
      ctx.lineWidth = r * 0.42
      ctx.beginPath()
      const d = r * 0.5
      ctx.moveTo(side * x - d, y - d)
      ctx.lineTo(side * x + d, y + d)
      ctx.moveTo(side * x + d, y - d)
      ctx.lineTo(side * x - d, y + d)
      ctx.stroke()
    } else disc(ctx, side * x * 0.94, y + r * 0.3, r * 0.56, INK)
  }
}

function crabLegs(ctx: Ctx, time: number) {
  ctx.strokeStyle = P.mesaDark
  ctx.lineWidth = 0.1
  ctx.beginPath()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lift = Math.sin(time * 14 + i * 2 + side) * 0.07
      ctx.moveTo(side * 0.5, -0.36 + i * 0.2)
      ctx.lineTo(side * 0.86, -0.56 + i * 0.22 + lift)
      ctx.lineTo(side * 1, -0.3 + i * 0.22 + lift)
    }
  }
  ctx.stroke()
}

/** Draws one creature with its middle at 0, 0. `rx` and `ry` are half sizes in pixels. */
export function drawCreature(ctx: Ctx, c: Creature, rx: number, ry: number, time: number, still: boolean) {
  cutouts ??= makeCutouts()
  const { kind, stranded } = c
  const shape = kind === "turtle" && stranded ? cutouts.turtleBelly : cutouts[kind]
  const own = time + c.id * 1.7
  ctx.save()
  const walking = kind === "crab"
  if (!still) {
    if (stranded && !walking) ctx.rotate(Math.sin(own * 13) * 0.13 + (c.id % 2 ? 0.3 : -0.3) * (kind === "whale" ? 0.15 : 1))
    else ctx.rotate(Math.sin(own * 3) * 0.09)
  }
  const jolt = Math.max(0, 1 - c.sinceHit / 0.14)
  const swell = kind === "puffer" ? 1 + (1 - c.hp / c.maxHp) * 0.24 : 1
  ctx.scale(rx * swell * (1 + jolt * 0.16), ry * swell * (1 - jolt * 0.14))
  ctx.lineJoin = "round"

  ctx.save()
  ctx.translate(0.07, stranded ? 0.1 : 0.17)
  ctx.fillStyle = SHADOW
  ctx.fill(shape.edge)
  ctx.restore()

  if (kind === "crab") crabLegs(ctx, still ? 0 : own)
  ctx.strokeStyle = P.white
  ctx.lineWidth = kind === "whale" ? 0.07 : 0.17
  ctx.stroke(shape.edge)
  for (const [path, fill] of shape.facets) {
    ctx.fillStyle = fill
    ctx.fill(path)
  }
  if (kind === "puffer") disc(ctx, 0, 0.48, 0.09, INK)
  ctx.save()
  eyes(ctx, kind, stranded, rx / ry)
  ctx.restore()
  if (jolt > 0) {
    ctx.fillStyle = alpha(P.white, jolt * 0.75)
    ctx.fill(shape.edge)
  }
  ctx.restore()
}

/** How big a creature is on the page. Everything but the whale fits one lane. */
export function halfSize(kind: Kind, lane: number, unit: number): readonly [number, number] {
  if (kind === "whale") return [lane * KINDS.whale.half * 0.92, unit * KINDS.whale.reach * 1.3]
  const r = Math.min(lane * 0.4, unit * 6.4)
  return [r, r]
}
