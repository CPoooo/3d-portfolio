import type { ArcadeHandle, ArcadeHost } from "@/arcade/contract"
import { drawScene, stageFor, type Bit, type Scene, type Stage } from "./draw"
import { randomFrom } from "./course"
import { LEVEL_LENGTH, levelAt, speedAt, STEP, type Wind } from "./flight"
import { metres, newRun, press, STARS_PER_SHEET, stepRun, type Happening } from "./game"
import { makeHands } from "./hands"
import { hourIndex, hourName, nextPaper, paperFor, type Paper } from "./paper"
import { makeSound } from "./sound"
import { STYLE } from "./style"
import { PALETTE } from "@/components/world/palette"

export const contract = 1 as const

export const meta = {
  id: "flyer",
  title: "Paper Weather",
  controls: "Hold to fold the wings and dive. Let go to climb. Touch, mouse, or hold Space.",
}

/** After a crash, presses are ignored for this long, so a late one can't skip the result. */
const CRASH_REST = 0.75
/** A frame this late means the tab was away. Shorter hitches just cost a moment. */
const AWAY = 2

const FIRST_SIGHT: Record<Wind, string> = {
  rise: "Rising air. Go in low, wings open.",
  tail: "Tailwind. Open wings go faster.",
  sink: "Sinking air. Go in high, wings open.",
}

const ENDINGS = {
  pine: ["The pine didn't move.", "Snagged on a pine.", "That tree was there first."],
  cloud: ["Clouds: harder than they look.", "Head in the clouds.", "Tangled in the scenery."],
  treetops: ["Down in the treetops.", "Gravity says hello.", "A soft landing, for the trees."],
}

type State = "ready" | "flying" | "waiting" | "down"

