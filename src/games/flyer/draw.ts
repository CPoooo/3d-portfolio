import { PALETTE } from "@/components/world/palette"
import type { Cloud, Gust, Pine, Star } from "./course"
import { FIELD, speedAt, type Wind } from "./flight"
import { TREETOPS, type Run } from "./game"
import { blend, hourAt, lay, SHADOW, shape, type Hour, type Paper, type Pen } from "./paper"

/**
 * The toy theatre. Everything is a flat sheet with a shadow: painted hills at
 * the back, clouds on strings from the valance, folded pines at the front.
 */

/** How the field sits on the screen. */
export type Stage = {
  w: number
  h: number
  /** Pixels in one unit. */
  s: number
  /** Screen height of the ground line. */
  ground: number
  /** Where the glider flies, from the left. */
  left: number
  /** Bottom edge of the valance. */
  valance: number
}

export function stageFor(w: number, h: number): Stage {
  // A phone sees 10 units across. A wide screen sees more, up to its height.
  const s = Math.min(h / 13.6, w / 10)
  const spare = h - FIELD * s
  const ground = h - spare * 0.56
  return { w, h, s, ground, left: Math.max(2.1 * s, Math.min(w * 0.24, 4.6 * s)), valance: Math.max(18, (ground - FIELD * s) * 0.72) }
}

export type Bit = { x: number; y: number; vx: number; vy: number; spin: number; age: number; life: number; colour: string; size: number }

export type Scene = {
  run: Run
  /** Glider position between two steps. */
  x: number
  y: number
  /** Seconds since the game opened, stopped while paused. Drives streamers and sway. */
  clock: number
  tilt: number
  paper: Paper
  best: number
  still: boolean
  bits: Bit[]
  /** A new glider opens its wings: 1 is folded, 0 is open. */
  unfold: number
  ball: { x: number; y: number; turn: number } | null
}

export const WIND_COLOUR: Record<Wind, string> = {
  rise: PALETTE.accent,
  sink: PALETTE.seaDeep,
  tail: PALETTE.sunDisc,
}

const TAU = Math.PI * 2
const wave = (x: number, a: number, b: number) => Math.sin(x * 0.9 + a) * 0.6 + Math.sin(x * 2.3 + b) * 0.4

/** A full-width sheet with a wavy top edge. `shift` slides it, less for sheets further back. */
function sheet(c: Pen, g: Stage, top: number, height: number, stretch: number, shift: number, colour: string, seed: number) {
  const edge = () => {
    c.beginPath()
    c.moveTo(0, g.h)
    for (let px = 0; px <= g.w + 16; px += 16) c.lineTo(px, top - height * wave((px + shift) / stretch, seed, seed * 2.1))
    c.lineTo(g.w + 16, g.h)
    c.closePath()
  }
  lay(c, edge, colour, -Math.max(2, g.s * 0.08))
}

function backdrop(c: Pen, g: Stage, hour: Hour, cam: number) {
  const { w, s, ground } = g
  const sky = ground - FIELD * s
  c.fillStyle = hour.top
  c.fillRect(0, 0, w, g.h)
  const bands = [hour.top, blend(hour.top, hour.mid, 0.5), hour.mid, blend(hour.mid, hour.low, 0.55), hour.low]
  bands.forEach((colour, i) => {
    if (i) sheet(c, g, sky + s * (0.4 + i * 2.1), s * 0.34, s * 2.6, cam * s * 0.03 * i, colour, i * 1.7)
  })

  // Sun or moon, a disc with a ring cut around it.
  const dx = w * 0.72
  const dy = sky + s * 3
  c.beginPath()
  c.arc(dx, dy, s * 1.5, 0, TAU)
  c.fillStyle = blend(hour.mid, hour.disc, 0.35)
  c.fill()
  lay(c, () => { c.beginPath(); c.arc(dx, dy, s * 1.02, 0, TAU) }, hour.disc, s * 0.07)

  // Far mesas: flat-topped cut-outs, the island's own skyline.
  const step = s * 6.2
  const slide = (cam * s * 0.09) % (step * 3)
  for (let i = -1; i * step - slide < w + step; i++) {
    const kind = ((i % 3) + 3) % 3
    const x = i * step - slide
    const tall = s * [1.9, 2.7, 1.4][kind]
    const wide = s * [2.1, 1.4, 2.7][kind]
    const base = ground - s * 1.4
    lay(c, () => shape(c, [
      [x - wide, base], [x - wide * 0.74, base - tall * 0.62], [x - wide * 0.66, base - tall],
      [x + wide * 0.5, base - tall * 1.04], [x + wide * 0.6, base - tall * 0.55], [x + wide, base],
    ]), hour.far, -s * 0.05)
  }

  sheet(c, g, ground - s * 1.75, s * 0.07, s * 0.8, cam * s * 0.13, hour.sea, 3)
  sheet(c, g, ground - s * 1.35, s * 0.42, s * 2.4, cam * s * 0.24, hour.hill, 5)
  sheet(c, g, ground - s * 0.55, s * 0.36, s * 1.8, cam * s * 0.42, hour.hillNear, 8)
}

