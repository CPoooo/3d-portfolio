import type { ArcadeHandle, ArcadeHost } from "@/arcade/contract"
import { seeded } from "@/lib/random"
import { Computer, PICTURE, TICKS_A_PICTURE } from "./computer"
import { along, between, BOARD, clock, depthOf, findVisor, nest, SCREEN, stopsFor, type Free, type Nest, type View } from "./dive"
import { COLOURS, Drawing, MEMORY, type Camera } from "./draw"
import { lay, OUTSIDE, PIN, wireId } from "./layout"
import { outside } from "./outside"
import { CARD, STYLE } from "./style"
import { WORDS } from "./words"

export const contract = 1 as const

export const meta = {
  id: "gate",
  title: "Down to one gate",
  controls: "Jump with a tap or Space. Go deeper with the slider, the arrow keys, a wheel or two fingers. Tap a gate to break it.",
}

/** The stops on the way down, by what is there. */
const AT = { beach: 0, screen: 1, pixels: 2, chip: 3, ear: 4, gate: 5 } as const
const PICTURES_A_SECOND = 60
const FULL_SPEED = TICKS_A_PICTURE * PICTURES_A_SECOND
/** Ticks a second at the very bottom: slow enough to watch. */
const SLOWEST = 1.6
/** Slower than this, a press skips ahead to the moment the game looks. Waiting for it could take hours. */
const SKIP_BELOW = 400_000
/** After such a skip, time stands still this long, in seconds. */
const LOOK_AT_IT = 2.2
/** One second of no drawing means the tab was away. */
const LONGEST_FRAME = 0.05

export function mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle {
  const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  shadow.innerHTML = `<style>${STYLE}</style><div class="root" tabindex="-1">
${outside()}
<canvas class="inside" role="img" aria-label="${WORDS.screen}"></canvas>
<div class="names" aria-hidden="true"></div>
<header><p class="line" aria-live="polite"></p><div class="clock"></div></header>
<div class="rail" role="slider" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="5" aria-valuenow="0" aria-label="${WORDS.rail}"><i></i>${[20, 40, 60, 80].map((y) => `<u style="top:${y}%"></u>`).join("")}<b></b></div>
<div class="card" hidden><div><strong></strong><span></span></div><button class="pill break" type="button">${WORDS.break}</button></div>
<footer><canvas class="small" width="128" height="96" aria-hidden="true"></canvas><button class="jump" type="button">${WORDS.jump}</button><div class="side"><button class="pill up" type="button" hidden>${WORDS.up}</button><button class="pill mend" type="button" hidden>${WORDS.mend}</button></div></footer></div>`

  const off = new AbortController()
  let playing: Playing | undefined
  let paused = false
  // Building sixteen thousand gates takes a moment, in steps, so that the page never stands still for long.
  const ready = (async () => {
    const computer = await soon(() => new Computer())
    const chip = await soon(() => lay(computer.cpu.circuit))
    if (off.signal.aborted) return
    playing = play(shadow, host, computer, chip, off.signal)
    playing.pause(paused)
  })()

  return {
    ready,
    setPaused(next) {
      paused = next
      playing?.pause(next)
    },
    setSound() {}, // It makes none.
    destroy() {
      off.abort()
      playing?.end()
      shadow.innerHTML = ""
    },
  }
}

const soon = <T>(work: () => T) => new Promise<T>((done, fail) => setTimeout(() => { try { done(work()) } catch (error) { fail(error) } }))

type Playing = { pause(on: boolean): void; end(): void }
type Point = { x: number; y: number }

