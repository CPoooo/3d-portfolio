import { PALETTE as P } from "@/components/world/palette"
import { EDGE_WHITE, GOLD, PAD, type Sprite, type SpriteName, cutOut } from "./art"
import { type Camera, type Dot, chase, horizon, project, trace, whole } from "./camera"
import { TAU, type Vec, clamp, ease, lerp, random, wrap } from "./math"
import { GHOST, KART, type Pose, drawKart } from "./model"
import { DRIFT_AT, type Thumb } from "./input"
import { type Card, type Island, buildIsland } from "./scenery"
import { CRUMPLE, GOLD_FROM, GOLD_TO, type Kart, foldAt } from "./sim"
import { type Biome, EDGE, ROAD, type Track, at, beside } from "./tracks"

/** Everything that is drawn. It reads the race and never changes it. */

const LOOK: Record<Biome, { ground: string; patch: string; verge: string; road: string; dash: string }> = {
  meadow: { ground: P.grass, patch: P.leaf, verge: P.grassLight, road: P.path, dash: P.pathEdge },
  mesa: { ground: P.mesa, patch: P.mesaDark, verge: P.mesaLight, road: P.path, dash: P.pathEdge },
  coast: { ground: P.sand, patch: P.coast, verge: P.wetSand, road: P.white, dash: P.cloudShade },
}
/** Which way shadows fall on the ground, per unit of height. */
const SUN: Vec = [0.5, 0.42]
const BUNTING = [P.accent, P.white, P.skyTop, GOLD, P.leaf]

/** Where a kart was drawn between two steps of the race. */
export type Shown = Pose & { dir: number }
export type Frame = {
  me: Shown
  kart: Kart
  ghost: Pose | null
  thumb: Thumb | null
  /** Seconds since the last frame. */
  dt: number
  /** Show the fold meter and the thumb guide. */
  controls: boolean
}

type Scrap = { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; age: number; life: number; colour: string; size: number }
type Crease = { quad: Vec[]; gold: boolean; age: number }
type Pop = { text: string; colour: string; age: number }