/** A tree folded down the middle: one side in the light, one in the shade. */
function pine(c: Pen, x: number, ground: number, tip: number, half: number, s: number, lean: number, hour: Hour, look: number) {
  const height = ground - tip
  const tiers = Math.max(3, Math.min(6, Math.round(height / (s * 1.35))))
  const point = (i: number): [number, number, number] => {
    // The outline follows the shape collisions use: narrow at the tip, then a steady width.
    const down = height * ((i + 1) / tiers)
    const reach = Math.min(half, down * 0.36 + s * 0.1)
    return [reach, tip + down, down]
  }
  const side = (dir: 1 | -1) => {
    c.beginPath()
    c.moveTo(x + lean, tip)
    for (let i = 0; i < tiers; i++) {
      const [reach, y, down] = point(i)
      const bend = lean * (1 - down / height)
      c.lineTo(x + bend + dir * reach, y - s * 0.1)
      c.lineTo(x + bend + dir * reach * 0.52, y - s * 0.02)
    }
    c.lineTo(x, ground + s)
    c.closePath()
  }
  const drop = s * 0.09
  c.save()
  c.translate(drop, drop * 0.6)
  c.fillStyle = SHADOW
  side(1)
  c.fill()
  c.restore()
  c.fillStyle = hour.pineDark
  side(1)
  c.fill()
  c.fillStyle = look % 3 ? hour.pine : blend(hour.pine, hour.hill, 0.35)
  side(-1)
  c.fill()
}

function pines(c: Pen, g: Stage, list: Pine[], cam: number, scene: Scene, hour: Hour) {
  for (const p of list) {
    const x = g.left + (p.x - cam) * g.s
    if (x < -g.s * 3 || x > g.w + g.s * 3) continue
    // A close pass sets the tip nodding.
    const past = scene.x - p.x
    const near = past > 0 ? Math.max(0, 1 - Math.abs(scene.y - p.tip) / 2.5) : 0
    const lean = scene.still ? 0 : near * Math.exp(-past * 0.55) * Math.sin(past * 3.2) * g.s * 0.35
    pine(c, x, g.ground, g.ground - p.tip * g.s, p.half * g.s, g.s, lean, hour, p.look)
  }
}

/** Bumps of one cloud, as [x, y, radius] shares of its half-width and half-height. */
const PUFFS: [number, number, number][][] = [
  [[-0.62, -0.2, 0.42], [-0.12, 0.28, 0.6], [0.45, 0.02, 0.52], [0.74, -0.3, 0.32]],
  [[-0.7, -0.28, 0.34], [-0.36, 0.1, 0.54], [0.24, 0.3, 0.56], [0.66, -0.16, 0.42]],
]

