/** Draws the bay from the state of the game. It decides nothing. */
import { BOAT, type Cutout, EXPLORER, FISH_ART, INK, mix, paste, path, SHADE } from "./art"
import { rarityOf, rippleOf } from "./fish"
import { FAR, FLIGHT, type Game, GOOD, markerV, random, REACH, type Sign } from "./sim"

type Ctx = CanvasRenderingContext2D
type Strip = { path: Path2D; y: number; bump: number }
type Bit = { x: number; y: number; vx: number; vy: number; left: number; r: number; colour: string }

export type Stand = "jetty" | "boat"

export type View = {
  w: number
  h: number
  horizon: number
  near: number
  /** Pixels across for one unit of the bay. */
  unit: number
  /** How large the explorer is drawn. */
  s: number
  feet: number
  strips: Strip[]
  hills: Path2D[]
  bits: Bit[]
  rod: number
  dip: number
  gauge: number
  time: number
  still: boolean
  stand: Stand
  rng: { rng: number }
}

/** Sky, far water, near water: first light, midday, golden hour, last light. */
const LIGHTS = [
  [0, "#d8f2ff", "#7fe0ec", "#1f8fdd"],
  [0.45, "#c9ecff", "#4fd3e4", "#1683d8"],
  [0.78, "#ffd9b0", "#7fb8d6", "#2a6bb5"],
  [1, "#9a8cc9", "#5f7cbd", "#2b4088"],
] as const

function light(day: number) {
  let i = 0
  while (i < LIGHTS.length - 2 && day > LIGHTS[i + 1][0]) i++
  const [a, b] = [LIGHTS[i], LIGHTS[i + 1]]
  const t = (day - a[0]) / (b[0] - a[0])
  return { sky: mix(a[1], b[1], t), far: mix(a[2], b[2], t), near: mix(a[3], b[3], t) }
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))

export function newView(still: boolean, stand: Stand): View {
  return { w: 0, h: 0, horizon: 0, near: 0, unit: 60, s: 1, feet: 0, strips: [], hills: [], bits: [], rod: 0.35, dip: 0, gauge: 0, time: 0, still, stand, rng: { rng: 7 } }
}

/** Fits the bay to its box, and returns how wide the bay is now. */
export function layout(v: View, w: number, h: number) {
  v.w = w
  v.h = h
  const base = clamp(h * 0.2, 92, 184)
  v.horizon = Math.max(h * 0.25, Math.min(122, h * 0.3))
  v.near = h - base
  v.unit = clamp(w / 6.6, 44, 90)
  v.s = base / 124
  v.feet = h - base * 0.08
  v.strips = []
  const n = 8
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const bump = (26 + 46 * t) * (w > 700 ? 1.35 : 1)
    const p = new Path2D()
    p.moveTo(-bump * 2, h)
    p.lineTo(-bump * 2, 0)
    // Every scallop is cut a little differently, the way scissors do it.
    for (let x = -bump * 2, k = 0; x < w + bump * 2; k++) {
      const wide = bump * (0.9 + 0.2 * Math.abs(Math.sin(k * 2.3 + i * 1.7)))
      p.quadraticCurveTo(x + wide / 2, -(9 + 13 * t), x + wide, 0)
      x += wide
    }
    p.lineTo(w + bump * 3.2, h)
    p.closePath()
    v.strips.push({ path: p, y: v.horizon + (v.near - v.horizon + base * 0.35) * Math.pow(t, 1.25), bump })
  }
  const k = clamp(w / 700, 0.62, 1.2)
  const hill = (points: number[][]) => {
    const p = new Path2D()
    points.forEach(([x, y], i) => (i ? p.lineTo(x * k, y * k) : p.moveTo(x * k, y * k)))
    p.closePath()
    return p
  }
  v.hills = [
    hill([[-20, 8], [-20, -30], [14, -44], [40, -34], [66, -52], [104, -38], [134, -14], [172, 8]]),
    hill([[-20, 8], [-20, -12], [30, -24], [78, -14], [120, 8]]),
    hill([[-190, 8], [-168, -22], [-150, -26], [-140, -58], [-84, -60], [-72, -24], [-30, -20], [20, -26], [20, 8]]),
    hill([[-150, -26], [-140, -58], [-84, -60], [-76, -38], [-110, -32]]),
  ]
  return w / v.unit / 2
}

