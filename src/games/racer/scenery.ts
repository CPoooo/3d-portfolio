import { seeded } from "@/lib/random"
import { TAU, type Vec } from "./math"
import { type Biome, EDGE, ROAD, type Track, at, beside } from "./tracks"

/**
 * What stands around each track, worked out once from the track's seed. Pure,
 * so a test can prove that nothing is ever planted on the road.
 */
export type PropKind =
  | "tree" | "pine" | "bush" | "tuft" | "flower" | "rock" | "house"
  | "cactus" | "mesa" | "redrock" | "windmill"
  | "palm" | "lighthouse" | "parasol" | "boat"

export type Prop = { kind: PropKind; x: number; y: number; size: number }

/** A low piece of card that stands along the edge of the track. */
export type Card = { from: Vec; to: Vec; height: number; /** 1 points right, -1 left, 0 is plain. */ arrow: -1 | 0 | 1; tint: 0 | 1 }

export type Island = {
  /** Paper sheets, from the lowest to the highest. */
  shallows: Vec[]
  beach: Vec[]
  ground: Vec[]
  patches: Vec[][]
  /** Both sides of the slow strip and of the road. */
  verge: [Vec[], Vec[]]
  road: [Vec[], Vec[]]
  /** The water under the jump, and the ramp before it. */
  gap: Vec[] | null
  dashes: Vec[][]
  cards: Card[]
  props: Prop[]
}

/** Half the width each piece needs, so it keeps clear of the track. */
export const ROOM: Record<PropKind, number> = {
  tree: 2.4, pine: 1.8, bush: 1.4, tuft: 0.7, flower: 0.5, rock: 1.4, house: 4, cactus: 1.6, mesa: 8, redrock: 2.2,
  windmill: 3.5, palm: 2.6, lighthouse: 3, parasol: 1.8, boat: 3,
}

const MIX: Record<Biome, { big: PropKind[]; heroes: PropKind[]; small: PropKind[] }> = {
  meadow: { big: ["tree", "pine", "tree", "bush"], heroes: ["house", "windmill"], small: ["tuft", "flower", "tuft", "flower", "rock"] },
  mesa: { big: ["cactus", "redrock", "cactus"], heroes: ["mesa", "mesa", "mesa", "windmill"], small: ["rock", "tuft", "cactus"] },
  coast: { big: ["palm", "palm", "rock", "parasol"], heroes: ["lighthouse", "house"], small: ["tuft", "rock", "parasol"] },
}

/** Distance from a point to the centre line. */
export function clearance(track: Track, x: number, y: number) {
  let best = Infinity
  for (const p of track.line2d) best = Math.min(best, (p[0] - x) ** 2 + (p[1] - y) ** 2)
  return Math.sqrt(best)
}

/** Uneven, straight-edged outline: scissors rather than a compass. */
function blob(x: number, y: number, r: (a: number) => number, sides: number, rough: number, rnd: () => number): Vec[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU
    const reach = r(a) * (1 + (rnd() - 0.5) * rough)
    return [x + Math.cos(a) * reach, y + Math.sin(a) * reach]
  })
}

export function buildIsland(track: Track): Island {
  const rnd = seeded(track.seed)
  const n = track.line2d.length
  const ring = (side: number) => track.line2d.map((_, i) => beside(track, i, side))
  const mid: Vec = [0, 1].map((j) => track.line2d.reduce((s, p) => s + p[j], 0) / n) as unknown as Vec
  // How far the track reaches in each direction, plus room to stand things on.
  const reach = (a: number) => Math.max(...track.line2d.map((p) => (p[0] - mid[0]) * Math.cos(a) + (p[1] - mid[1]) * Math.sin(a)))
  const land = track.biome === "coast" ? 13 : 17
  const sheet = (extra: number, rough: number) => blob(mid[0], mid[1], (a) => reach(a) + land + extra, 64, rough, rnd)
  const ground = sheet(0, 0.05)
  const beach = sheet(5, 0.04)
  const shallows = sheet(13, 0.05)

  const props: Prop[] = []
  const place = (kind: PropKind, size: number, spacing: number, sea = false) => {
    for (let tries = 0; tries < 60; tries++) {
      const a = rnd() * TAU
      const r = sea ? reach(a) + land + 20 + rnd() * 16 : (reach(a) + land - 3) * Math.sqrt(rnd())
      const [x, y] = [mid[0] + Math.cos(a) * r, mid[1] + Math.sin(a) * r]
      const own = ROOM[kind] * size
      if (!sea && clearance(track, x, y) < EDGE + own + 0.8) continue
      if (props.some((p) => Math.hypot(p.x - x, p.y - y) < (ROOM[p.kind] * p.size + own) * spacing)) continue
      props.push({ kind, x, y, size })
      return
    }
  }
  const mix = MIX[track.biome]
  const vary = (from: number, by: number) => from + rnd() * by
  mix.heroes.forEach((kind) => place(kind, vary(0.9, 0.25), 1))
  for (let i = 0; i < 46; i++) place(mix.big[i % mix.big.length], vary(0.8, 0.5), 0.85)
  for (let i = 0; i < 70; i++) place(mix.small[i % mix.small.length], vary(0.8, 0.5), 0.9)
  for (let i = 0; i < 4; i++) place("boat", vary(0.9, 0.3), 2, true)

  const patches = Array.from({ length: 9 }, () => {
    const a = rnd() * TAU
    const r = reach(a) * Math.sqrt(rnd())
    const size = vary(5, 8)
    return blob(mid[0] + Math.cos(a) * r, mid[1] + Math.sin(a) * r, () => size, 11, 0.35, rnd)
  })

  const cards: Card[] = []
  const every = 5
  const count = Math.floor(n / every)
  for (let c = 0; c < count; c++) {
    const i = Math.round((c * n) / count)
    // Plain cards both sides. On the outside of a real bend, bigger ones with an arrow.
    const bend = at(track.bend, i + 2)
    const sharp = Math.abs(bend) > 0.062
    for (const side of [-1, 1] as const) {
      const outside = sharp && Math.sign(bend) !== side
      if (outside && c % 2) continue
      const reachOut = side * (EDGE + 0.55)
      cards.push({
        from: beside(track, i, reachOut),
        to: beside(track, i + (outside ? 5 : 3), reachOut),
        height: outside ? 2 : 0.6,
        arrow: outside ? (Math.sign(bend) as 1 | -1) : 0,
        tint: ((c + (side > 0 ? 1 : 0)) % 2) as 0 | 1,
      })
    }
  }

  const strip = (from: number, to: number, half: number): Vec[] => {
    const steps = Array.from({ length: 6 }, (_, k) => Math.round((from + ((to - from) * k) / 5) / track.step))
    return [...steps.map((i) => beside(track, i, -half)), ...steps.reverse().map((i) => beside(track, i, half))]
  }
  const wet = track.rampAt < 0 ? null : strip(track.rampAt + 2, track.rampAt + 9.5, EDGE)
  const dashes: Vec[][] = []
  for (let d = 6; d < track.length - 4; d += 6) {
    if (track.rampAt >= 0 && d > track.rampAt - 6 && d < track.rampAt + 11) continue
    dashes.push(strip(d, d + 2, 0.13))
  }
  return {
    shallows, beach, ground, patches, cards, props, dashes,
    verge: [ring(EDGE + 0.9), ring(-EDGE - 0.9)],
    road: [ring(ROAD), ring(-ROAD)],
    gap: wet,
  }
}