function cloud(c: Pen, o: Cloud, x: number, y: number, s: number, hour: Hour) {
  const w = o.rx * s
  const h = o.ry * s
  const outline = (grow: number, up: number) => {
    c.beginPath()
    for (const [px, py, r] of PUFFS[o.look % 2]) {
      const radius = r * w * 0.88 * grow
      c.moveTo(x + px * w + radius, y - py * h - up)
      c.arc(x + px * w, y - py * h - up, Math.min(radius, h * 0.98), 0, TAU)
    }
    c.roundRect(x - w * 0.94 * grow, y - up, w * 1.88 * grow, h * 0.74, h * 0.36)
  }
  lay(c, () => outline(1, 0), hour.cloudShade, s * 0.1)
  outline(0.86, h * 0.14)
  c.fillStyle = hour.cloud
  c.fill()
}

function clouds(c: Pen, g: Stage, list: Cloud[], cam: number, scene: Scene, hour: Hour) {
  for (const o of list) {
    const x = g.left + (o.x - cam) * g.s
    if (x < -g.s * 4 || x > g.w + g.s * 4) continue
    const y = g.ground - o.y * g.s
    const past = scene.x - o.x
    const twang = past > 0 ? Math.max(0, 1 - Math.abs(scene.y - o.y) / 3) * Math.exp(-past * 0.5) * Math.sin(past * 3.4) * 0.03 : 0
    const sway = scene.still ? 0 : Math.sin(scene.clock * 0.9 + o.look) * 0.008 + twang
    // Swing the whole mobile from where its strings meet the valance.
    c.save()
    c.translate(x, 0)
    c.rotate(sway)
    c.strokeStyle = blend(hour.cloudShade, PALETTE.shade, 0.45)
    c.lineWidth = Math.max(1, g.s * 0.03)
    c.beginPath()
    for (const side of [-0.42, 0.42]) {
      c.moveTo(side * o.rx * g.s * 0.7, 0)
      c.lineTo(side * o.rx * g.s, y)
    }
    c.stroke()
    cloud(c, o, 0, y, g.s, hour)
    c.restore()
  }
}

/** One curling streamer, pointing up. */
function streamer(c: Pen, x: number, y: number, s: number, long: number, wag: number, turn: number, colour: string) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  const bend = Math.sin(wag) * s * 0.22
  const ribbon = (dx: number) => {
    c.beginPath()
    c.moveTo(dx, 0)
    c.bezierCurveTo(dx + bend, long * 0.33, dx - bend, long * 0.66, dx + bend * 0.7, long)
    c.lineTo(dx + bend * 0.7 + s * 0.13, long - s * 0.12)
    c.bezierCurveTo(dx + s * 0.13 - bend, long * 0.66, dx + s * 0.13 + bend, long * 0.33, dx + s * 0.13, 0)
    c.closePath()
  }
  lay(c, () => ribbon(-s * 0.065), PALETTE.white, s * 0.05)
  lay(c, () => shape(c, [[-s * 0.3, s * 0.14], [0, -s * 0.4], [s * 0.3, s * 0.14], [0, s * 0.02]]), colour, s * 0.05)
  c.restore()
}

/** How long a ribbon of wind is, in units. */
export const RIBBON = 1.5

/**
 * Where the head of an upright ribbon starts and ends its trip. At both ends all of it is
 * out of sight, behind the valance or the treetops, so none ever appears from nowhere.
 */
export function ribbonTrip(g: Stage, up: boolean): { from: number; to: number } {
  const above = g.valance - g.s
  return up ? { from: g.ground + g.s * 0.5, to: above - g.s * RIBBON } : { from: above, to: g.ground + g.s * RIBBON }
}