export const toX = (v: View, x: number) => v.w / 2 + x * v.unit
export const toY = (v: View, d: number) => v.near - ((v.near - v.horizon - 22) * d) / FAR
export const fromX = (v: View, px: number) => (px - v.w / 2) / v.unit
const depth = (d: number) => 1.12 - 0.05 * d

const PAPERS = ["#ff8a3d", "#ffd651", "#76cf45", "#ff6f91", "#4cc6b0", "#a884e8"]

/** Drops of water, or paper confetti when `party` is set. */
export function throwBits(v: View, x: number, y: number, count: number, party = false) {
  if (v.still && party) return
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (random(v.rng) - 0.5) * (party ? 3.4 : 1.9)
    const speed = (party ? 190 : 110) * (0.5 + random(v.rng))
    v.bits.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, left: party ? 1.5 : 0.7, r: 2.5 + random(v.rng) * 3, colour: party ? PAPERS[i % PAPERS.length] : "#ffffff" })
  }
}

const ellipse = (c: Ctx, x: number, y: number, r: number, squash = 0.42) => {
  c.beginPath()
  c.ellipse(x, y, Math.max(0, r), Math.max(0, r * squash), 0, 0, Math.PI * 2)
}

function ripple(c: Ctx, v: View, s: Sign, wanted: boolean) {
  const x = toX(v, s.x)
  const y = toY(v, s.v)
  const k = depth(s.v) * [1.08, 1.36, 1.7][rarityOf(s.fish)] * (0.92 + 0.16 * s.size) * clamp(v.unit / 60, 0.8, 1.35)
  const fade = clamp(Math.min(s.age * 2, (s.life - s.age) * 1.4), 0, 1)
  const kind = rippleOf(s.fish)
  c.save()
  c.translate(x, y)
  c.globalAlpha = fade * 0.2
  c.fillStyle = SHADE
  ellipse(c, 0, 5 * k, 22 * k)
  c.fill()
  c.strokeStyle = c.fillStyle = wanted ? "#fff3b8" : "#ffffff"
  c.lineCap = "round"
  if (kind === 0) {
    for (let i = 0; i < 3; i++) {
      const p = (s.age * 0.32 + i / 3) % 1
      c.globalAlpha = fade * Math.min(1, (1 - p) * 1.5)
      c.lineWidth = (5 - 2.5 * p) * k
      ellipse(c, 0, 0, (8 + 40 * p) * k)
      c.stroke()
    }
  } else if (kind === 1) {
    // Always at it: a crown of drops, twice a second.
    const p = (s.age * 2.1) % 1
    c.globalAlpha = fade * (1 - p * 0.55)
    c.lineWidth = 3.5 * k
    ellipse(c, 0, 0, (5 + 17 * p) * k)
    c.stroke()
    c.globalAlpha = fade
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * (0.1 + 0.2 * i)
      const up = Math.sin(p * Math.PI)
      c.beginPath()
      c.arc(Math.cos(a) * 17 * k * (0.5 + p * 0.5), Math.sin(a) * 26 * k * up, 3.1 * k, 0, Math.PI * 2)
      if (up > 0.05) c.fill()
    }
    ellipse(c, 0, 0, 4 * k)
    c.fill()
  } else if (kind === 2) {
    c.scale(Math.sign(s.vx) * k, k)
    c.globalAlpha = fade
    for (const [back, size] of [[0, 1], [20, 0.66]]) {
      c.lineWidth = 4.6 * size
      c.beginPath()
      c.moveTo(-54 * size - back, -19 * size)
      c.quadraticCurveTo(-14 - back, -9 * size, 8 - back, 0)
      c.quadraticCurveTo(-14 - back, 9 * size, -54 * size - back, 19 * size)
      c.stroke()
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const p = (s.age * 0.55 + i * 0.37) % 1
      const a = i * 2.4
      const far = 5 + 3.1 * i
      const bx = Math.cos(a) * far * k
      const by = (Math.sin(a) * far * 0.5 - p * 7) * k
      const r = (2.5 + 5.5 * p) * k * (p > 0.9 ? 1.3 : 1)
      c.globalAlpha = fade * (p > 0.9 ? 0.5 : 0.95)
      c.lineWidth = 2.4 * k
      c.beginPath()
      c.arc(bx, by, r, 0, Math.PI * 2)
      c.stroke()
      c.globalAlpha *= 0.35
      c.fill()
    }
  }
  c.restore()
}

