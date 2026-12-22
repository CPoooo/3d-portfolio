import { PALETTE as P } from "@/components/world/palette"
import { EDGE_WHITE } from "./art"
import { type Camera, type Dot, project } from "./camera"
import { TAU } from "./math"

/**
 * The kart: a few flat pieces of folded card, turned and drawn from back to
 * front. The driver is the island's own explorer.
 */
export type Pose = { x: number; y: number; z: number; nose: number; /** Leans into a bend. */ roll: number; /** Nose up or down. */ tip: number; /** Front wheels. */ steer: number }

type P3 = readonly [forward: number, right: number, up: number]
type Paint = { body: string; side: string; deck: string; trim: string; wheel: string; suit: string; visor: string; edge: string }

export const KART: Paint = { body: P.skyTop, side: P.seaDeep, deck: P.white, trim: P.accent, wheel: P.visor, suit: P.suit, visor: P.visor, edge: EDGE_WHITE }
/** Tracing paper. */
export const GHOST: Paint = { body: P.skyHorizon, side: P.cloudShade, deck: P.white, trim: P.white, wheel: P.cloudShade, suit: P.white, visor: P.cloudShade, edge: P.seaDeep }

const mirror = (points: P3[]): P3[] => points.map(([f, r, u]) => [f, -r, u])
const SIDE: P3[] = [[1.35, 0.4, 0.16], [1.35, 0.4, 0.34], [0.3, 0.62, 0.66], [-1.1, 0.66, 0.74], [-1.1, 0.66, 0.2]]
const FLOOR: P3[] = [[1.35, -0.4, 0.16], [1.35, 0.4, 0.16], [-1.1, 0.66, 0.2], [-1.1, -0.66, 0.2]]

const PLATES: [keyof Paint, P3[]][] = [
  ["side", FLOOR],
  ["side", SIDE],
  ["side", mirror(SIDE)],
  ["body", [[1.35, -0.4, 0.34], [1.35, 0.4, 0.34], [0.3, 0.62, 0.66], [0.3, -0.62, 0.66]]],
  ["trim", [[1.36, -0.12, 0.36], [1.36, 0.12, 0.36], [0.3, 0.18, 0.69], [0.3, -0.18, 0.69]]],
  ["trim", [[1.35, -0.4, 0.16], [1.35, 0.4, 0.16], [1.35, 0.4, 0.34], [1.35, -0.4, 0.34]]],
  ["deck", [[0.3, -0.62, 0.66], [0.3, 0.62, 0.66], [-1.1, 0.66, 0.74], [-1.1, -0.66, 0.74]]],
  ["body", [[-1.1, -0.66, 0.2], [-1.1, 0.66, 0.2], [-1.1, 0.66, 0.74], [-1.1, -0.66, 0.74]]],
  ["trim", [[-1.12, -0.3, 0.36], [-1.12, 0.3, 0.36], [-1.12, 0.3, 0.56], [-1.12, -0.3, 0.56]]],
  // The tail: one strip folded up at both ends.
  ["trim", [[-1.35, -0.85, 1.12], [-1.35, 0.85, 1.12], [-0.92, 0.85, 1.22], [-0.92, -0.85, 1.22]]],
  ["side", [[-1.35, 0.85, 1.36], [-0.92, 0.85, 1.46], [-0.92, 0.85, 1.05], [-1.35, 0.85, 0.95]]],
  ["side", [[-1.35, -0.85, 1.36], [-0.92, -0.85, 1.46], [-0.92, -0.85, 1.05], [-1.35, -0.85, 0.95]]],
  ["deck", [[-1.1, 0.45, 0.72], [-1.1, 0.35, 0.72], [-1.1, 0.35, 1.16], [-1.1, 0.45, 1.16]]],
  ["deck", [[-1.1, -0.45, 0.72], [-1.1, -0.35, 0.72], [-1.1, -0.35, 1.16], [-1.1, -0.45, 1.16]]],
]
const WHEELS = [[0.82, 0.62, 0.3], [0.82, -0.88, 0.3], [-0.72, 0.68, 0.36], [-0.72, -1.0, 0.36]] as const
const WHEEL_WIDTH = [0.26, 0.32] as const