function gusts(c: Pen, g: Stage, list: Gust[], cam: number, scene: Scene) {
  const { s, ground } = g
  const time = scene.still ? 0 : scene.clock
  for (const gust of list) {
    const x0 = g.left + (gust.from - cam) * s
    const x1 = g.left + (gust.to - cam) * s
    if (x1 < 0 || x0 > g.w) continue
    const top = 0
    const bottom = ground
    // A strip of tracing paper: you see through it, and it has a clear edge.
    c.beginPath()
    c.moveTo(x0, top)
    for (let y = top; y <= bottom; y += s * 0.5) c.lineTo(x0 + (Math.round(y / (s * 0.5)) % 2 ? s * 0.1 : 0), y)
    for (let y = bottom; y >= top; y -= s * 0.5) c.lineTo(x1 - (Math.round(y / (s * 0.5)) % 2 ? s * 0.1 : 0), y)
    c.closePath()
    c.globalAlpha = 0.34
    c.fillStyle = gust.wind === "rise" ? PALETTE.mesaCap : WIND_COLOUR[gust.wind]
    c.fill()
    c.globalAlpha = 0.95
    const colour = gust.wind === "tail" ? PALETTE.white : WIND_COLOUR[gust.wind]
    const long = s * RIBBON
    if (gust.wind === "tail") {
      const span = x1 - x0
      for (let i = 0; i < 7; i++) {
        const y = ground - s * (1.7 + i * 1.5)
        const along = ((i * 0.37 + time * 0.75) % 1) * (span + long) - long * 0.4
        const x = x0 + Math.min(span, Math.max(long * 0.9, along))
        c.globalAlpha = 0.95 * Math.min(1, Math.max(0, along / long), Math.max(0, (span + long * 0.6 - along) / long))
        streamer(c, x, y, s, long, time * 5 + i * 2, Math.PI / 2, colour)
      }
    } else {
      const up = gust.wind === "rise"
      const lanes = Math.max(3, Math.round((x1 - x0) / (s * 1.05)))
      const trip = ribbonTrip(g, up)
      for (let i = 0; i < lanes * 2; i++) {
        const x = x0 + ((x1 - x0) * ((i % lanes) + 0.5)) / lanes
        const along = ((i * 0.41 + Math.floor(i / lanes) * 0.5 + time * 0.42) % 1) * (trip.to - trip.from)
        const y = trip.from + along
        streamer(c, x, y, s, long, time * 4 + i, up ? 0 : Math.PI, colour)
      }
    }
    c.globalAlpha = 1
  }
}

/** A sign shows this many seconds before its wind reaches the screen, and takes this long to slide in. */
const SIGN_LEAD = 1.7
const SIGN_SLIDE = 0.35
/** How far a waiting sign sits in from the right edge, in sign sizes. */
const SIGN_INSET = 1.7

/**
 * Where a gust's sign stands. It slides in, waits at the edge, then travels with the front of
 * its wind and leaves with it. So it never blinks out while anyone can see it.
 */
export function signAt(g: Stage, gustX: number, wait: number, size: number): number | null {
  if (wait > SIGN_LEAD) return null
  const t = Math.min(1, (SIGN_LEAD - wait) / SIGN_SLIDE)
  const resting = g.w - size * SIGN_INSET * t * (2 - t)
  const x = Math.min(resting, gustX)
  return x < -size * 2 ? null : x
}

function signs(c: Pen, g: Stage, list: Gust[], cam: number, scene: Scene) {
  const size = Math.max(g.s, 34)
  const y = g.ground - FIELD * g.s * 0.5
  for (const gust of list) {
    const gustX = g.left + (gust.from - cam) * g.s
    const x = signAt(g, gustX, (gustX - g.w) / g.s / speedAt(scene.x), size)
    if (x === null) continue
    lay(c, () => shape(c, [[x, y], [x + size * 0.36, y - size * 0.6], [x + size * 1.6, y - size * 0.6], [x + size * 1.6, y + size * 0.6], [x + size * 0.36, y + size * 0.6]]), PALETTE.white, size * 0.07)
    c.save()
    c.translate(x + size * 0.92, y)
    c.rotate(gust.wind === "rise" ? 0 : gust.wind === "sink" ? Math.PI : Math.PI / 2)
    c.strokeStyle = gust.wind === "tail" ? PALETTE.mesa : WIND_COLOUR[gust.wind]
    c.lineWidth = size * 0.17
    c.lineCap = c.lineJoin = "round"
    // Two chevrons. An arrow with a stem looks like a little tree out here.
    c.beginPath()
    for (const down of [-0.12, 0.24]) {
      c.moveTo(-size * 0.3, size * (down + 0.12))
      c.lineTo(0, size * (down - 0.14))
      c.lineTo(size * 0.3, size * (down + 0.12))
    }
    c.stroke()
    c.restore()
  }
}