function play(shadow: ShadowRoot, host: ArcadeHost, computer: Computer, chip: ReturnType<typeof lay>, signal: AbortSignal): Playing {
  const find = <T extends Element = HTMLElement>(selector: string) => shadow.querySelector(selector) as unknown as T
  const root = find(".root")
  const canvas = find<HTMLCanvasElement>(".inside")
  const beach = find<SVGElement>(".outside")
  const rail = find(".rail")
  const thumb = find(".rail b")
  const line = find(".line")
  const ticks = find(".clock")
  const jump = find<HTMLButtonElement>(".jump")
  const card = find(".card")
  const breaker = find<HTMLButtonElement>(".break")
  const upButton = find<HTMLButtonElement>(".up")
  const mender = find<HTMLButtonElement>(".mend")
  const small = find<HTMLCanvasElement>(".small")

  const { cpu, engine, level, buttonGate } = computer
  const { parts } = cpu.circuit
  const drawing = new Drawing(canvas, chip, parts.length)
  const random = host.seed === undefined ? Math.random : seeded(host.seed)
  const lines = WORDS.stops(chip.blocks.reduce((n, b) => n + b.gates, 0))
  const picture = engine.ram.subarray(PICTURE.at, PICTURE.at + PICTURE.width * PICTURE.height)
  const buttonX = chip.find(cpu.button)!.x
  const gateAt = chip.find(cpu.buttonGate)!
  const ear = chip.blocks.find((b) => b.name === "Load")!

  // ---- Where things are

  let visor = 68
  let home: Nest = nest(chip, visor)
  let size = { width: 1, height: 1 }
  let dots = 1
  let stops: View[] = []
  function plan() {
    const short = size.height < 560
    const wide = size.width > 760 && !short
    const free: Free = { ...size, top: short ? 56 : 84, bottom: short ? 92 : wide ? 140 : 190, left: 14, right: wide ? 90 : 52 }
    home = nest(chip, visor)
    stops = stopsFor(free, visor, home, chip, [ear.x, ear.y, ear.width, ear.height], gateAt)
  }
  function measure() {
    size = { width: Math.max(1, root.clientWidth), height: Math.max(1, root.clientHeight) }
    dots = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(size.width * dots)
    canvas.height = Math.round(size.height * dots)
    plan()
    if (!roaming) camera = along(stops, depth)
  }
  const resizing = new ResizeObserver(measure)

  // ---- The camera: on the path down, or wherever two fingers put it

  let depth: number = AT.beach
  let goal: number = AT.beach
  let roaming = false
  let camera: View = { x: 0, y: 0, scale: 1 }
  /** Where the roaming ended, while the camera eases back onto the path. */
  let back: { from: View; done: number } | undefined
  let glide: (Point & { left: number }) | undefined

  function dive(to: number) {
    goal = Math.max(AT.beach, Math.min(AT.gate, to))
    if (roaming) back = { from: camera, done: 0 }
    roaming = false
    glide = undefined
  }
  function roam(view: View) {
    roaming = true
    const scale = Math.max(stops[AT.beach].scale * 0.7, Math.min(stops[AT.gate].scale * 1.6, view.scale))
    camera = { ...view, scale }
    depth = goal = depthOf(stops, scale)
  }
  const worldAt = (p: Point): Point => ({ x: camera.x + (p.x - size.width / 2) / camera.scale, y: camera.y + (p.y - size.height / 2) / camera.scale })

  /** Zooms about a point of the screen, and leans towards something worth seeing. */
  function zoom(at: Point, by: number) {
    const p = worldAt(at)
    const scale = camera.scale * by
    const next = { x: p.x - (at.x - size.width / 2) / scale, y: p.y - (at.y - size.height / 2) / scale, scale }
    const lean = 1 - Math.min(by, 1 / by) ** 1.5
    const towards = (to: Point) => {
      next.x += (to.x - next.x) * lean
      next.y += (to.y - next.y) * lean
    }
    if (scale < stops[AT.chip].scale) towards(along(stops, depthOf(stops, scale)))
    else if (by > 1) {
      // Between the blocks there is nothing to see, so lean towards the nearest gate.
      const gate = nearest(next)
      if (gate.far * scale * home.unit > size.width * 0.3) towards({ x: home.x + gate.x * home.unit, y: home.y + gate.y * home.unit })
    }
    roam(next)
  }
  /** The gate closest to a point of the world, and how far off it is, in the chip's units. */
  function nearest(p: Point) {
    const x = (p.x - home.x) / home.unit
    const y = (p.y - home.y) / home.unit
    const { at, id, kind } = chip.cells
    const best = { id: -1, x: 0, y: 0, far: Infinity }
    for (let i = 0; i < id.length; i++) {
      const far = Math.hypot(at[2 * i] - x, at[2 * i + 1] - y)
      if (far < best.far && kind[i] === 0) Object.assign(best, { id: id[i], x: at[2 * i], y: at[2 * i + 1], far })
    }
    return best
  }

  // ---- Hands

  const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K | K[], act: (e: HTMLElementEventMap[K]) => void, passive = true) => {
    for (const t of [type].flat() as K[]) target.addEventListener(t, act as EventListener, { signal, passive })
  }
  on(rail, "pointerdown", (e) => {
    rail.setPointerCapture(e.pointerId)
    slide(e)
  })
  on(rail, "pointermove", (e) => {
    if (rail.hasPointerCapture(e.pointerId)) slide(e)
  })
  function slide(e: PointerEvent) {
    const r = rail.getBoundingClientRect()
    const to = ((e.clientY - r.top) / r.height) * AT.gate
    dive(Math.abs(to - Math.round(to)) < 0.08 ? Math.round(to) : to) // the stops catch it
  }

  const STEPS: Record<string, number> = { ArrowDown: 0.25, ArrowRight: 0.25, ArrowUp: -0.25, ArrowLeft: -0.25, PageDown: 1, PageUp: -1, End: AT.gate, Home: -AT.gate }
  const isOther = (e: Event) => [breaker, upButton, mender].includes(e.target as HTMLButtonElement)
  on(root, "keydown", (e) => {
    if (e.key in STEPS) {
      e.preventDefault()
      dive(goal + STEPS[e.key])
    } else if ((e.key === " " || e.key === "Enter") && !isOther(e)) {
      e.preventDefault()
      if (!e.repeat) press(true)
    }
  }, false)
  on(root, "keyup", (e) => {
    if (e.key === " " || e.key === "Enter") press(false)
  })
  on(root, "focusout", () => press(false))

  const fingers = new Map<number, Point>()
  let moved = 0
  let tapped = { when: 0, x: 0, y: 0 }
  const place = (e: MouseEvent): Point => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  /** On the outside, the picture itself is the button. */
  const isOutside = () => depth < AT.pixels + 0.4
  on(canvas, "pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, place(e))
    moved = fingers.size === 1 ? 0 : Infinity
    if (isOutside()) press(fingers.size === 1)
  })
  on(canvas, "pointermove", (e) => {
    const was = fingers.get(e.pointerId)
    if (!was) return
    const now = place(e)
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1]
    moved += Math.hypot(now.x - was.x, now.y - was.y)
    if (other) {
      const before = Math.hypot(was.x - other.x, was.y - other.y)
      if (before > 10) zoom({ x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }, Math.hypot(now.x - other.x, now.y - other.y) / before)
    }
    if (!isOutside() && moved > 6) {
      const share = other ? 0.5 : 1
      roam({ ...camera, x: camera.x - ((now.x - was.x) * share) / camera.scale, y: camera.y - ((now.y - was.y) * share) / camera.scale })
    }
    fingers.set(e.pointerId, now)
  })
  on(canvas, ["pointerup", "pointercancel"], (e) => {
    const at = fingers.get(e.pointerId)
    fingers.delete(e.pointerId)
    press(false)
    if (!at || e.type === "pointercancel" || moved > 8 || isOutside()) return
    const when = e.timeStamp
    if (when - tapped.when < 320 && Math.hypot(at.x - tapped.x, at.y - tapped.y) < 30) glide = { ...at, left: 1.4 }
    else if (camera.scale * home.unit > 22) {
      const gate = nearest(worldAt(at))
      choose(gate.far < 0.6 && gate.id !== chosen ? gate.id : -1)
    }
    tapped = { when, ...at }
  })
  on(canvas, "wheel", (e) => {
    e.preventDefault()
    zoom(place(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)))
  }, false)

  on(jump, "pointerdown", (e) => {
    jump.setPointerCapture(e.pointerId)
    press(true)
  })
  on(jump, ["pointerup", "pointercancel"], () => press(false))
  on(upButton, "click", () => {
    dive(AT.screen)
    jump.focus({ preventScroll: true })
  })
  on(mender, "click", () => {
    mend()
    jump.focus({ preventScroll: true })
  })
  on(breaker, "click", () => {
    if (chosen < 0) return
    if (computer.isBroken(chosen)) return mend()
    computer.break({ part: chosen >> 5, lane: chosen & 31 })
    say(chosen === buttonGate ? WORDS.brokeButton : WORDS.brokeOther, 6)
    choose(chosen)
  })
  function mend() {
    computer.mend()
    say(WORDS.mended, 2)
    choose(chosen)
  }

  let down = false
  let frozen = 0 // seconds that time still stands still
  function press(now: boolean) {
    if (now === down) return
    down = now
    computer.press(now)
    jump.classList.toggle("down", now)
    if (!now || speed() > SKIP_BELOW || !computer.skipToLook()) return
    frozen = LOOK_AT_IT
    say(computer.isBroken(buttonGate) ? WORDS.deaf : WORDS.heard, 4)
  }

  // ---- What it says

  let chosen = -1
  function choose(id: number) {
    chosen = id
    card.hidden = id < 0
    if (id < 0) return
    const { block, name } = parts[id >> 5]
    find(".card strong").textContent = id === buttonGate ? WORDS.yours : `${WORDS.blocks[block] ?? block}: ${name}`
    const broken = computer.broken.find((b) => wireId(b) === id)
    find(".card span").textContent = broken ? WORDS.stuck(broken.at) : WORDS.rule
    breaker.textContent = broken ? WORDS.mend : WORDS.break
  }
  let said: { text: string; left: number } | undefined
  function say(text: string, seconds: number) {
    said = { text, left: seconds }
  }

  const names = find(".names")
  const tag = <K extends "b" | "span">(kind: K, text = "") => {
    const it = document.createElement(kind)
    it.textContent = text
    it.hidden = true
    return names.appendChild(it)
  }
  const pins = [tag("b"), tag("b"), tag("b")]
  const labels = chip.blocks.map((b) => tag("span", WORDS.blocks[b.name] ?? b.name))
  /** Puts a label at a point of the chip. */
  const pinTo = (it: HTMLElement, x: number, y: number, shift: string) => {
    const left = (home.x + x * home.unit - camera.x) * camera.scale + size.width / 2
    const top = (home.y + y * home.unit - camera.y) * camera.scale + size.height / 2
    it.style.transform = `translate(${left}px, ${top}px) ${shift}`
  }

  const pen = small.getContext("2d")!
  const copy = pen.createImageData(PICTURE.width, PICTURE.height)
  const inks = COLOURS.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))

  const set = (it: HTMLElement, text: string) => {
    if (it.textContent !== text) it.textContent = text
  }
  function words(dt: number, now: number) {
    if (said && (said.left -= dt) <= 0) said = undefined
    const lost = roaming && depth > AT.chip + 0.4
    set(line, said?.text ?? (lost ? (chosen < 0 ? WORDS.tapAny : WORDS.dare) : lines[Math.round(depth)]))
    set(ticks, WORDS.clock(now))
    ticks.style.opacity = depth > AT.chip - 0.4 ? "1" : "0"
    thumb.style.top = `${(depth / AT.gate) * 100}%`
    const deep = depth.toFixed(1)
    if (rail.getAttribute("aria-valuenow") !== deep) {
      rail.setAttribute("aria-valuenow", deep)
      rail.setAttribute("aria-valuetext", lines[Math.round(depth)])
    }

    const inside = depth > AT.chip - 0.3
    small.classList.toggle("shown", inside)
    if (inside) {
      picture.forEach((v, i) => copy.data.set(inks[v & 15], 4 * i))
      for (let i = 3; i < copy.data.length; i += 4) copy.data[i] = 255
      pen.putImageData(copy, 0, 0)
    }

    if (!roaming && depth > AT.gate - 0.3 && chosen !== buttonGate) choose(buttonGate)
    if (chosen >= 0 && depth < AT.ear - 0.4) choose(-1)
    mender.hidden = !computer.broken.length || chosen >= 0
    upButton.hidden = !computer.broken.length || depth < AT.pixels

    const unit = camera.scale * home.unit
    labelGate(unit > 60 && now < 60)
    chip.blocks.forEach((b, i) => {
      labels[i].hidden = !(unit * b.width > 74 && unit < 16)
      if (!labels[i].hidden) pinTo(labels[i], b.x, b.y, "translateY(-100%)")
    })
  }
  /** What goes into the chosen gate, and what comes out. */
  function labelGate(near: boolean) {
    const part = parts[chosen >> 5]
    const spot = chosen < 0 ? undefined : chip.find({ part: chosen >> 5, lane: chosen & 31 })
    const show = near && !!spot && part.kind === "nand"
    for (const pin of pins) pin.hidden = !show
    if (!show) return
    const lane = chosen & 31
    const [a, b, out] = [part.a[lane], part.b[lane], { part: chosen >> 5, lane }].map(computer.says)
    const mine = chosen === buttonGate
    const texts = [mine ? WORDS.you(a) : `${a}`, mine ? WORDS.asking(b) : `${b}`, `${out}`]
    pins.forEach((pin, i) => {
      set(pin, texts[i])
      pin.classList.toggle("on", !![a, b, out][i])
    })
    pinTo(pins[0], spot.x + PIN.a, spot.y - 0.33, "translate(-100%, -100%)")
    pinTo(pins[1], spot.x + PIN.b, spot.y - 0.33, "translateY(-100%)")
    pinTo(pins[2], spot.x + 0.05, spot.y + 0.36, "translate(12px, -30%)")
  }

  // ---- Every frame

  const speed = () => clock(camera.scale, stops[AT.chip].scale, stops[AT.gate].scale, FULL_SPEED, SLOWEST)
  let owed = 0 // ticks that should have happened by now

  function run(dt: number) {
    const now = speed()
    if (frozen > 0) {
      frozen -= dt
      return
    }
    owed = Math.min(owed + now * dt, now / 10 + 1)
    if (now > FULL_SPEED * 0.98) {
      // Whole pictures only, so that no half-drawn one is ever shown.
      if (owed < TICKS_A_PICTURE * 0.9) return
      owed = Math.min(owed - TICKS_A_PICTURE, TICKS_A_PICTURE)
      computer.picture(random)
    } else if (owed >= 1) {
      const whole = Math.floor(owed)
      owed -= whole
      computer.ticks(whole, now > 300 ? 0.2 : now > 20 ? 0.45 : 1)
    }
  }
  function fly(dt: number) {
    if (glide) {
      const some = Math.min(glide.left, dt * 5)
      glide.left -= some
      zoom(glide, Math.exp(some))
      if (glide && glide.left <= 0) glide = undefined
    } else if (!roaming) {
      depth += (goal - depth) * (host.reducedMotion ? 1 : 1 - Math.exp(-dt * 9))
      if (Math.abs(goal - depth) < 0.0005) depth = goal
      camera = along(stops, depth)
      if (back) {
        back.done = Math.min(1, back.done + dt * 2.2)
        camera = between(back.from, camera, 1 - (1 - back.done) ** 3)
        if (back.done === 1) back = undefined
      }
    }
  }
  /** The helmet moves when the explorer jumps, and the way in moves with it. */
  function follow() {
    if (depth > AT.chip - 0.1 || !computer.pictureIsWhole) return
    const y = findVisor(picture)
    if (y === undefined || y === visor) return
    visor = y
    plan()
  }

  function draw() {
    const { light } = drawing
    for (let i = 0; i < level.length; i++) {
      light[2 * i] = level[i] * 255
      light[2 * i + 1] = 0
    }
    for (const b of computer.broken) light[2 * wireId(b) + 1] = 255
    drawing.begin(engine.ram)

    const { x, y, scale } = camera
    beach.style.transform = `translate(${size.width / 2 - x * scale}px, ${size.height / 2 - y * scale}px) scale(${scale})`
    beach.style.visibility = scale >= stops[AT.pixels].scale ? "hidden" : "visible"

    const world: Camera = { x, y, scale: scale * dots }
    drawing.sheet(world, SCREEN, MEMORY.picture, PICTURE.height, 1, smooth(9, 14, scale) * (1 - smooth(50, 80, scale)))

    const across = Math.min(size.width, size.height)
    const board = (chip.width + BOARD.gap + BOARD.sheet) * home.unit * scale
    const shown = smooth(across * 0.2, across * 0.55, board)
    if (shown > 0) drawBoard({ x: (x - home.x) / home.unit, y: (y - home.y) / home.unit, scale: scale * dots * home.unit }, shown)
  }
  function drawBoard(own: Camera, shown: number) {
    const sheetX = chip.width + BOARD.gap
    const sheetHeight = BOARD.sheet * 2
    const paper = (left: number, width: number, height: number, colour: string) => {
      drawing.box(own, [left - 1.5, -10.6, width + 6, height], "#0e1728", 0.5 * shown, 4)
      drawing.box(own, [left - 3, -13, width + 6, height], colour, shown, 4)
    }
    paper(0, chip.width, chip.height + 16, CARD)
    paper(sheetX, BOARD.sheet, sheetHeight + 6, "#fdf9ec")
    drawing.sheet(own, [sheetX, -10, BOARD.sheet, sheetHeight], 0, MEMORY.rows, shown, 0)
    // The button itself, at the end of its wire.
    drawing.box(own, [buttonX - 1.6, -OUTSIDE - 1.6, 3.2, 3.2], down ? COLOURS[8] : COLOURS[12], shown, 1.6)
    drawing.chip(own, chosen, shown)
  }

  let request = 0
  let last = 0
  function frame(now: number) {
    request = requestAnimationFrame(frame)
    const dt = Math.min(LONGEST_FRAME, (now - last) / 1000)
    last = now
    fly(dt)
    run(dt)
    follow()
    draw()
    words(dt, speed())
  }

  for (let i = 0; i < 3; i++) computer.picture(random)
  measure()
  resizing.observe(root)
  jump.focus({ preventScroll: true })
  return {
    pause(on) {
      cancelAnimationFrame(request)
      if (on) return press(false)
      last = performance.now()
      request = requestAnimationFrame(frame)
    },
    end() {
      cancelAnimationFrame(request)
      resizing.disconnect()
      drawing.end()
    },
  }
}

function smooth(from: number, to: number, v: number) {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