/** A string from the top of the box, with something hanging from it. */
function thread(c: Ctx, x: number, y: number) {
  c.strokeStyle = `${INK}55`
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, 0)
  c.lineTo(x, y)
  c.stroke()
}

const GULL: Cutout = [
  ["M-2 0Q-14-16-34-12Q-18-6-8 6Z", "#dfe8f2", "cut"],
  ["M-14 2Q0-6 16 0L24 3L15 6Q0 11-14 6L-24 9Z", "#fbfbf8", "cut"],
  ["M2 0Q10-18 32-16Q20-8 10 5Z", "#fbfbf8", "cut"],
  ["M24 3L16 1V6Z", "#ff8a3d", "flat"],
]
const SAIL: Cutout = [
  ["M2-46L2-6H34Q28-34 2-46Z", "#fbfbf8", "cut"],
  ["M-3-38L-3-6H-26Z", "#ff8a3d", "cut"],
  ["M-32-3H36L26 10H-22Z", "#b44c2b", "cut"],
]
const ROCKS: Cutout = [
  ["M10 6Q6-50 16-84M22 6Q24-46 40-70M0 6Q-8-40-18-60", "#4fae3a", 6],
  ["M13-78L19-78L20-104L14-104ZM37-66L43-64L50-88L44-90Z", "#8a5a3b", "cut"],
  ["M-62 14L-50-20L-22-34L4-22L20 14Z", "#c9c4bc", "cut"],
  ["M-50-20L-22-34L4-22L-20-14Z", "#dedad3", "flat"],
  ["M2 14L18-14L48-18L66 14Z", "#b5afa6", "cut"],
]

const CLOUD = "M-46 12L-40-4L-26-8L-14-24L6-26L18-14L34-14L46 0L50 12L10 17Z"