export function starPath(c: Pen, x: number, y: number, r: number, turn: number) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = turn + (i * Math.PI) / 5 - Math.PI / 2
    const d = i % 2 ? r * 0.5 : r
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  c.closePath()
}

function stars(c: Pen, g: Stage, list: Star[], cam: number, scene: Scene) {
  for (const star of list) {
    if (star.taken) continue
    const x = g.left + (star.x - cam) * g.s
    if (x < -g.s || x > g.w + g.s) continue
    const y = g.ground - star.y * g.s
    const turn = scene.still ? 0 : Math.sin(scene.clock * 2.4 + star.x) * 0.25
    lay(c, () => starPath(c, x, y, g.s * 0.33, turn), PALETTE.sunDisc, g.s * 0.06)
    c.lineWidth = Math.max(1.5, g.s * 0.05)
    c.lineJoin = "round"
    c.strokeStyle = PALETTE.accent
    c.stroke()
  }
}

/** A tag on a string at your best distance. */
function bestTag(c: Pen, g: Stage, cam: number, scene: Scene) {
  if (scene.best < 20) return
  const x = g.left + (scene.best - cam) * g.s
  if (x < -g.s * 2 || x > g.w + g.s * 2) return
  const s = g.s
  const y = g.ground - s * 1.9
  c.strokeStyle = PALETTE.bark
  c.lineWidth = Math.max(2, s * 0.07)
  c.beginPath()
  c.moveTo(x, g.ground + s)
  c.lineTo(x, y - s * 0.9)
  c.stroke()
  const flap = scene.still ? 0 : Math.sin(scene.clock * 5) * s * 0.07
  lay(c, () => shape(c, [[x, y - s * 0.9], [x + s * 1.7, y - s * 0.72 + flap], [x + s * 1.35, y - s * 0.42 + flap * 0.6], [x + s * 1.7, y - s * 0.12 + flap], [x, y]]), PALETTE.accent, s * 0.06)
  c.fillStyle = PALETTE.visor
  c.font = `700 ${Math.round(s * 0.42)}px ui-rounded, system-ui, sans-serif`
  c.textBaseline = "middle"
  c.textAlign = "left"
  c.fillText("Best", x + s * 0.2, y - s * 0.44 + flap * 0.4)
}

/** A thin dark edge keeps white paper off white cloud. */
const EDGE = "rgba(27,42,68,0.8)"
/** The glider is drawn larger than its collision circle, so near misses look near. */
const GLIDER_SIZE = 1.22

function print(c: Pen, paper: Paper, s: number) {
  c.strokeStyle = paper.ink
  c.fillStyle = paper.ink
  c.lineWidth = s * 0.022
  c.globalAlpha = 0.6
  c.beginPath()
  if (paper.print === "ruled" || paper.print === "grid" || paper.print === "news") {
    for (let i = -5; i < 6; i++) {
      c.moveTo(-s, -i * s * 0.1)
      c.lineTo(s, -i * s * 0.1 - s * 0.12)
    }
  }
  if (paper.print === "grid") {
    for (let i = -8; i < 9; i++) {
      c.moveTo(i * s * 0.12, -s)
      c.lineTo(i * s * 0.12 - s * 0.1, s)
    }
  }
  if (paper.print === "news") c.setLineDash([s * 0.16, s * 0.05, s * 0.07, s * 0.04])
  if (paper.print === "parcel") {
    c.lineWidth = s * 0.06
    c.moveTo(-s * 0.36, -s)
    c.lineTo(-s * 0.3, s)
  }
  c.stroke()
  c.setLineDash([])
  if (paper.print === "stars") {
    c.globalAlpha = 1
    for (const [x, y, r] of [[-0.44, -0.4, 0.07], [-0.12, -0.24, 0.05], [-0.34, -0.14, 0.04], [0.16, -0.12, 0.035]]) {
      starPath(c, x * s, y * s, r * s, 0)
      c.fill()
    }
  }
  c.globalAlpha = 1
}