export function createScene(canvas: HTMLCanvasElement, still: boolean) {
  const c = canvas.getContext("2d", { alpha: false })!
  let w = 1
  let h = 1
  let ratio = 1
  let track: Track
  let island: Island
  let sprites: Record<SpriteName, Sprite>
  let fixed: Camera | null = null
  let wantWhole = false
  let yaw = 0
  let wide = 1
  let shake = 0
  let time = 0
  let font = "system-ui"
  let clouds: { a: number; up: number; size: number }[] = []
  let flecks: Vec[][] = []
  let scraps: Scrap[] = []
  let creases: Crease[] = []
  let pops: Pop[] = []
  let lastWheels: Vec[] | null = null
  const rnd = random(9)

  const shape = (dots: readonly Vec[] | readonly Dot[]) => {
    for (let i = 0; i < dots.length; i++) if (i) c.lineTo(dots[i][0], dots[i][1])
      else c.moveTo(dots[i][0], dots[i][1])
    c.closePath()
  }
  /** Fills a flat shape lying on the ground. */
  const flat = (cam: Camera, colour: string, points: readonly Vec[], dx = 0, dy = 0) => {
    c.beginPath()
    trace(c, cam, points, dx, dy)
    c.fillStyle = colour
    c.fill()
  }
  /** One flat sheet: its shadow, its colour and its cut edge. */
  const sheet = (cam: Camera, colour: string, lift: number, ...outlines: Vec[][]) => {
    c.globalAlpha = 0.16
    c.beginPath()
    for (const o of outlines) trace(c, cam, o, SUN[0] * lift, SUN[1] * lift)
    c.fillStyle = P.shade
    c.fill("evenodd")
    c.globalAlpha = 1
    c.beginPath()
    for (const o of outlines) trace(c, cam, o)
    c.fillStyle = colour
    c.fill("evenodd")
    c.strokeStyle = EDGE_WHITE
    c.lineWidth = fixed ? 1 : 2
    c.stroke()
  }

  function setTrack(next: Track) {
    track = next
    island = buildIsland(track)
    const r = random(track.seed + 1)
    clouds = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU + r() * 0.4, up: 0.03 + r() * 0.11, size: 0.7 + r() * 0.7 }))
    flecks = Array.from({ length: 70 }, () => {
      const [a, d, l] = [r() * TAU, 78 + r() * 90, 2.5 + r() * 4]
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d]
      return [[x - l, y], [x - l * 0.2, y - 0.9], [x + l, y], [x + l * 0.3, y + 0.5]] as Vec[]
    })
    scraps = []
    creases = []
    pops = []
    lastWheels = null
    refit()
    repaint()
  }

  function refit() {
    if (!track) return
    fixed = wantWhole ? whole(w, h, track) : null
  }

  /** Paints the cutouts. Slow, so it's done for a new track or a new size, never during a race. */
  function repaint() {
    if (!track) return
    const scale = Math.min(56, (Math.min(w, h) / 15) * ratio * 1.2)
    sprites = cutOut([...new Set(island.props.map((p) => p.kind)), "cloud", "sun"], Math.max(18, fixed ? 24 : scale))
  }

  function resize(width: number, height: number, pixels: number) {
    const moved = Math.max(1, width) !== w || Math.max(1, height) !== h
    w = Math.max(1, width)
    h = Math.max(1, height)
    ratio = pixels
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    refit()
    if (moved) repaint()
  }

  function sky(cam: Camera) {
    const line = horizon(cam)
    c.fillStyle = P.skyMid
    c.fillRect(0, 0, w, h)
    if (line > 0) {
      c.fillStyle = P.skyHorizon
      c.fillRect(0, line - h * 0.05, w, h * 0.05)
      const hang = (sprite: Sprite, a: number, up: number, size: number) => {
        const off = wrap(a - cam.yaw)
        if (Math.abs(off) > 1.2) return
        const s = (h / 40) * size
        c.drawImage(sprite.image, cam.cx + Math.tan(off) * cam.zoom * 0.8 - (sprite.w * s) / 2, line - up * h - sprite.h * s, sprite.w * s, sprite.h * s)
      }
      hang(sprites.sun, 0.7, 0.05, 1)
      for (const cloud of clouds) hang(sprites.cloud, cloud.a, cloud.up - 0.02, cloud.size)
    }
    const top = Math.max(0, line)
    c.fillStyle = P.seaDeep
    c.fillRect(0, top, w, h - top)
    c.globalAlpha = 0.55
    const mid = track.line2d[0]
    for (const f of flecks) {
      const d = project(cam, mid[0] + f[1][0], mid[1] + f[1][1])
      if (d[3] > 4) flat(cam, P.skyMid, f, mid[0], mid[1])
    }
    c.globalAlpha = 1
  }

  function ground(cam: Camera) {
    const look = LOOK[track.biome]
    sheet(cam, P.seaShallow, 0, island.shallows)
    sheet(cam, P.sand, 1.6, island.beach)
    sheet(cam, look.ground, 1.4, island.ground)
    c.globalAlpha = 0.35
    for (const p of island.patches) flat(cam, look.patch, p)
    c.globalAlpha = 1
    sheet(cam, look.verge, 0.9, ...island.verge)
    sheet(cam, look.road, 0.7, ...island.road)
    c.beginPath()
    for (const d of island.dashes) trace(c, cam, d)
    c.fillStyle = look.dash
    c.fill()
    if (island.gap) {
      sheet(cam, P.seaShallow, 0, island.gap)
      ramp(cam)
    }
    startLine(cam)
  }

  /** The two-row chequered line. */
  function startLine(cam: Camera) {
    const squares = 10
    for (let row = 0; row < 2; row++)
      for (let k = 0; k < squares; k++) {
        const [a, b] = [-ROAD + (k * ROAD * 2) / squares, -ROAD + ((k + 1) * ROAD * 2) / squares]
        flat(cam, (row + k) % 2 ? P.white : P.visor, [beside(track, row, a), beside(track, row, b), beside(track, row + 1, b), beside(track, row + 1, a)])
      }
  }

  function ramp(cam: Camera) {
    const i = Math.round(track.rampAt / track.step)
    const low = i - 4
    const lip = 1.1
    const corner = (n: number, side: number, z: number) => {
      const [a, b, t] = [beside(track, Math.floor(n), side), beside(track, Math.floor(n) + 1, side), n - Math.floor(n)]
      return project(cam, lerp(a[0], b[0], t), lerp(a[1], b[1], t), z)
    }
    const top: Dot[] = [corner(low, -ROAD, 0), corner(low, ROAD, 0), corner(i, ROAD, lip), corner(i, -ROAD, lip)]
    if (top.some((d) => d[3] < 1.5)) return
    const face = (dots: Dot[], colour: string) => {
      c.beginPath()
      shape(dots)
      c.fillStyle = colour
      c.fill()
      c.stroke()
    }
    c.strokeStyle = EDGE_WHITE
    c.lineWidth = 2
    face([corner(i, -ROAD, 0), corner(i, ROAD, 0), top[2], top[3]], P.mesaDark)
    for (const s of [-ROAD, ROAD]) face([corner(low, s, 0), corner(i, s, 0), corner(i, s, lip)], P.mesa)
    face(top, P.accent)
    // Two folded arrows up the slope.
    for (const from of [0.18, 0.55]) {
      const put = (t: number, side: number) => corner(low + (i - low) * t, side, lip * t)
      const arrow = [put(from, -2), put(from + 0.22, 0), put(from, 2), put(from + 0.16, 2), put(from + 0.38, 0), put(from + 0.16, -2)]
      c.beginPath()
      shape(arrow)
      c.fillStyle = P.white
      c.fill()
    }
  }

  /** A piece of card standing on the ground, seen as thin as it really is from its end. */
  function card(cam: Camera, k: Card): { depth: number; draw(): void } | null {
    const [a, b] = [project(cam, k.from[0], k.from[1]), project(cam, k.to[0], k.to[1])]
    if (a[3] < 2.5 || b[3] < 2.5 || Math.min(a[0], b[0]) > w + 40 || Math.max(a[0], b[0]) < -40) return null
    const put = (t: number, up: number) => project(cam, lerp(k.from[0], k.to[0], t), lerp(k.from[1], k.to[1], t), up * k.height)
    return {
      depth: (a[3] + b[3]) / 2,
      draw() {
        // Far away the shadow is thinner than a pixel.
        c.globalAlpha = 0.16
        if (a[2] >= 8) flat(cam, P.shade, [k.from, k.to, [k.to[0] + SUN[0] * k.height, k.to[1] + SUN[1] * k.height], [k.from[0] + SUN[0] * k.height, k.from[1] + SUN[1] * k.height]])
        c.globalAlpha = 1
        c.beginPath()
        shape([a, b, put(1, 1), put(0, 1)])
        c.fillStyle = k.arrow ? P.visor : k.tint ? P.accent : P.white
        c.fill()
        c.strokeStyle = EDGE_WHITE
        c.lineWidth = Math.max(0.7, a[2] * 0.05)
        c.stroke()
        if (!k.arrow) return
        // The arrow follows the road, which runs from the card's start to its end.
        for (const from of [0.14, 0.5]) {
          c.beginPath()
          shape([put(from, 0.2), put(from + 0.2, 0.5), put(from, 0.8), put(from + 0.16, 0.8), put(from + 0.36, 0.5), put(from + 0.16, 0.2)])
          c.fillStyle = GOLD
          c.fill()
        }
      },
    }
  }

  function bunting(cam: Camera): { depth: number; draw(): void } | null {
    const ends = [-1, 1].map((s) => beside(track, 1, s * (EDGE + 0.5)))
    const dots = ends.map((e) => project(cam, e[0], e[1]))
    if (dots.some((d) => d[3] < 3)) return null
    const depth = (dots[0][3] + dots[1][3]) / 2
    return {
      depth,
      draw() {
        // It thins out as you drive under it.
        c.globalAlpha = clamp((depth - 9) / 6, 0.15, 1)
        const put = (t: number, z: number) => project(cam, lerp(ends[0][0], ends[1][0], t), lerp(ends[0][1], ends[1][1], t), z)
        c.strokeStyle = EDGE_WHITE
        for (const t of [0, 1]) {
          const [foot, top] = [put(t, 0), put(t, 6)]
          c.lineWidth = foot[2] * 0.42
          c.beginPath()
          c.moveTo(foot[0], foot[1])
          c.lineTo(top[0], top[1])
          c.stroke()
          c.strokeStyle = P.bark
          c.lineWidth = foot[2] * 0.28
          c.stroke()
          c.strokeStyle = EDGE_WHITE
        }
        const sag = (t: number) => 5.7 - Math.sin(t * Math.PI) * 0.8
        const flags = 11
        c.lineWidth = Math.max(0.8, dots[0][2] * 0.06)
        for (let k = 0; k < flags; k++) {
          const [a, b, m] = [k / flags + 0.008, (k + 1) / flags - 0.008, (k + 0.5) / flags]
          c.beginPath()
          shape([put(a, sag(a)), put(b, sag(b)), put(m, sag(m) - 1.25)])
          c.fillStyle = BUNTING[k % BUNTING.length]
          c.fill()
          c.stroke()
        }
        c.globalAlpha = 1
      },
    }
  }

  function prop(cam: Camera, name: SpriteName, x: number, y: number, size: number, kartDot: Dot): { depth: number; draw(): void } | null {
    const base = project(cam, x, y)
    if (base[3] < 4) return null
    const sprite = sprites[name]
    const s = base[2] * size
    const [sw, sh] = [sprite.w * s, sprite.h * s]
    if (base[0] + sw < 0 || base[0] - sw > w || base[1] - sh > h || base[1] < 0) return null
    return {
      depth: base[3],
      draw() {
        // Fades when it would hide the kart.
        const hides = !fixed && base[3] < kartDot[3] && Math.abs(base[0] - kartDot[0]) < sw / 2 + 30
        c.globalAlpha = hides ? 0.3 : 1
        c.drawImage(sprite.image, base[0] - sw / 2, base[1] - sh + PAD * s, sw, sh)
        c.globalAlpha = 1
      },
    }
  }

  /** The cutout's own outline, lying on the ground. */
  function propShadow(cam: Camera, name: SpriteName, x: number, y: number, size: number) {
    const sprite = sprites[name]
    const tall = sprite.h * size
    const base = project(cam, x, y)
    const tip = project(cam, x + SUN[0] * tall, y + SUN[1] * tall)
    if (base[3] < 4 || tip[3] < 4 || base[0] < -300 || base[0] > w + 300 || base[1] < 0) return
    // Too far away to tell a shadow from the ground.
    if (base[2] < 5 && !fixed) return
    const s = base[2] * size
    const [iw, ih] = [sprite.shadow.width, sprite.shadow.height]
    c.save()
    c.transform((sprite.w * s) / iw, 0, (base[0] - tip[0]) / ih, (base[1] - tip[1]) / ih, tip[0], tip[1])
    c.drawImage(sprite.shadow, -iw / 2, 0)
    c.restore()
  }

  function kartShadow(cam: Camera, p: Pose, size: number) {
    const [cos, sin] = [Math.cos(p.nose), Math.sin(p.nose)]
    const [ox, oy] = [p.x + SUN[0] * (p.z + 0.5), p.y + SUN[1] * (p.z + 0.5)]
    flat(cam, P.shade, [[1.4, -0.7], [1.4, 0.7], [-1.35, 1], [-1.35, -1]].map(([f, r]): Vec => [ox + (f * cos - r * sin) * size, oy + (f * sin + r * cos) * size]))
  }

  /**
   * The fold meter: an arc on the ground around the kart that fills while you
   * hold a drift. You can see the gold part coming, so the timing can be learnt.
   */
  function meter(cam: Camera, me: Shown, k: Kart, size: number) {
    const [from, sweep] = [me.dir + Math.PI - k.drift * 0.2, -k.drift * 4.4]
    const band = (a: number, b: number, r0: number, r1: number): Vec[] => {
      const n = 12
      const arc = (r: number) => Array.from({ length: n + 1 }, (_, i): Vec => {
        const t = from + sweep * lerp(a, b, i / n)
        return [me.x + Math.cos(t) * r * size, me.y + Math.sin(t) * r * size]
      })
      return [...arc(r0), ...arc(r1).reverse()]
    }
    const [g0, g1] = [GOLD_FROM / CRUMPLE, GOLD_TO / CRUMPLE]
    const now = clamp(k.held / CRUMPLE, 0, 1)
    c.globalAlpha = 0.55
    flat(cam, P.white, band(0, 1, 2.1, 2.65))
    c.globalAlpha = 1
    flat(cam, GOLD, band(g0, g1, 2, 2.8))
    const state = foldAt(k.held)
    flat(cam, state === "crisp" ? P.accent : P.visor, band(0, now, 2.2, 2.55))
  }

  function burst(me: Shown, count: number, colours: string[], power: number, back = 0) {
    if (still) return
    for (let i = 0; i < count && scraps.length < 90; i++) {
      const a = me.dir + Math.PI * back + (rnd() - 0.5) * (back ? 1.4 : TAU)
      const v = power * (0.4 + rnd())
      scraps.push({
        x: me.x - Math.cos(me.nose), y: me.y - Math.sin(me.nose), z: me.z + 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + rnd() * power * 0.7,
        spin: rnd() * 9, age: 0, life: 0.5 + rnd() * 0.5, colour: colours[i % colours.length], size: 0.12 + rnd() * 0.16,
      })
    }
  }

  function moveBits(dt: number, f: Frame) {
    const { me, kart: k } = f
    for (const s of scraps) {
      s.age += dt
      s.vz -= 14 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.z = Math.max(0.03, s.z + s.vz * dt)
    }
    scraps = scraps.filter((s) => s.age < s.life)
    for (const q of creases) q.age += dt
    creases = creases.filter((q) => q.age < 5)
    for (const p of pops) p.age += dt
    pops = pops.filter((p) => p.age < 0.9)

    // A held drift leaves two creases in the road.
    if (k.drift && k.z === 0) {
      const side: Vec = [-Math.sin(me.nose) * 0.75, Math.cos(me.nose) * 0.75]
      const [bx, by] = [me.x - Math.cos(me.nose) * 0.8, me.y - Math.sin(me.nose) * 0.8]
      const wheels: Vec[] = [[bx - side[0], by - side[1]], [bx + side[0], by + side[1]]]
      if (lastWheels && Math.hypot(wheels[0][0] - lastWheels[0][0], wheels[0][1] - lastWheels[0][1]) < 0.5) return
      if (lastWheels) {
        const gold = foldAt(k.held) === "crisp"
        const [nx, ny] = [-Math.sin(me.dir) * 0.13, Math.cos(me.dir) * 0.13]
        wheels.forEach((p, i) => {
          const q = lastWheels![i]
          creases.push({ gold, age: 0, quad: [[q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny]] })
        })
        if (creases.length > 260) creases.splice(0, 2)
      }
      lastWheels = wheels
      if (rnd() < dt * 26) burst(me, 1, [LOOK[track.biome].verge, P.white], 3, 1)
    } else lastWheels = null
    if (k.boost > 0 && rnd() < dt * 40) burst(me, 1, [GOLD, P.accent, P.white], 5, 1)
    if (k.offRoad && k.z === 0 && k.speed > 5 && rnd() < dt * 30) burst(me, 1, [LOOK[track.biome].verge, LOOK[track.biome].ground], 4, 1)
  }

  function guide(t: Thumb) {
    // Where your thumb started, and how far a drift is.
    const y = h * 0.86
    c.globalAlpha = 0.5
    c.fillStyle = P.white
    c.beginPath()
    c.roundRect(t.anchor - DRIFT_AT - 22, y - 13, (DRIFT_AT + 22) * 2, 26, 13)
    c.fill()
    c.fillStyle = GOLD
    c.globalAlpha = 0.9
    for (const s of [-1, 1]) {
      c.beginPath()
      c.arc(t.anchor + s * (DRIFT_AT + 8), y, 7, 0, TAU)
      c.fill()
    }
    c.globalAlpha = 1
    c.fillStyle = t.drifting ? P.accent : P.visor
    c.strokeStyle = EDGE_WHITE
    c.lineWidth = 3
    c.beginPath()
    c.arc(clamp(t.x, t.anchor - 82, t.anchor + 82), y, 15, 0, TAU)
    c.fill()
    c.stroke()
  }

  function draw(f: Frame) {
    const { me, kart: k } = f
    const dt = Math.min(f.dt, 0.1)
    time += dt
    if (still) {
      yaw = wrap(yaw + wrap(me.dir - yaw) * ease(4, dt))
      wide = 1
      shake = 0
    } else {
      yaw = wrap(yaw + wrap(me.dir - yaw) * ease(5.5, dt))
      wide += ((k.boost > 0 ? 0.88 : 1) - wide) * ease(6, dt)
      shake = Math.max(0, shake - dt * 3)
    }
    moveBits(dt, f)
    const cam = fixed ?? chase(w, h, me.x, me.y, yaw, wide)
    const size = fixed ? clamp(22 / project(cam, me.x, me.y)[2], 1, 3.4) : 1.12
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (shake > 0 && !fixed) c.translate(Math.sin(time * 71) * shake * 7, Math.cos(time * 83) * shake * 7)

    sky(cam)
    ground(cam)
    for (const q of creases) {
      c.globalAlpha = clamp(1.4 - q.age / 3.4, 0, 1) * (q.gold ? 1 : 0.55)
      flat(cam, q.gold ? GOLD : P.shade, q.quad)
    }
    c.globalAlpha = 0.2
    for (const p of island.props) if (p.kind !== "boat") propShadow(cam, p.kind, p.x, p.y, p.size)
    if (f.ghost) kartShadow(cam, f.ghost, size)
    kartShadow(cam, me, size)
    c.globalAlpha = 1
    if (k.drift && f.controls) meter(cam, me, k, fixed ? size * 0.9 : 1)

    const kartDot = project(cam, me.x, me.y)
    const jobs: { depth: number; draw(): void }[] = []
    const add = (job: { depth: number; draw(): void } | null) => job && jobs.push(job)
    for (const p of island.props) add(prop(cam, p.kind, p.x, p.y, p.size, kartDot))
    for (const q of island.cards) add(card(cam, q))
    add(bunting(cam))
    jobs.push({ depth: kartDot[3], draw: () => drawKart(c, cam, me, KART, size) })
    const ghost = f.ghost
    if (ghost) {
      const d = project(cam, ghost.x, ghost.y)
      // Fades out when it sits on top of your own kart.
      const near = Math.hypot(ghost.x - me.x, ghost.y - me.y)
      if (d[3] > 2.5) jobs.push({ depth: d[3], draw: () => {
        c.globalAlpha = clamp(near / 5, 0.12, 0.62)
        drawKart(c, cam, ghost, GHOST, size)
        c.globalAlpha = 1
      } })
    }
    for (const s of scraps) {
      const d = project(cam, s.x, s.y, s.z)
      if (d[3] > 2) jobs.push({ depth: d[3], draw: () => {
        const r = s.size * d[2]
        const a = s.age * s.spin
        const [px, py] = [Math.cos(a) * r, Math.sin(a) * r]
        c.beginPath()
        c.moveTo(d[0] + px, d[1] + py)
        c.lineTo(d[0] - py, d[1] + px * 0.6)
        c.lineTo(d[0] - px, d[1] - py)
        c.lineTo(d[0] + py, d[1] - px * 0.6)
        c.fillStyle = s.colour
        c.fill()
      } })
    }
    jobs.sort((a, b) => b.depth - a.depth)
    for (const job of jobs) job.draw()

    const above = project(cam, me.x, me.y, me.z + 2.8 * size)
    for (const p of pops) {
      const grow = still ? 1 : 1 + 0.5 * Math.max(0, 1 - p.age * 9)
      c.globalAlpha = clamp((0.9 - p.age) * 4, 0, 1)
      c.font = `800 ${Math.round(clamp(w * 0.07, 24, 38) * grow)}px ${font}`
      c.textAlign = "center"
      c.lineJoin = "round"
      c.lineWidth = 7
      c.strokeStyle = EDGE_WHITE
      const y = above[1] - 8 - (still ? 0 : p.age * 34)
      c.strokeText(p.text, above[0], y)
      c.fillStyle = p.colour
      c.fillText(p.text, above[0], y)
    }
    c.globalAlpha = 1
    if (f.controls && f.thumb?.down) guide(f.thumb)
  }

  return {
    setTrack,
    resize,
    draw,
    burst,
    pop(text: string, colour: string) {
      pops = [{ text, colour, age: 0 }]
    },
    bump(hard: number) {
      if (!still) shake = clamp(hard / 14, 0, 0.8)
    },
    /** Puts the camera straight behind the kart, for a new race. */
    settle(dir: number) {
      yaw = dir
      wide = 1
      shake = 0
      scraps = []
      creases = []
      pops = []
      lastWheels = null
    },
    setWhole(on: boolean) {
      if (on === wantWhole) return
      wantWhole = on
      refit()
      repaint()
    },
    setFont(family: string) {
      font = family
    },
  }
}
export type Scene = ReturnType<typeof createScene>

/** The track's outline as an SVG path, for the menu. */
export function outline(track: Track, size: number) {
  const xs = track.line2d.map((p) => p[0])
  const ys = track.line2d.map((p) => p[1])
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)]
  const s = (size - 14) / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0)
  const [px, py] = [(size - (Math.max(...xs) - x0) * s) / 2, (size - (Math.max(...ys) - y0) * s) / 2]
  const put = (p: Vec) => `${(px + (p[0] - x0) * s).toFixed(1)} ${(py + (p[1] - y0) * s).toFixed(1)}`
  const every = track.line2d.filter((_, i) => i % 4 === 0)
  return { d: `M${every.map(put).join("L")}Z`, start: put(at(track.line2d, 0)).split(" ") }
}