function sky(c: Ctx, v: View, g: Game) {
  const colours = light(g.day)
  c.fillStyle = colours.sky
  c.fillRect(0, 0, v.w, v.h)
  const drift = v.still ? 0 : v.time
  const k = clamp(v.w / 700, 0.7, 1.15)

  // The sun is the clock. It crosses the bay once a day.
  const sx = v.w * (0.1 + 0.8 * g.day)
  const sy = v.horizon + 22 - Math.sin(Math.PI * clamp(g.day * 0.94 + 0.06, 0, 1)) * (v.horizon - 62)
  thread(c, sx, sy - 24 * k)
  c.fillStyle = `${SHADE}26`
  c.beginPath()
  c.arc(sx + 2, sy + 3, 24 * k, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = mix("#ffe07a", "#ff8a5c", clamp((g.day - 0.55) / 0.4, 0, 1))
  c.strokeStyle = "#ffffffe0"
  c.lineWidth = 3
  c.beginPath()
  c.arc(sx, sy, 24 * k, 0, Math.PI * 2)
  c.stroke()
  c.fill()

  for (const [at, high, size] of [[0.2, 0.62, 0.8], [0.72, 0.52, 1], [0.97, 0.8, 0.7]]) {
    const x = v.w * at + Math.sin(drift * 0.25 + at * 9) * 7
    const y = v.horizon * high
    thread(c, x - 18 * size * k, y - 12 * size * k)
    thread(c, x + 22 * size * k, y - 12 * size * k)
    c.save()
    c.translate(x, y)
    c.scale(size * k, size * k)
    c.fillStyle = `${SHADE}2b`
    c.translate(3, 4)
    c.fill(path(CLOUD))
    c.translate(-3, -4)
    c.fillStyle = mix("#ffffff", colours.sky, 0.12)
    c.fill(path(CLOUD))
    c.restore()
  }

  const dusk = clamp((g.day - 0.6) / 0.4, 0, 1) * 0.4
  const hills = ["#4fae3a", "#76cf45", "#e2703d", "#f4ad73"].map((a) => mix(a, "#3b3f8f", dusk))
  v.hills.forEach((p, i) => {
    c.save()
    c.translate(i < 2 ? 0 : v.w, v.horizon + 4)
    c.fillStyle = hills[i]
    c.strokeStyle = "#ffffffc0"
    c.lineWidth = 2
    c.stroke(p)
    c.fill(p)
    c.restore()
  })

  // Something always goes by, for company.
  const passing = (speed: number, offset: number, room: number) => ((drift * speed + offset) % (v.w + room * 2)) - room
  const gull = { x: v.w - passing(16, v.w * 0.4, 60), y: v.horizon * 0.72 + Math.sin(drift * 0.9) * 6 }
  thread(c, gull.x, gull.y - 4)
  c.save()
  c.translate(gull.x, gull.y)
  c.scale(-0.62 * k, 0.62 * k * (v.still ? 1 : 0.86 + 0.2 * Math.sin(drift * 3)))
  paste(c, GULL, { shadow: 2 })
  c.restore()

  v.strips.forEach((s, i) => {
    if (i === 2) {
      c.save()
      c.translate(passing(5, v.w * 0.62, 60), s.y - 6 + Math.sin(drift) * 2)
      c.rotate(v.still ? 0 : Math.sin(drift * 0.9) * 0.05)
      c.scale(0.95 * k, 0.95 * k)
      paste(c, SAIL, { shadow: 2 })
      c.restore()
    }
    if (i === v.strips.length - 1 && v.w > 620) {
      for (const [x, way] of [[v.w * 0.09, 1], [v.w * 0.9, -1]]) {
        c.save()
        c.translate(x, s.y + 4)
        c.scale(way * 1.25 * v.s, 1.25 * v.s)
        paste(c, ROCKS)
        c.restore()
      }
    }
    const t = i / (v.strips.length - 1)
    c.save()
    c.translate(Math.sin(drift * (0.55 - 0.2 * t) + i * 1.9) * s.bump * 0.3, s.y + Math.sin(drift * 0.8 + i) * 2)
    c.translate(0, -5)
    c.fillStyle = `${SHADE}24`
    c.fill(s.path)
    c.translate(0, 5)
    c.fillStyle = mix(colours.far, colours.near, t)
    c.fill(s.path)
    c.strokeStyle = "#ffffff8c"
    c.lineWidth = 1.6
    c.stroke(s.path)
    c.restore()
  })
}

function fishShadow(c: Ctx, v: View, fish: number, x: number, d: number, size: number, way: number, colour: string) {
  c.save()
  c.translate(toX(v, x), toY(v, d) + 6)
  const k = depth(d) * (0.52 + 0.16 * rarityOf(fish) + 0.14 * size) * clamp(v.unit / 60, 0.8, 1.35)
  c.scale(way > 0 ? -k : k, k * 0.72)
  paste(c, FISH_ART[fish], { silhouette: colour })
  c.restore()
}

function float(c: Ctx, x: number, y: number, k: number, sunk: number) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = "#ffffffb0"
  c.lineWidth = 2.5
  ellipse(c, 0, 3 * k, (11 + 8 * sunk) * k)
  c.stroke()
  // Cut off at the waterline, so sinking looks like sinking.
  c.beginPath()
  c.rect(-20 * k, -44 * k, 40 * k, 48 * k)
  c.clip()
  c.translate(0, sunk * 25 * k)
  c.scale(k, k)
  paste(c, [
    ["M0-24V-10", INK, 3],
    ["M-9 0A9 10 0 0 1 9 0Z", "#e8453c", "cut"],
    ["M-9 0A9 10 0 0 0 9 0Z", "#fbfbf8", "cut"],
  ], { shadow: 0 })
  c.restore()
}