/** The glider, seen from a little above: the far wing shows its top. The nose points right. */
export function glider(c: Pen, x: number, y: number, s: number, tilt: number, fold: number, paper: Paper) {
  const o = 1 - fold
  const nose: [number, number] = [s * (0.86 + fold * 0.1), 0]
  const root: [number, number] = [-s * 0.5, s * 0.05]
  const far: [number, number] = [-s * (0.62 + fold * 0.12), -s * (0.1 + 0.62 * o)]
  const near: [number, number] = [-s * (0.98 - fold * 0.1), -s * (0.06 + 0.12 * o) + s * 0.1 * o]
  const keel: [number, number] = [-s * 0.46, s * (0.4 - fold * 0.12)]
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  c.save()
  c.translate(s * 0.07, s * 0.13)
  shape(c, [nose, far, near, keel])
  c.fillStyle = SHADOW
  c.fill()
  c.restore()
  c.lineJoin = "round"
  shape(c, [nose, far, root])
  c.fillStyle = paper.light
  c.fill()
  c.save()
  c.clip()
  print(c, paper, s)
  c.restore()
  shape(c, [nose, root, keel])
  c.fillStyle = paper.dark
  c.fill()
  shape(c, [nose, near, root])
  c.fillStyle = paper.mid
  c.fill()
  shape(c, [nose, far, root, near, root, keel])
  c.strokeStyle = EDGE
  c.lineWidth = Math.max(1.4, s * 0.035)
  c.stroke()
  c.restore()
}

/** Outline of the crumpled ball, then its facets: corner numbers and an inner point. */
const BALL: [number, number][] = [[0.44, -0.06], [0.36, 0.2], [0.14, 0.27], [0.03, 0.42], [-0.25, 0.33], [-0.31, 0.12], [-0.45, -0.05], [-0.28, -0.24], [-0.2, -0.42], [0.1, -0.34], [0.29, -0.36]]
const FACETS: [number, number, number, number, 0 | 1][] = [[1, 2, -0.02, 0.02, 1], [3, 4, -0.02, 0.02, 0], [6, 7, 0.08, -0.12, 0], [9, 10, 0.08, -0.12, 0], [4, 5, 0.02, -0.02, 1]]
const CREASES = [[-0.45, -0.05, 0.08, -0.12, 0.44, -0.06], [-0.2, -0.42, 0.08, -0.12, -0.02, 0.05, 0.14, 0.27], [-0.31, 0.12, -0.02, 0.05, 0.36, 0.2]]

export function paperBall(c: Pen, x: number, y: number, s: number, turn: number, paper: Paper) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.scale(s * 1.15, s * 1.15)
  c.lineJoin = "round"
  lay(c, () => shape(c, BALL), paper.light, 0.08)
  for (const [a, b, px, py, deep] of FACETS) {
    shape(c, [BALL[a], BALL[b], [px, py]])
    c.fillStyle = deep ? paper.dark : paper.mid
    c.fill()
  }
  c.strokeStyle = EDGE
  c.lineWidth = 0.022
  c.beginPath()
  for (const line of CREASES) for (let i = 0; i < line.length; i += 2) (i ? c.lineTo : c.moveTo).call(c, line[i], line[i + 1])
  c.stroke()
  c.lineWidth = 0.04
  shape(c, BALL)
  c.stroke()
  c.restore()
}

/** One saw-toothed row of trees. `pace` over 1 slides faster than the glider: it is nearer. */
function row(c: Pen, g: Stage, cam: number, down: number, wide: number, tall: number, pace: number, colour: string, seed: number) {
  const { s } = g
  const y = g.ground + down * s
  if (y - tall * 1.3 * s > g.h) return
  const from = cam * pace
  const first = Math.floor((from - g.left / s) / wide) - 1
  lay(c, () => {
    c.beginPath()
    c.moveTo(-s * wide, g.h + 9)
    for (let i = first; ; i++) {
      const x = g.left + (i * wide - from) * s
      const top = tall * (1 + 0.28 * Math.sin(i * 2.4 + seed))
      c.lineTo(x, y + s * tall * 0.4)
      c.lineTo(x + (s * wide) / 2, y - s * top)
      if (x > g.w) break
    }
    c.lineTo(g.w + s * wide, g.h + 9)
    c.closePath()
  }, colour, -s * 0.07)
}