/** The outline around a set of points, in order. */
function hull(dots: Dot[]): Dot[] {
  const p = [...dots].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: Dot[]) => {
    const out: Dot[] = []
    for (const d of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]]
        if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) break
        out.pop()
      }
      out.push(d)
    }
    return out.slice(0, -1)
  }
  return [...half(p), ...half(p.reverse())]
}

export function drawKart(c: CanvasRenderingContext2D, cam: Camera, pose: Pose, paint: Paint, size: number) {
  const [cos, sin] = [Math.cos(pose.nose), Math.sin(pose.nose)]
  const put = ([f, r, u]: P3): Dot => {
    const up = (u + r * pose.roll + f * pose.tip) * size
    return project(cam, pose.x + (f * cos - r * sin) * size, pose.y + (f * sin + r * cos) * size, pose.z + Math.max(up, 0))
  }
  const jobs: { depth: number; draw(): void }[] = []
  const fill = (dots: Dot[], colour: string, edge = true) => {
    c.beginPath()
    for (const d of dots) c.lineTo(d[0], d[1])
    c.closePath()
    c.fillStyle = colour
    c.fill()
    if (edge) c.stroke()
  }
  c.strokeStyle = paint.edge
  c.lineJoin = "round"
  const px = put([0, 0, 0.5])[2] * size
  c.lineWidth = Math.max(0.6, px * 0.045)

  for (const [colour, points] of PLATES) {
    const dots = points.map(put)
    jobs.push({ depth: dots.reduce((s, d) => s + d[3], 0) / dots.length, draw: () => fill(dots, paint[colour]) })
  }
  WHEELS.forEach(([f, r, radius], w) => {
    const wide = WHEEL_WIDTH[w > 1 ? 1 : 0]
    const turn = w < 2 ? pose.steer * 0.45 : 0
    const [tc, ts] = [Math.cos(turn), Math.sin(turn)]
    const disc = (side: number, rad: number) =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * TAU
        const [along, across] = [Math.cos(a) * rad, side - wide / 2]
        return put([f + along * tc - across * ts, r + wide / 2 + along * ts + across * tc, radius + Math.sin(a) * rad])
      })
    const [inner, outer] = [disc(0, radius), disc(wide, radius)]
    const near = inner[0][3] < outer[0][3] ? 0 : wide
    jobs.push({
      depth: put([f, r + wide / 2, radius])[3],
      draw: () => {
        fill(hull([...inner, ...outer]), paint.wheel)
        fill(disc(near, radius * 0.45), paint.deck, false)
      },
    })
  })
  jobs.push({
    depth: put([-0.3, 0, 1])[3],
    draw: () => {
      const seat = put([-0.35, 0, 0.95])
      const head = put([-0.28, 0, 1.52])
      const ball = (d: Dot, r: number, colour: string) => {
        c.beginPath()
        c.arc(d[0], d[1], Math.max(d[2] * r * size, 0.5), 0, TAU)
        c.fillStyle = colour
        c.fill()
        c.stroke()
      }
      ball(seat, 0.4, paint.suit)
      fill([put([-0.62, -0.25, 0.75]), put([-0.62, 0.25, 0.75]), put([-0.62, 0.25, 1.15]), put([-0.62, -0.25, 1.15])], paint.trim)
      ball(head, 0.44, paint.suit)
      const front = Math.cos(pose.nose - cam.yaw) < 0.1
      if (front) fill([-0.9, -0.5, 0, 0.5, 0.9].flatMap((a) => [put([-0.28 + Math.cos(a) * 0.42, Math.sin(a) * 0.42, 1.66])]).concat([0.9, 0.5, 0, -0.5, -0.9].map((a) => put([-0.28 + Math.cos(a) * 0.42, Math.sin(a) * 0.42, 1.36]))), paint.visor, false)
      else fill([put([-0.7, -0.09, 1.3]), put([-0.7, 0.09, 1.3]), put([-0.36, 0.09, 1.95]), put([-0.36, -0.09, 1.95])], paint.trim, false)
    },
  })
  jobs.sort((a, b) => b.depth - a.depth)
  for (const job of jobs) job.draw()
}