/** The fan behind the explorer: slack on the left, a snapped line on the right. */
function gauge(c: Ctx, v: View, tension: number, open: number) {
  const x = v.w / 2
  const y = v.feet - 62 * v.s
  const [r, thick] = [92 * v.s, 20 * v.s]
  const angle = (t: number) => Math.PI * (1.08 + 0.84 * t)
  c.save()
  c.translate(x, y)
  c.scale(open, open)
  const band = (a: number, b: number, colour: string, width: number, dx = 0) => {
    c.strokeStyle = colour
    c.lineWidth = width
    c.beginPath()
    c.arc(dx, dx * 1.3, r, angle(a), angle(b))
    c.stroke()
  }
  c.lineCap = "round"
  band(0, 1, `${SHADE}40`, thick + 6, 3)
  band(0, 1, "#fffdf6", thick + 7)
  band(0, 1, "#cfe3f7", thick)
  c.lineCap = "butt"
  band(GOOD[0], GOOD[1], "#76cf45", thick)
  band(GOOD[1], 1, "#ffb03d", thick)
  c.lineCap = "round"
  band(0.955, 1, "#e8453c", thick)
  c.rotate(angle(tension) + Math.PI / 2)
  c.translate(0, -r)
  c.scale(v.s, v.s)
  paste(c, [["M-9-21H9L6 4Q0 13-6 4Z", INK, "cut"]], { shadow: 2, edge: 3 })
  c.restore()
}

function tag(c: Ctx, x: number, y: number, text: string, k: number, colour: string) {
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  paste(c, [["M-15-30L14-32L16-2L4-3L0 8L-5-2L-16-3Z", colour, "cut"]])
  c.fillStyle = "#ffffff"
  c.font = "900 25px system-ui, sans-serif"
  c.textAlign = "center"
  c.fillText(text, 0, -8)
  c.restore()
}