/** The front of the stage. Touching the first row ends the run. The rest is depth on tall screens. */
function treetops(c: Pen, g: Stage, cam: number, hour: Hour) {
  row(c, g, cam, 0, 0.86, TREETOPS - 0.05, 1, hour.pineDark, 0)
  row(c, g, cam, 0.75, 1.05, 0.5, 1.12, blend(hour.pineDark, hour.pine, 0.4), 1)
  row(c, g, cam, 1.9, 1.7, 0.95, 1.3, blend(hour.pineDark, PALETTE.shade, 0.22), 2)
  row(c, g, cam, 3.5, 2.6, 1.4, 1.55, blend(hour.pineDark, PALETTE.shade, 0.5), 3)
}

/** Scalloped paper across the top, where every string is tied. */
function valance(c: Pen, g: Stage, hour: Hour) {
  const count = Math.max(6, Math.round(g.w / 64))
  const r = g.w / count / 2
  const scallops = () => {
    c.beginPath()
    c.moveTo(0, -20)
    c.lineTo(0, g.valance - r * 0.7)
    for (let i = 0; i < count; i++) c.ellipse(r + i * r * 2, g.valance - r * 0.7, r, r * 0.7, 0, Math.PI, 0, true)
    c.lineTo(g.w, -20)
    c.closePath()
  }
  lay(c, scallops, hour.valance, Math.max(3, g.s * 0.12))
  c.save()
  c.clip()
  c.fillStyle = blend(hour.valance, PALETTE.white, 0.16)
  for (let i = 0; i < count; i += 2) c.fillRect(i * r * 2, -20, r * 2, g.h)
  c.restore()
}

export function drawScene(c: Pen, g: Stage, scene: Scene): void {
  const { run } = scene
  const hour = hourAt(scene.x)
  const cam = scene.x
  backdrop(c, g, hour, cam)
  gusts(c, g, run.course.gusts, cam, scene)
  signs(c, g, run.course.gusts, cam, scene)
  const inFront = run.course.obstacles
  clouds(c, g, inFront.filter((o): o is Cloud => o.kind === "cloud"), cam, scene, hour)
  bestTag(c, g, cam, scene)
  pines(c, g, inFront.filter((o): o is Pine => o.kind === "pine"), cam, scene, hour)
  stars(c, g, run.course.stars, cam, scene)
  treetops(c, g, cam, hour)

  if (scene.ball) {
    paperBall(c, g.left + (scene.ball.x - cam) * g.s, g.ground - scene.ball.y * g.s, g.s, scene.ball.turn, scene.paper)
  } else {
    const x = g.left
    const y = g.ground - scene.y * g.s
    if (run.safe > 0) {
      c.beginPath()
      c.arc(x, y, g.s * (1.15 + (scene.still ? 0 : Math.sin(scene.clock * 7) * 0.06)), 0, TAU)
      c.globalAlpha = Math.min(1, run.safe / 0.4)
      c.strokeStyle = PALETTE.sunDisc
      c.lineWidth = g.s * 0.1
      c.setLineDash([g.s * 0.3, g.s * 0.2])
      c.stroke()
      c.setLineDash([])
      c.globalAlpha = 1
    }
    glider(c, x, y, g.s * GLIDER_SIZE, scene.tilt, Math.max(run.body.fold, scene.unfold), scene.paper)
  }

  for (const b of scene.bits) {
    c.save()
    c.translate(g.left + (b.x - cam) * g.s, g.ground - b.y * g.s)
    c.rotate(b.spin * b.age)
    c.globalAlpha = Math.min(1, (1 - b.age / b.life) * 2)
    c.fillStyle = b.colour
    const r = b.size * g.s
    shape(c, [[-r, -r * 0.6], [r, -r], [r * 0.7, r]])
    c.fill()
    c.restore()
  }
  valance(c, g, hour)
}
