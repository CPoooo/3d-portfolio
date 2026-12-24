import { PALETTE as P } from "@/components/world/palette"
import { LANES, LOW_WATER, MUZZLE, PEBBLE_SPEED, type Kind } from "./rules"
import { drawCreature, halfSize } from "./cutouts"
import { alpha, crests, disc, drawGrain, mix, poly, SHADOW, type Ctx } from "./paper"
import { drawBackdrop, drawHeadlands, laneX, layout, rowY, type View } from "./scenery"
import type { Creature, Game, TideEvent } from "./sim"

/** Draws a game. Reads the rules' state, never writes it. */
export type Scene = {
  view: View
  resize(w: number, h: number): void
  /** Turn what just happened into scraps, splashes and numbers. */
  note(event: TideEvent, g: Game): void
  render(g: Game, dt: number): void
  clear(): void
}

type Scrap = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; fill: string; life: number; drop: boolean }
type Label = { x: number; y: number; text: string; age: number; big: boolean }
type Pearl = { x: number; y: number; age: number }

const SHEETS = 8
const SCRAP_COLOURS: Record<Kind, string[]> = {
  fold: [P.accent, P.mesa, P.white],
  dart: [P.white, P.cloudShade, P.accent],
  crab: [P.mesa, P.mesaDark, P.white],
  puffer: [P.leafLight, P.leaf, P.white],
  turtle: [P.grassDeep, P.mesaCap, P.leafLight],
  whale: [P.visor, P.white, P.seaDeep, P.cloudShade],
}