export function draw(c: Ctx, v: View, g: Game, dt: number) {
  v.time += dt
  const f = g.fight
  const cur = g.curious
  sky(c, v, g)

  const marker = { x: toX(v, g.aimX), y: toY(v, markerV(g.power)) }
  const aiming = g.phase === "aim"
  let over = false
  for (const s of g.signs) {
    const on = aiming && Math.hypot(s.x - g.aimX, s.v - markerV(g.power)) < REACH * 0.75
    over ||= on
    ripple(c, v, s, on)
  }

  // The explorer, the rod, and where its tip is.
  const bob = v.stand === "boat" && !v.still ? Math.sin(v.time * 1.3) * 3 : 0
  const [cx, feet, s] = [v.w / 2, v.feet + bob, v.s]
  const hand = { x: cx + 25 * s, y: feet - 34 * s }
  const target = cur && f ? { x: toX(v, cur.x), y: toY(v, cur.v) } : null
  const want = aiming ? 0.35 + 0.6 * Math.min(1, g.t * 4) : g.phase === "fly" ? -0.25 : target ? clamp(Math.atan2(target.x - hand.x, hand.y - target.y) * 0.6, -0.8, 0.8) : g.phase === "wait" ? 0.15 : 0.35
  v.rod += (want - v.rod) * (1 - Math.exp(-(g.phase === "fly" ? 26 : 9) * dt))
  const pull = f ? f.tension : 0
  const length = (128 - 30 * pull) * s
  const droop = pull * 34 * s
  const lean = target ? Math.sign(target.x - hand.x) : 1
  const tip = { x: hand.x + Math.sin(v.rod) * length + droop * 0.5 * lean, y: hand.y - Math.cos(v.rod) * length + droop }

  v.gauge += ((f ? 1 : 0) - v.gauge) * (1 - Math.exp(-14 * dt))
  if (v.gauge > 0.02) {
    const shake = f && f.tension > GOOD[1] && !v.still ? Math.sin(v.time * 70) * 2 : 0
    c.save()
    c.translate(shake, 0)
    gauge(c, v, pull, v.gauge)
    c.restore()
  }

  if (aiming) {
    c.save()
    c.setLineDash([3, 11])
    c.lineCap = "round"
    c.strokeStyle = "#ffffffcc"
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(marker.x, v.near + 8)
    c.lineTo(marker.x, marker.y + 12)
    c.stroke()
    c.setLineDash([])
    const k = depth(markerV(g.power)) * (over ? 1.18 : 1)
    for (const [colour, width] of [["#ffffff", 10], [over ? "#ff8a3d" : INK, 5]] as const) {
      c.strokeStyle = colour
      c.lineWidth = width
      ellipse(c, marker.x, marker.y, 25 * k, 0.5)
      c.stroke()
    }
    c.restore()
  } else if (g.phase === "look") {
    c.save()
    c.translate(marker.x, v.near - 14)
    paste(c, [["M0-13L12 5L0 0L-12 5Z", "#ff8a3d", "cut"]])
    c.restore()
  }

  // What is in the water, or above it.
  const deep = mix(light(g.day).near, SHADE, 0.62)
  let end: { x: number; y: number } | null = null
  if (cur && g.phase === "wait") {
    const way = cur.stage === "shy" ? cur.x - g.float.x || 1 : g.float.x - cur.x || 1
    const sway = v.still ? 0 : Math.sin(v.time * 5) * 0.05
    fishShadow(c, v, cur.fish, cur.x - Math.sign(way) * (cur.stage === "come" ? 0 : 0.28) + sway, cur.v, cur.size, way, deep)
  }
  if (g.phase === "fly") {
    const p = clamp(g.t / FLIGHT, 0, 1)
    end = { x: tip.x + (toX(v, g.float.x) - tip.x) * p, y: tip.y + (toY(v, g.float.v) - tip.y) * p - Math.sin(p * Math.PI) * 70 * s }
    float(c, end.x, end.y, depth(g.float.v), 0)
  } else if (g.phase === "wait") {
    v.dip = Math.max(0, v.dip - dt * 3.2)
    const bite = cur?.stage === "bite"
    const k = depth(g.float.v) * clamp(v.unit / 60, 0.85, 1.35) * 1.4
    const calm = v.still ? 0 : Math.sin(v.time * 2.4) * 1.5
    end = { x: toX(v, g.float.x), y: toY(v, g.float.v) + calm }
    float(c, end.x, end.y, k, bite ? 0.85 : v.dip * 0.4)
    if (bite) {
      const jump = v.still ? 0 : Math.abs(Math.sin(g.t * 9)) * 5
      tag(c, end.x, end.y - 34 * k - jump, "!", 1.25, "#e8453c")
    }
    end.y -= bite ? 0 : 20 * k
  } else if (g.phase === "back") {
    const p = clamp(g.t / 0.35, 0, 1)
    end = { x: toX(v, g.float.fromX) + (tip.x - toX(v, g.float.fromX)) * p, y: toY(v, g.float.fromV) + (tip.y - toY(v, g.float.fromV)) * p }
    if (p < 1) float(c, end.x, end.y, 0.9, 0)
  } else if (cur && f && target) {
    const leap = f.mode === "leap" ? 1 - f.left / f.span : 0
    const high = Math.sin(leap * Math.PI) * 88 * depth(cur.v)
    end = { x: target.x, y: target.y - high }
    if (f.mode === "leap") {
      c.fillStyle = `${SHADE}40`
      ellipse(c, target.x, target.y + 5, 24)
      c.fill()
      c.save()
      c.translate(end.x, end.y)
      const k = depth(cur.v) * (0.78 + 0.16 * rarityOf(cur.fish) + 0.14 * cur.size) * clamp(v.unit / 60, 0.8, 1.35)
      c.scale(f.side > 0 ? -k : k, k)
      c.rotate((0.5 - leap) * 1.5)
      paste(c, FISH_ART[cur.fish], { shadow: 0 })
      c.restore()
      // The line runs to its mouth.
      const tilt = (0.5 - leap) * 1.5
      end.x += f.side * Math.cos(tilt) * 34 * k
      end.y -= Math.sin(tilt) * 34 * k
    } else {
      const wriggle = v.still ? 0 : Math.sin(v.time * (f.mode === "dash" ? 34 : 12)) * 0.045
      fishShadow(c, v, cur.fish, cur.x + wriggle, cur.v, cur.size, f.side, deep)
      c.strokeStyle = "#ffffffc8"
      c.lineWidth = f.mode === "dash" ? 4.5 : 3
      const beat = (v.time * (f.mode === "dash" ? 3 : 1.4)) % 1
      c.globalAlpha = 1 - beat
      ellipse(c, target.x, target.y + 3, 14 + beat * 28)
      c.stroke()
      c.globalAlpha = 1
      if (f.mode === "tell") tag(c, target.x, target.y - 26, f.next === "leap" ? "↑" : "»", 1.1, "#1b2a44")
    }
  }

  if (end) {
    const sag = f ? (1 - pull) * 34 : g.phase === "wait" ? 30 : 8
    c.lineCap = "round"
    for (const [colour, width] of [[`${SHADE}66`, 3.4], [f ? (pull > 0.94 ? "#ff4b3e" : pull > GOOD[1] ? "#ffb03d" : "#ffffff") : "#ffffff", 2]] as const) {
      c.strokeStyle = colour
      c.lineWidth = width
      c.beginPath()
      c.moveTo(tip.x, tip.y)
      c.quadraticCurveTo((tip.x + end.x) / 2, (tip.y + end.y) / 2 + sag, end.x, end.y)
      c.stroke()
    }
  }

  // Planks or a hull, then whoever stands on it.
  c.save()
  c.translate(cx, feet)
  c.scale(s, s)
  if (v.stand === "boat") paste(c, BOAT)
  else {
    const planks: [string, string, "cut"][] = []
    for (let i = 0; i < 4; i++) {
      const y = 22 - i * 13
      const wide = 60 - i * 4 + (i % 2) * 3
      planks.push([`M${-wide} ${y}L${-wide + 2} ${y - 12}H${wide - 1}L${wide + 1} ${y}Z`, i % 2 ? "#c98f5f" : "#b57a4c", "cut"])
    }
    paste(c, [["M-54-30H-44V30H-54ZM44-30H54V30H44Z", "#8a5a3b", "cut"], ...planks])
  }
  paste(c, EXPLORER)
  c.restore()
  c.strokeStyle = "#5a3a25"
  c.lineCap = "round"
  for (const [colour, width, dx] of [[`${SHADE}40`, 5, 3], ["#ffffffd0", 7, 0], ["#8a5a3b", 4.4, 0]] as const) {
    c.strokeStyle = colour
    c.lineWidth = width * s
    c.beginPath()
    c.moveTo(hand.x - 4 * s + dx, hand.y + 16 * s + dx)
    c.quadraticCurveTo(hand.x + Math.sin(v.rod * 0.5) * length * 0.62 + dx, hand.y - Math.cos(v.rod * 0.5) * length * 0.62 + dx, tip.x + dx, tip.y + dx)
    c.stroke()
  }
  c.save()
  c.translate(hand.x - 2 * s, hand.y + 8 * s)
  c.scale(s, s)
  paste(c, [["M-12 6Q-14-6 0-9Q11-8 8 3Q2 12-12 6Z", "#f5f6f8", "cut"]], { shadow: 2 })
  c.restore()

  for (const b of v.bits) {
    b.left -= dt
    b.vy += 420 * dt
    b.x += b.vx * dt
    b.y += b.vy * dt
    c.globalAlpha = clamp(b.left * 3, 0, 1)
    c.fillStyle = b.colour
    c.beginPath()
    if (b.colour === "#ffffff") c.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    else c.rect(b.x - b.r * 1.3, b.y - b.r, b.r * 2.6, b.r * 2.4 * Math.sin(b.left * 14))
    c.fill()
  }
  c.globalAlpha = 1
  v.bits = v.bits.filter((b) => b.left > 0)
}