export function mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle {
  const view = el.ownerDocument.defaultView ?? window
  const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  // The shadow root outlives destroy(), so mounting again starts from an empty one.
  shadow.innerHTML = `<style>${STYLE}</style><div class="root">
<canvas aria-hidden="true"></canvas><div class="grain" aria-hidden="true"></div>
<button class="air" type="button" aria-label="Paper glider. Hold to fold the wings and dive, let go to climb."></button>
<div class="top" aria-hidden="true"><div class="tag"><div class="far"><span>0</span><small>m</small></div>
<div class="kit"><svg width="16" height="16" viewBox="-10 -10 20 20"><path d="M0-9 2.7-3.2 9-2.6 4.3 1.6 5.6 7.8 0 4.6-5.6 7.8-4.3 1.6-9-2.6-2.7-3.2Z" fill="${PALETTE.accent}"/></svg><div class="meter"><i></i></div><b class="spare"></b><b class="spare"></b></div></div></div>
<div class="note" aria-hidden="true"></div>
<div class="card"></div>
<div class="say" aria-live="polite"></div></div>`
  const find = <T extends Element>(selector: string) => shadow.querySelector(selector) as unknown as T
  const canvas = find<HTMLCanvasElement>("canvas")
  const pen = canvas.getContext("2d", { alpha: false })
  const air = find<HTMLButtonElement>(".air")
  const far = find<HTMLElement>(".far span")
  const meter = find<HTMLElement>(".meter i")
  const spares = [...shadow.querySelectorAll<HTMLElement>(".spare")]
  const note = find<HTMLElement>(".note")
  const card = find<HTMLElement>(".card")
  const say = find<HTMLElement>(".say")
  if (!pen) throw new Error("This browser can't draw the paper glider")

  const off = new AbortController()
  const sound = makeSound(host.sound)
  const still = host.reducedMotion

  function load(key: string): number {
    try {
      return Number(view.localStorage.getItem(host.storagePrefix + key)) || 0
    } catch {
      return 0
    }
  }
  function save(key: string, value: number) {
    try {
      view.localStorage.setItem(host.storagePrefix + key, String(value))
    } catch {
      // Private windows may refuse. The game goes on, it only forgets.
    }
  }

  let flights = 0
  /** Confetti and paper fibres. Repeatable when a test asks for a seed. */
  const chance = host.seed === undefined ? Math.random : randomFrom(host.seed)
  const seed = () => (host.seed === undefined ? Math.floor(Math.random() * 2 ** 31) : host.seed + flights)

  let state: State = "ready"
  let run = newRun(seed())
  let best = load("best")
  /** One bit for each wind the visitor has ridden at least once. */
  let taught = load("taught")
  const WIND_BIT: Record<Wind, number> = { rise: 1, tail: 2, sink: 4 }
  let hinted: Partial<Record<Wind, boolean>> = {}
  let stage: Stage = stageFor(1, 1)
  let clock = 0
  let spill = 0
  let hold = 0
  let sinceDown = 0
  let noteLeft = 0
  let lastHour = 0
  let lastLevel = 0
  let bits: Bit[] = []
  let tilt = 0
  let unfold = 1
  let ball: { x: number; y: number; vx: number; vy: number; turn: number } | null = null
  let passedBest = false
  let paper: Paper = paperFor(best)
  let paused = false
  let frame = 0
  let last = 0

  // Input: anything held folds the wings.
  const hands = makeHands()
  const wings = () => {
    if (state === "flying") press(run, hands.held())
  }
  function pressDown(by: "key" | "pointer", id: string | number) {
    if (paused) return
    hands.down(by, id)
    air.classList.remove("ring")
    sound.wake()
    if (state === "ready") takeOff()
    else if (state === "waiting") state = "flying"
    else if (state === "down" && sinceDown > CRASH_REST) {
      again()
      takeOff()
    }
    wings()
  }
  function letGo(by: "key" | "pointer", id: string | number) {
    if (!hands.up(by, id)) return
    // Phones count a finger lifting, not landing, as leave to play sound.
    sound.wake()
    wings()
  }
  function letGoAll() {
    hands.dropAll()
    wings()
  }

  function showNote(text: string, seconds: number) {
    note.textContent = say.textContent = text
    note.classList.add("show")
    noteLeft = seconds
  }

  function takeOff() {
    flights++
    state = "flying"
    card.hidden = true
    say.textContent = ""
  }

  function again() {
    run = newRun(seed())
    state = "ready"
    paper = paperFor(best)
    ball = null
    unfold = 1
    hinted = {}
    bits = []
    passedBest = false
    lastHour = 0
    lastLevel = 0
    tilt = 0
    spill = 0
    last = 0
    showReady()
    showKit()
  }

  /** The two shapes a hold makes, nose down and nose up. */
  const wingsOpen = "M43 0-31-36-25 2-49-4-25 2-23 20Z"
  const wingsFolded = "M48 0-37-5-25 3-44-3-25 3-23 14Z"
  const picture = (path: string, turn: number) =>
    `<svg width="84" height="50" viewBox="-54 -34 108 64" aria-hidden="true"><path transform="rotate(${turn})" d="${path}" fill="${PALETTE.white}" stroke="${PALETTE.visor}" stroke-width="4" stroke-linejoin="round"/></svg>`

  function showReady() {
    card.hidden = false
    card.classList.add("low")
    card.innerHTML = `<h2></h2><p>Ride the wind between the pines and the paper clouds.</p><div class="demo"><div>${picture(wingsFolded, 24)}<br>Hold to dive</div><div>${picture(wingsOpen, -14)}<br>Let go to climb</div></div>`
    card.querySelector("h2")!.textContent = meta.title
  }

  function showDown(into: keyof typeof ENDINGS) {
    const flown = metres(run)
    const isBest = flown > best
    const before = best
    if (isBest) {
      best = flown
      save("best", best)
    }
    const won = isBest && paperFor(best) !== paperFor(before) ? paperFor(best) : null
    const next = nextPaper(best)
    const lines = ENDINGS[into]
    card.hidden = false
    card.classList.remove("low")
    card.innerHTML = `<p class="why"></p><div class="big"></div><div class="best"></div><p class="goal"></p><button type="button">Fly again</button>`
    const put = (selector: string, text: string) => (card.querySelector(selector)!.textContent = text)
    put(".why", lines[flights % lines.length])
    put(".big", `${flown} m`)
    put(".best", isBest ? "New best!" : `Best ${best} m`)
    card.querySelector(".best")!.classList.toggle("new", isBest)
    put(".goal", won ? `New paper: ${won.name}.` : next ? `${next.name} paper at ${next.at} m.` : "Every paper is yours. Now show off.")
    const button = card.querySelector("button")!
    button.disabled = true
    button.addEventListener("click", () => {
      again()
      takeOff()
      wings()
      focusAir()
    })
    say.textContent = `Down after ${flown} metres. ${isBest ? "New best." : `Best ${best} metres.`} Press to fly again.`
  }

  function showKit() {
    far.textContent = String(metres(run))
    meter.style.transform = `scaleX(${run.stars / STARS_PER_SHEET})`
    spares.forEach((node, i) => node.classList.toggle("on", i < run.sheets))
  }

  function burst(x: number, y: number, count: number, colours: string[], force: number) {
    if (still) count = Math.ceil(count / 3)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + chance()
      bits.push({
        x, y,
        vx: Math.cos(a) * force * (0.5 + chance()) + speedAt(run.body.x) * 0.55,
        vy: Math.sin(a) * force * (0.5 + chance()) + 1,
        spin: (chance() - 0.5) * 16, age: 0, life: 0.5 + chance() * 0.4,
        colour: colours[i % colours.length], size: 0.07 + chance() * 0.07,
      })
    }
  }

  const CONFETTI = [PALETTE.accent, PALETTE.sunDisc, PALETTE.white, PALETTE.seaShallow]

  function react(h: Happening) {
    const { x, y } = run.body
    switch (h.type) {
      case "fold":
        return sound.fold()
      case "open":
        return sound.open(h.swoop)
      case "star":
        sound.star(h.streak)
        return burst(h.x, h.y, 5, [PALETTE.accent, PALETTE.sunDisc], 2)
      case "sheet":
        sound.sheet()
        showNote("Spare sheet! It saves you once.", 1.8)
        return burst(x, y, 14, CONFETTI, 4)
      case "ride":
        sound.ride()
        burst(x, y, 9, CONFETTI, 3)
        if (noteLeft < 0.4 || !(taught & WIND_BIT[h.wind])) showNote("Rode the wind! +3 stars", 1.1)
        if (!(taught & WIND_BIT[h.wind])) save("taught", (taught |= WIND_BIT[h.wind]))
        return
      case "saved":
        sound.crumple()
        hold = 0.14
        showNote("Saved by the spare sheet", 1.4)
        return burst(x, y, 16, [paper.light, paper.mid, paper.dark], 5)
      case "crash":
        sound.crumple()
        sound.air(0, null)
        state = "down"
        sinceDown = 0
        hold = 0.12
        ball = { x, y, vx: speedAt(x) * 0.25, vy: 3.5, turn: 0 }
        burst(x, y, 12, [paper.light, paper.mid, paper.dark], 4)
        note.classList.remove("show")
        return showDown(h.into)
    }
  }

  function watchAhead() {
    const { x } = run.body
    const next = run.course.gusts.find((g) => g.from > x)
    if (next && next.from - x < 12 && !hinted[next.wind] && !(taught & WIND_BIT[next.wind])) {
      hinted[next.wind] = true
      showNote(FIRST_SIGHT[next.wind], 2.6)
    }
    if (hourIndex(x) !== lastHour) {
      lastHour = hourIndex(x)
      showNote(hourName(x), 1.5)
    }
    const level = Math.ceil(levelAt(x))
    if (level !== lastLevel) {
      lastLevel = level
      showNote(`${level * LEVEL_LENGTH} m! A little trickier now`, 1.6)
    }
    if (!passedBest && best >= 20 && x > best) {
      passedBest = true
      showNote("Past your best!", 1.6)
      burst(x, run.body.y, 18, CONFETTI, 5)
      sound.sheet()
    }
  }

  function moveLoose(dt: number) {
    for (const b of bits) {
      b.age += dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vy -= 7 * dt
      b.vx *= 1 - 1.5 * dt
    }
    bits = bits.filter((b) => b.age < b.life)
    if (ball) {
      ball.vy -= 20 * dt
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
      ball.turn += ball.vx * dt * 2
      if (ball.y < 0.75 && ball.vy < 0) {
        ball.y = 0.75
        ball.vy = ball.vy < -2 ? -ball.vy * 0.35 : 0
        ball.vx *= 0.5
      }
    }
  }

  function draw(alpha: number) {
    const { body, before } = run
    const scene: Scene = {
      run,
      x: before.x + (body.x - before.x) * alpha,
      y: before.y + (body.y - before.y) * alpha + (state === "ready" && !still ? Math.sin(clock * 2.2) * 0.16 : 0),
      clock, tilt, paper, best, still, bits, unfold, ball,
    }
    drawScene(pen!, stage, scene)
  }

  function tick(now: number) {
    frame = view.requestAnimationFrame(tick)
    const gap = last ? (now - last) / 1000 : 0
    last = now
    if (gap > AWAY && state === "flying") waitForPress()
    const dt = Math.min(gap, 0.1)
    clock += dt
    if (noteLeft > 0 && state !== "waiting" && (noteLeft -= dt) <= 0) note.classList.remove("show")
    if (state === "down") {
      sinceDown += dt
      if (sinceDown > CRASH_REST) card.querySelector("button")!.disabled = false
    }
    if (state !== "down") unfold = still ? 0 : Math.max(0, unfold - dt * 3.4)

    if (hold > 0) hold -= dt
    else {
      if (state === "flying") {
        spill += dt
        while (spill >= STEP && state === "flying" && hold <= 0) {
          stepRun(run)
          spill -= STEP
          for (const h of run.happenings.splice(0)) react(h)
        }
        if (state === "flying") {
          watchAhead()
          sound.air(0.45 + Math.min(0.55, Math.abs(run.body.vy) / 13), run.wind)
        }
        showKit()
      }
      if (state !== "waiting") moveLoose(dt)
    }
    const aim = -Math.atan2(run.body.vy, speedAt(run.body.x) * 1.25)
    tilt += (aim - tilt) * Math.min(1, dt * 16)
    draw(state === "flying" ? Math.min(1, spill / STEP) : 1)
  }

  function waitForPress() {
    hands.dropAll()
    press(run, false)
    state = "waiting"
    spill = 0
    sound.air(0, null)
    showNote("Press to carry on", 1)
  }

  function fit() {
    const w = Math.max(1, el.clientWidth)
    const h = Math.max(1, el.clientHeight)
    const sharp = Math.min(2, view.devicePixelRatio || 1)
    canvas.width = Math.round(w * sharp)
    canvas.height = Math.round(h * sharp)
    pen!.setTransform(sharp, 0, 0, sharp, 0, 0)
    stage = stageFor(w, h)
    draw(1)
  }

  /** Paper fibres, drawn once and left to the browser to tile. */
  function grain() {
    const tile = el.ownerDocument.createElement("canvas")
    tile.width = tile.height = 160
    const c = tile.getContext("2d")
    if (!c) return
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? "rgba(255,255,255,.13)" : "rgba(31,51,80,.09)"
      c.fillRect(chance() * 160, chance() * 160, 1 + chance() * 3, 1)
    }
    find<HTMLElement>(".grain").style.backgroundImage = `url(${tile.toDataURL()})`
  }

  /** The ring is for people arriving by Tab. Our own focus() calls, and playing, don't show it. */
  let ownFocus = false
  function focusAir() {
    ownFocus = true
    air.focus({ preventScroll: true })
    ownFocus = false
  }

  const listen = { signal: off.signal }
  air.addEventListener("focus", () => air.classList.toggle("ring", !ownFocus && air.matches(":focus-visible")), listen)
  air.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    focusAir()
    try {
      air.setPointerCapture(e.pointerId)
    } catch {
      // A pointer that has already gone can't be captured. Its "up" still arrives.
    }
    pressDown("pointer", e.pointerId)
  }, listen)
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    air.addEventListener(type, (e) => letGo("pointer", e.pointerId), listen)
  }
  air.addEventListener("contextmenu", (e) => e.preventDefault(), listen)
  // Safari gives a button no focus from a mouse press, and takes away what it had.
  air.addEventListener("mousedown", (e) => e.preventDefault(), listen)
  // With the focus gone, the keys are too. Wait, rather than fly on with nobody at the wings.
  air.addEventListener("blur", () => {
    if (hands.loseFocus() && state === "flying") waitForPress()
    wings()
  }, listen)
  const KEYS = new Set(["Space", "Enter", "ArrowDown", "KeyS"])
  air.addEventListener("keydown", (e) => {
    if (!KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    if (!e.repeat) pressDown("key", e.code)
  }, listen)
  air.addEventListener("keyup", (e) => {
    if (!KEYS.has(e.code)) return
    e.preventDefault()
    letGo("key", e.code)
  }, listen)
  // A screen reader's "activate" is a click with no pointer or key behind it: one short fold.
  air.addEventListener("click", (e) => {
    if (e.detail !== 0 || hands.held()) return
    pressDown("key", "click")
    letGo("key", "click")
  }, listen)

  const watcher = new view.ResizeObserver(fit)
  watcher.observe(el)
  grain()
  showReady()
  showKit()
  fit()
  focusAir()
  frame = view.requestAnimationFrame(tick)

  let gone = false
  return {
    setPaused(next) {
      if (gone || next === paused) return
      paused = next
      sound.setPaused(next)
      view.cancelAnimationFrame(frame)
      if (next) {
        if (state === "flying") waitForPress()
        letGoAll()
      } else {
        last = 0
        frame = view.requestAnimationFrame(tick)
      }
    },
    setSound(on) {
      if (!gone) sound.setOn(on)
    },
    destroy() {
      if (gone) return
      gone = true
      view.cancelAnimationFrame(frame)
      off.abort()
      watcher.disconnect()
      sound.destroy()
      shadow.replaceChildren()
    },
  }
}