export function createScene(canvas: HTMLCanvasElement, still: boolean): Scene {
  const ctx = canvas.getContext("2d")!
  const back = document.createElement("canvas")
  const front = document.createElement("canvas")
  let view = layout(390, 700)
  let ratio = 1
  let time = 0
  let shake = 0
  let recoil = 1
  let lean = 0
  /** How far up the beach the sand is still wet. */
  let wet = LOW_WATER
  let pull = 0
  let warn = 0
  let scraps: Scrap[] = []
  let labels: Label[] = []
  let pearls: Pearl[] = []
  const wobble = Array.from({ length: LANES }, () => 1)
  const most = still ? 24 : 150

  function layer(target: HTMLCanvasElement, paint: (c: Ctx) => void) {
    target.width = canvas.width
    target.height = canvas.height
    const c = target.getContext("2d")!
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    paint(c)
  }

  function resize(w: number, h: number) {
    // Sharp on a phone, without asking a big screen for more than about 2.6 million pixels.
    ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h)))
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    view = layout(w, h)
    layer(back, (c) => drawBackdrop(c, view))
    layer(front, (c) => {
      drawHeadlands(c, view)
      drawGrain(c, w, h)
    })
  }

  function scatter(x: number, y: number, count: number, colours: string[], force: number, drop = false) {
    const n = still ? Math.ceil(count / 4) : count
    for (let i = 0; i < n && scraps.length < most; i++) {
      const a = Math.random() * Math.PI * 2
      const v = force * (0.35 + Math.random() * 0.65) * view.lane
      scraps.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - view.lane * 1.6,
        turn: a, spin: (Math.random() - 0.5) * 16, size: view.lane * (0.06 + Math.random() * 0.09),
        fill: colours[i % colours.length], life: 0.5 + Math.random() * 0.45, drop,
      })
    }
  }

  function note(e: TideEvent, g: Game) {
    if (e.type === "throw") recoil = 0
    else if (e.type === "pop") {
      const x = laneX(view, e.x)
      const y = rowY(view, e.y)
      scatter(x, y, e.kind === "whale" ? 60 : 13, SCRAP_COLOURS[e.kind], e.kind === "whale" ? 7 : 3.4)
      labels.push({ x, y, text: `+${e.points}`, age: 0, big: e.stranded })
      pearls.push({ x, y, age: 0 })
      if (e.stranded) pearls.push({ x: x + 9, y: y + 7, age: -0.12 })
      if (e.kind === "whale") shake = 1
    } else if (e.type === "hit") scatter(laneX(view, e.x), rowY(view, e.y), 2, [P.white, P.rock], 1.8)
    else if (e.type === "tink") scatter(laneX(view, e.x), rowY(view, e.y), 2, [P.grassLight, P.rock], 2.2)
    else if (e.type === "burst") {
      scatter(laneX(view, e.x), rowY(view, e.y), 16, [P.white, P.leafLight, P.foam], 6)
      shake = Math.max(shake, 0.4)
    } else if (e.type === "strand") scatter(laneX(view, e.x), rowY(view, e.y), 4, [P.seaShallow, P.white], 1.6, true)
    else if (e.type === "bite" || e.type === "breach") {
      scatter(laneX(view, e.lane), rowY(view, 101), 18, [P.coast, P.wetSand, P.white, P.seaShallow], 3.6)
      wobble[e.lane] = 0
      shake = 1
      warn = g.sand[e.lane] === 0 ? 1 : 0.5
    } else if (e.type === "undertow") {
      pull = 1
      shake = 0.6
    }
  }

  /** One sheet of paper sea, from its crests down to the water's edge. */
  function sheet(top: number, edge: number, period: number, height: number, slide: number) {
    ctx.beginPath()
    ctx.moveTo(-9, edge)
    crests(ctx, 0, view.w, top, period, height, slide)
    ctx.lineTo(view.w + 9, edge)
    // The lapping edge: soft bumps that point down the beach.
    const lap = view.lane / 2
    const drift = still ? 0 : Math.sin(time * 0.9) * lap * 0.4
    for (let x = view.w + lap + drift; x > -lap; x -= lap) ctx.quadraticCurveTo(x - lap / 2, edge + lap * 0.26, x - lap, edge)
    ctx.closePath()
  }

  function drawSea(g: Game) {
    const { w, lane, unit } = view
    const edge = rowY(view, g.water.line)
    const horizon = view.top

    // Wet sand, where the water has just been.
    ctx.fillStyle = alpha(P.wetSand, 0.62)
    sheet(horizon, rowY(view, wet) + 5, lane, 0, 0)
    ctx.fill()

    ctx.fillStyle = SHADOW
    sheet(horizon, edge + unit * 1.5 + 4, lane, 0, 0)
    ctx.fill()
    ctx.fillStyle = P.foam
    sheet(horizon, edge + unit * 1.3, lane, 0, 0)
    ctx.fill()

    const afloat = g.creatures.filter((c) => !c.stranded).sort((a, b) => a.y - b.y)
    let next = 0
    for (let i = 0; i < SHEETS; i++) {
      const top = horizon + (edge - horizon) * (i / SHEETS) ** 0.92
      const below = horizon + (edge - horizon) * ((i + 1) / SHEETS) ** 0.92
      const height = i === 0 ? 1.5 : Math.min(unit * (1.1 + i * 0.13), (below - top) * 0.42)
      // The swell rolls one way on every other sheet, like a toy theatre's.
      const roll = still ? 0 : Math.sin(time * 0.7 + i * 1.3) * lane * 0.22 * (i % 2 ? 1 : -1)
      const bob = still || i === 0 ? 0 : Math.sin(time * 1.6 + i * 1.9) * unit * 0.5
      const slide = view.left + (i % 2 ? lane / 2 : 0) + roll
      if (i > 0) {
        ctx.fillStyle = alpha(P.shade, 0.16)
        sheet(top + bob - Math.max(2, unit * 0.7), edge, lane, height, slide)
        ctx.fill()
      }
      sheet(top + bob, edge, lane, height, slide)
      ctx.fillStyle = mix(P.seaDeep, P.seaShallow, i / (SHEETS - 1))
      ctx.fill()
      if (i > 0) {
        ctx.strokeStyle = alpha(P.white, 0.34 + i * 0.05)
        ctx.lineWidth = Math.max(1.5, lane * 0.028)
        ctx.beginPath()
        ctx.moveTo(-lane * 2, top + bob)
        crests(ctx, 0, w, top + bob, lane, height, slide)
        ctx.stroke()
      }
      while (next < afloat.length && (i === SHEETS - 1 || rowY(view, afloat[next].y + 2.6) < below)) drawOne(afloat[next++], true)
    }
  }

  function drawOne(c: Creature, inWater: boolean) {
    const [rx, ry] = halfSize(c.kind, view.lane, view.unit)
    const x = laneX(view, c.x)
    const bob = inWater && !still ? Math.sin(time * 2.4 + c.id) * view.unit * 0.5 : 0
    const y = rowY(view, c.y) + bob
    // Rise out from behind the horizon.
    const rise = Math.max(0.3, Math.min(1, 0.62 + c.y / 60))
    if (c.y < 0) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, view.top - ry, view.w, view.h)
      ctx.clip()
    }
    ctx.save()
    ctx.translate(x, y)
    if (inWater) {
      // A ring of foam, so nothing gets lost in the blue.
      ctx.fillStyle = alpha(P.foam, 0.5)
      ctx.beginPath()
      ctx.ellipse(0, ry * 0.12, rx * 1.12 * rise, ry * 0.95 * rise, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    drawCreature(ctx, c, rx * rise, ry * rise, time, still)
    ctx.restore()
    if (c.y < 0) ctx.restore()
    if (c.kind === "whale" && c.y > 4) {
      const half = view.lane * 0.9
      const top = Math.max(view.top + 6, y - ry * 1.72)
      ctx.fillStyle = P.white
      ctx.beginPath()
      ctx.roundRect(x - half - 3, top - 3, half * 2 + 6, 14, 7)
      ctx.fill()
      ctx.fillStyle = P.accent
      ctx.beginPath()
      ctx.roundRect(x - half, top, Math.max(8, half * 2 * (c.hp / c.maxHp)), 8, 4)
      ctx.fill()
    }
  }

  function drawCastle(lane: number, layers: number) {
    const x = laneX(view, lane)
    const s = Math.min(view.lane * 0.36, view.unit * 6)
    const base = rowY(view, 106.5)
    const tall = Math.min(view.unit * 3.5, s * 0.62)
    ctx.save()
    ctx.translate(x, base)
    const jolt = 1 - wobble[lane]
    if (!still && jolt > 0) ctx.rotate(Math.sin(jolt * 22) * 0.14 * jolt)
    if (layers === 0) {
      // Bare: a puddle, and a flag that says so.
      ctx.fillStyle = alpha(P.wetSand, 0.9)
      ctx.beginPath()
      ctx.ellipse(0, -2, s, s * 0.26, 0, 0, Math.PI * 2)
      ctx.fill()
      const blink = still ? 0 : Math.sin(time * 7)
      ctx.fillStyle = blink > 0 ? P.mesaDark : P.accent
      ctx.beginPath()
      ctx.roundRect(-s * 0.36, -s * 1.02, s * 0.72, s * 0.9, 5)
      ctx.fill()
      ctx.fillStyle = P.white
      ctx.fillRect(-s * 0.07, -s * 0.88, s * 0.14, s * 0.4)
      disc(ctx, 0, -s * 0.3, s * 0.08, P.white)
    }
    for (let i = 0; i < layers; i++) {
      const half = s * (1 - i * 0.26)
      const y = -i * tall
      const notch = half / 2.5
      const wall = poly(
        -half, y, half, y, half * 0.92, y - tall * 1.22, half * 0.92 - notch, y - tall * 1.22,
        half * 0.92 - notch, y - tall * 0.96, notch * 0.55, y - tall * 0.96, notch * 0.55, y - tall * 1.22,
        -notch * 0.55, y - tall * 1.22, -notch * 0.55, y - tall * 0.96, -half * 0.92 + notch, y - tall * 0.96,
        -half * 0.92 + notch, y - tall * 1.22, -half * 0.92, y - tall * 1.22,
      )
      ctx.save()
      ctx.translate(3, 3)
      ctx.fillStyle = SHADOW
      ctx.fill(wall)
      ctx.restore()
      ctx.fillStyle = [P.wetSand, mix(P.wetSand, P.coast, 0.45), mix(P.wetSand, P.coast, 0.8)][i]
      ctx.strokeStyle = P.white
      ctx.lineWidth = 2.5
      ctx.lineJoin = "round"
      ctx.stroke(wall)
      ctx.fill(wall)
      if (i === 0) {
        ctx.fillStyle = mix(P.wetSand, P.bark, 0.6)
        ctx.beginPath()
        ctx.arc(0, y - tall * 0.34, tall * 0.26, Math.PI, 0)
        ctx.lineTo(tall * 0.26, y)
        ctx.lineTo(-tall * 0.26, y)
        ctx.fill()
      }
    }
    if (layers === 3) {
      const y = -tall * 3.1
      const wave = still ? 0 : Math.sin(time * 5 + lane) * s * 0.06
      ctx.fillStyle = P.bark
      ctx.fillRect(-1, y - s * 0.62, 2.5, s * 0.66)
      ctx.fillStyle = [P.accent, P.leaf, P.skyTop, P.mesa, P.leafLight][lane]
      ctx.fill(poly(1, y - s * 0.64, s * 0.5, y - s * 0.46 + wave, 1, y - s * 0.26))
    }
    ctx.restore()
  }

  /** The player's piece: a striped beach pail on two wheels, tipped back to throw. */
  function drawPail(g: Game, adrift: boolean) {
    const s = Math.min(view.lane * 0.36, view.unit * 6)
    const kick = Math.sin(Math.min(1, recoil) * Math.PI) * s * 0.16
    lean += ((g.lane - g.x) * 0.5 - lean) * 0.3
    ctx.save()
    ctx.translate(laneX(view, g.x), rowY(view, 112) + kick)
    // When the sea gets in, the pail floats off.
    if (adrift && !still) ctx.rotate(Math.sin(time * 2.2) * 0.22)
    ctx.fillStyle = SHADOW
    ctx.beginPath()
    ctx.ellipse(2, s * 0.52, s * 0.95, s * 0.2, 0, 0, Math.PI * 2)
    ctx.fill()
    for (const side of [-1, 1]) {
      disc(ctx, side * s * 0.68, s * 0.28, s * 0.32, P.white)
      disc(ctx, side * s * 0.68, s * 0.28, s * 0.25, P.bark)
      disc(ctx, side * s * 0.68, s * 0.28, s * 0.08, P.mesaCap)
    }
    if (!still) ctx.rotate(lean * 0.4)
    const body = poly(-s * 0.5, s * 0.42, s * 0.5, s * 0.42, s * 0.68, -s * 0.62, -s * 0.68, -s * 0.62)
    ctx.lineJoin = "round"
    ctx.strokeStyle = P.white
    ctx.lineWidth = s * 0.14
    ctx.stroke(body)
    ctx.fillStyle = P.skyTop
    ctx.fill(body)
    ctx.fillStyle = P.white
    ctx.fill(poly(-s * 0.57, 0, s * 0.57, 0, s * 0.605, -s * 0.2, -s * 0.605, -s * 0.2))
    ctx.fillStyle = P.white
    ctx.beginPath()
    ctx.ellipse(0, -s * 0.62, s * 0.76, s * 0.25, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = P.visor
    ctx.beginPath()
    ctx.ellipse(0, -s * 0.62, s * 0.6, s * 0.16, 0, 0, Math.PI * 2)
    ctx.fill()
    for (const side of [-1, 1]) {
      disc(ctx, side * s * 0.21, s * 0.12, s * 0.14, P.white)
      disc(ctx, side * s * 0.21 + lean * s * 0.1, s * 0.09, s * 0.08, P.visor)
    }
    ctx.restore()
  }

  function drawPebbles(g: Game) {
    const r = Math.min(view.lane * 0.1, view.unit * 1.7) * (1 + g.levels.heavy * 0.25)
    for (const p of g.pebbles) {
      const x = laneX(view, p.x)
      const y = rowY(view, p.y)
      ctx.strokeStyle = alpha(P.white, 0.45)
      ctx.lineWidth = r * 1.3
      ctx.lineCap = "round"
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + Math.min(PEBBLE_SPEED * 0.045, MUZZLE - p.y) * view.unit)
      ctx.stroke()
      disc(ctx, x, y, r * 1.35, P.white)
      disc(ctx, x, y, r, mix(P.rock, P.visor, 0.45))
    }
  }

  function drawScraps(dt: number) {
    for (const s of scraps) {
      s.life -= dt
      s.vy += view.lane * 13 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.turn += s.spin * dt
      if (s.life <= 0) continue
      ctx.globalAlpha = Math.min(1, s.life * 4)
      if (s.drop) disc(ctx, s.x, s.y, s.size * 0.6, s.fill)
      else {
        // Turning in the air shows a scrap edge-on for a moment, which is what makes it paper.
        ctx.save()
        ctx.translate(s.x, s.y)
        ctx.rotate(s.turn)
        ctx.scale(1, Math.cos(s.turn * 1.7))
        ctx.fillStyle = s.fill
        ctx.fillRect(-s.size, -s.size * 0.7, s.size * 2, s.size * 1.4)
        ctx.restore()
      }
    }
    ctx.globalAlpha = 1
    scraps = scraps.filter((s) => s.life > 0)
  }

  function drawLabels(dt: number) {
    ctx.textAlign = "center"
    ctx.lineJoin = "round"
    for (const l of labels) {
      l.age += dt
      const grow = Math.min(1, l.age * 9)
      const size = Math.max(14, view.lane * (l.big ? 0.3 : 0.21)) * grow
      ctx.globalAlpha = Math.max(0, Math.min(1, (0.85 - l.age) * 4))
      ctx.font = `800 ${size}px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif`
      ctx.strokeStyle = P.white
      ctx.lineWidth = size * 0.3
      const y = l.y - l.age * view.lane * 0.7
      ctx.strokeText(l.text, l.x, y)
      ctx.fillStyle = l.big ? P.mesaDark : P.visor
      ctx.fillText(l.text, l.x, y)
    }
    ctx.globalAlpha = 1
    labels = labels.filter((l) => l.age < 0.85)
    // Pearls hop to the undertow button in the dock.
    for (const p of pearls) {
      p.age += dt * 1.7
      if (p.age < 0) continue
      const t = Math.min(1, p.age) ** 1.6
      const x = p.x + (view.w / 2 - p.x) * t
      const y = p.y + (view.h - 32 - p.y) * t - Math.sin(t * Math.PI) * view.lane * 0.8
      disc(ctx, x, y, view.lane * 0.1 + 2, P.white)
      disc(ctx, x, y, view.lane * 0.1, P.skyHorizon)
      disc(ctx, x - 2, y - 2, view.lane * 0.03, P.white)
    }
    pearls = pearls.filter((p) => p.age < 1)
  }

  function render(g: Game, dt: number) {
    time += dt
    recoil += dt / 0.16
    wet = Math.max(g.water.line, wet - dt * 9)
    for (let i = 0; i < LANES; i++) wobble[i] = Math.min(1, wobble[i] + dt * 2)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(back, 0, 0)
    const push = still ? 0 : shake * shake * 7
    ctx.setTransform(ratio, 0, 0, ratio, Math.sin(time * 71) * push * ratio, Math.cos(time * 57) * push * ratio)
    shake = Math.max(0, shake - dt * 2.6)

    drawSea(g)
    for (const c of g.creatures.filter((c) => c.stranded).sort((a, b) => a.y - b.y)) drawOne(c, false)

    if (pull > 0) {
      // Undertow: pale streaks racing back to sea.
      ctx.strokeStyle = alpha(P.white, pull * 0.8)
      ctx.lineWidth = 3
      ctx.lineCap = "round"
      ctx.beginPath()
      for (let i = 0; i < LANES * 3; i++) {
        const x = view.left + ((i + 0.5) / 3) * view.lane
        const y = rowY(view, 20 + ((i * 37) % 60) + pull * 34)
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + view.unit * 11)
      }
      ctx.stroke()
      pull = Math.max(0, pull - dt * 1.7)
    }

    if (g.water.line < 109) g.sand.forEach((layers, lane) => drawCastle(lane, layers))
    drawPebbles(g)
    drawPail(g, g.water.line > 112)
    drawScraps(dt)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(front, 0, 0)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawLabels(dt)
    if (warn > 0) {
      ctx.strokeStyle = alpha(P.mesaDark, warn * 0.6)
      ctx.lineWidth = 14
      ctx.strokeRect(0, 0, view.w, view.h)
      warn = Math.max(0, warn - dt * 1.8)
    }
  }

  return {
    get view() {
      return view
    },
    resize,
    note,
    render,
    clear() {
      scraps = []
      labels = []
      pearls = []
      wobble.fill(1)
    },
  }
}
