/**
 * Paper Sandbox: pour sand, water, seeds, stone and fire, and see what they do.
 * Plugs into the arcade through `mount`. It knows nothing about React or the
 * island, and keeps to the element it is given.
 */
import { SCALE, createSheet, drawBackdrop, drawFrame, paint, type Sheet } from "./draw"
import { FINDS, foundCount, readFinds } from "./finds"
import { ACTION_ICONS, TOOL_ICONS } from "./icons"
import { SCENES, createScene } from "./scenes"
import { createSound } from "./sound"
import { STYLES } from "./styles"
import { TOOLS, empty, isAwake, openFloor, pour, resizeWorld, step, type Tool, type World } from "./world"

export type ArcadeHost = {
  sound: boolean
  reducedMotion: boolean
  storagePrefix: string
  seed?: number
  exit(): void
}
export type ArcadeHandle = { setPaused(paused: boolean): void; setSound(on: boolean): void; destroy(): void }

export const contract = 1 as const
export const meta = {
  id: "sand",
  title: "Paper Sandbox",
  controls: "Press and pour. On a keyboard: arrows to move, Space to pour, 1 to 6 to choose.",
}

const STEP = 1000 / 60
/** After a hitch, catch up this many steps at most and let the rest go. */
const MOST_STEPS = 4
/** Cells are never smaller than this, and never more than a mid-range phone can move. */
const SMALLEST_CELL = 3.2
const MOST_CELLS = 34000
/** Between the paper frame's edge and the cells, in CSS pixels. Matches `.world` in the styles. */
const INSET = 6

const LABELS: Record<Tool, string> = { sand: "Sand", water: "Water", seed: "Seeds", stone: "Stone", fire: "Fire", rubber: "Rub out" }
const SIZES = [
  { name: "small", cells: 1.5, dot: 7 },
  { name: "medium", cells: 4, dot: 13 },
  { name: "large", cells: 8, dot: 20 },
] as const
const REACH: Record<Tool, number> = { sand: 1, water: 1, seed: 1, stone: 0.5, fire: 0.9, rubber: 1.15 }

const TEMPLATE = `
<style>${STYLES}</style>
<div class="box">
  <div class="lay">
    <div class="stage" tabindex="0" role="application" aria-label="Sandbox. Arrow keys move, Space pours, 1 to 6 choose what to pour, plus and minus change the size.">
      <canvas class="back"></canvas><canvas class="world"></canvas><canvas class="front"></canvas>
      <div class="ring"></div>
      <div class="say"><b></b><span></span><button type="button" hidden>Bring it back</button></div>
    </div>
    <div class="tools" role="group" aria-label="What to pour">
      ${TOOLS.map((tool) => `<button type="button" data-tool="${tool}" aria-pressed="false">${TOOL_ICONS[tool]}${LABELS[tool]}</button>`).join("")}
    </div>
    <div class="acts" role="group" aria-label="The box">
      <button type="button" class="size" data-act="size"><i></i>Size</button>
      <button type="button" data-act="scene">${ACTION_ICONS.scene}Scene</button>
      <button type="button" data-act="empty">${ACTION_ICONS.empty}Empty</button>
      <button type="button" data-act="picture">${ACTION_ICONS.picture}Picture</button>
      <button type="button" data-act="finds">${ACTION_ICONS.finds}<span class="tally"></span></button>
    </div>
  </div>
  <div class="live" role="status" aria-live="polite"></div>
  <div class="finds" role="dialog" aria-modal="true" aria-label="Things to find" hidden>
    <div class="card"><h2>Things to find</h2><ul></ul><button type="button">Back to the sand</button></div>
  </div>
</div>`

type Finger = { x: number; y: number; wasX: number; wasY: number; tool: Tool | null }

export function mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle {
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  root.innerHTML = TEMPLATE
  const find = <T extends HTMLElement>(selector: string) => root.querySelector(selector) as T
  const box = find(".box")
  const stage = find(".stage")
  const [back, view, front] = [".back", ".world", ".front"].map((s) => find<HTMLCanvasElement>(s))
  const pen = view.getContext("2d") as CanvasRenderingContext2D
  const ring = find(".ring")
  const say = find(".say")
  const undo = find<HTMLButtonElement>(".say button")
  const live = find(".live")
  const panel = find(".finds")
  const sizeButton = find<HTMLButtonElement>(".size")
  box.classList.toggle("still", host.reducedMotion)

  const gone = new AbortController()
  const { signal } = gone
  const sound = createSound()
  sound.set(host.sound)

  let world: World
  let sheet: Sheet
  let image: ImageData
  let cell = SMALLEST_CELL
  let stageWidth = 0
  let stageHeight = 0
  let scene = 0
  let seed = host.seed ?? (Math.random() * 2 ** 32) >>> 0
  let touched = false
  let tool: Tool = "sand"
  let size = 1
  let kept: World | null = null
  let paused = false
  let frame = 0
  let last = 0
  let owed = 0
  let dirty = true
  let sayTimer = 0

  const fingers = new Map<number, Finger>()
  const keys = new Set<string>()
  const cursor = { x: 0, y: 0, speed: 0 }

  const findsKey = `${host.storagePrefix}finds`
  let found = 0
  try {
    found = readFinds(localStorage.getItem(findsKey))
  } catch {
    // Storage can be off. The finds then last until the game closes.
  }

  /* ---------- Size ---------- */

  function measure() {
    const width = stage.clientWidth
    const height = stage.clientHeight
    if (width < 40 || height < 40 || (width === stageWidth && height === stageHeight)) return
    stageWidth = width
    stageHeight = height
    const inWidth = width - INSET * 2
    const inHeight = height - INSET * 2
    cell = Math.max(SMALLEST_CELL, Math.sqrt((inWidth * inHeight) / MOST_CELLS))
    const w = Math.round(inWidth / cell)
    const h = Math.round(inHeight / cell)
    // Untouched, the scene is drawn again to fit. After that it is the visitor's, so it is kept.
    if (!world || !touched) setWorld(createScene(scene, w, h, seed))
    else setWorld(resizeWorld(world, w, h))
    if (kept) quiet()
    kept = null
    cursor.x = w / 2
    cursor.y = h / 3

    const sharp = Math.min(devicePixelRatio || 1, 2.5)
    for (const canvas of [back, front]) {
      canvas.width = Math.round(width * sharp)
      canvas.height = Math.round(height * sharp)
      const paper = canvas.getContext("2d") as CanvasRenderingContext2D
      paper.setTransform(sharp, 0, 0, sharp, 0, 0)
      if (canvas === back) drawBackdrop(paper, width, height)
      else drawFrame(paper, width, height, INSET + 1)
    }
  }

  function setWorld(to: World) {
    if (!world || !sheet || to.w * SCALE !== sheet.width || to.h * SCALE !== sheet.height) {
      image = new ImageData(to.w * SCALE, to.h * SCALE)
      sheet = createSheet(to, new Uint32Array(image.data.buffer))
      view.width = image.width
      view.height = image.height
    }
    world = to
    dirty = true
    go()
  }

  /* ---------- The loop. It stops by itself when nothing moves. ---------- */

  function go() {
    if (paused || frame || signal.aborted) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function tick(now: number) {
    frame = 0
    owed = Math.min(owed + now - last, STEP * MOST_STEPS)
    last = now
    while (owed >= STEP) {
      owed -= STEP
      advance()
    }
    if (dirty) {
      paint(world, sheet)
      pen.putImageData(image, 0, 0)
      dirty = false
    }
    if (isAwake(world) || fingers.size || keys.size) frame = requestAnimationFrame(tick)
    else sound.pour(null)
  }

  function advance() {
    let pouring: Tool | null = null
    for (const finger of fingers.values()) {
      if (!finger.tool) continue
      pouring = finger.tool
      pour(world, pouring, finger.wasX, finger.wasY, finger.x, finger.y, SIZES[size].cells * REACH[pouring])
      finger.wasX = finger.x
      finger.wasY = finger.y
    }
    pouring = walk() ?? pouring
    sound.pour(pouring)
    if (!isAwake(world)) return
    step(world)
    dirty = true
    notice()
  }

  /** Moves the keyboard's hand, and pours if Space is down. */
  function walk(): Tool | null {
    if (!keys.size) return null
    const dx = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"))
    const dy = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"))
    const { x, y } = cursor
    // It starts slowly, for one careful grain, then hurries.
    cursor.speed = dx || dy ? Math.min(cursor.speed + 0.06, 1.8) : 0
    cursor.x = Math.max(0, Math.min(world.w - 1, x + dx * (0.35 + cursor.speed)))
    cursor.y = Math.max(0, Math.min(world.h - 1, y + dy * (0.35 + cursor.speed)))
    if (dx || dy) showRing(cursor.x, cursor.y)
    if (!keys.has(" ")) return null
    pour(world, tool, x, y, cursor.x, cursor.y, SIZES[size].cells * REACH[tool])
    return tool
  }

  function notice() {
    if (world.blooms) {
      world.blooms = 0
      sound.bloom()
    }
    // Finds count once the visitor has poured something. Before that the scene is only showing off.
    const fresh = touched ? world.seen & ~found : 0
    world.seen = 0
    if (!fresh) return
    // One at a time: the rest will happen again in a moment.
    const one = FINDS.find((f) => fresh & f.bit)
    if (!one) return
    found |= one.bit
    try {
      localStorage.setItem(findsKey, String(found))
    } catch {
      // See above.
    }
    const all = foundCount(found) === FINDS.length
    speak(one.name, all ? `${one.line} That's all ${FINDS.length} of them!` : one.line, 3600)
    sound.find()
    tally()
  }

  /* ---------- Words ---------- */

  function speak(title: string, text: string, time: number, withUndo = false) {
    ;(say.children[0] as HTMLElement).textContent = title
    ;(say.children[1] as HTMLElement).textContent = text
    undo.hidden = !withUndo
    say.classList.add("on")
    live.textContent = [title, text].filter(Boolean).join(". ")
    clearTimeout(sayTimer)
    sayTimer = time ? window.setTimeout(quiet, time) : 0
  }
  function quiet() {
    // Don't take the button away from under someone's focus.
    if (root.activeElement === undo) stage.focus({ preventScroll: true })
    say.classList.remove("on")
  }

  function tally() {
    const n = foundCount(found)
    find(".tally").textContent = `${n} of ${FINDS.length}`
    find("[data-act=finds]").setAttribute("aria-label", `Things to find: ${n} of ${FINDS.length} found`)
    find(".finds ul").innerHTML = FINDS.map((f) =>
      found & f.bit ? `<li class="got"><div><b>${f.name}</b>${f.line}</div></li>` : `<li><div>${f.hint}</div></li>`,
    ).join("")
  }

  function openPanel(open: boolean) {
    panel.hidden = !open
    find(".lay").inert = open
    if (open) find(".card button").focus()
    else find("[data-act=finds]").focus()
  }

  /* ---------- Choosing ---------- */

  function choose(next: Tool) {
    tool = next
    for (const button of root.querySelectorAll<HTMLElement>("[data-tool]")) button.setAttribute("aria-pressed", String(button.dataset.tool === tool))
    sizeRing()
  }
  function resize(to: number) {
    size = Math.max(0, Math.min(SIZES.length - 1, to))
    sizeButton.style.setProperty("--dot", `${SIZES[size].dot}px`)
    sizeButton.setAttribute("aria-label", `Size: ${SIZES[size].name}`)
    sizeRing()
  }
  function sizeRing() {
    const across = Math.max(10, (SIZES[size].cells * REACH[tool] * 2 + 1) * cell)
    ring.style.width = ring.style.height = `${across}px`
    ring.style.margin = `${-across / 2}px 0 0 ${-across / 2}px`
  }
  function showRing(x: number, y: number) {
    ring.style.transform = `translate(${INSET + (x + 0.5) * cell}px, ${INSET + (y + 0.5) * cell}px)`
    ring.classList.add("on")
  }

  const copyOf = (from: World) => resizeWorld(from, from.w, from.h)

  function act(name: string) {
    if (name === "size") resize((size + 1) % SIZES.length)
    if (name === "finds") openPanel(true)
    if (name === "picture") void savePicture()
    if (name === "scene") {
      if (touched) kept = copyOf(world)
      scene = (scene + 1) % SCENES.length
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      setWorld(createScene(scene, world.w, world.h, seed))
      speak(SCENES[scene].name, scene === 2 ? "Rub out the glass plug under the tank." : "", 2600, touched)
      touched = false
    }
    if (name === "empty" && !world.tipping && world.kind.some(Boolean)) {
      kept = copyOf(world)
      touched = true
      sound.tip()
      if (host.reducedMotion) empty(world)
      else openFloor(world)
      dirty = true
      speak("", "All gone.", 5000, true)
      go()
    }
  }

  /** The whole box as one picture. Phones get the share sheet, because that is where "Save Image" is. */
  async function savePicture() {
    const sharp = Math.max(2, Math.min(devicePixelRatio || 1, 3))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(stageWidth * sharp)
    canvas.height = Math.round(stageHeight * sharp)
    const paper = canvas.getContext("2d") as CanvasRenderingContext2D
    paper.setTransform(sharp, 0, 0, sharp, 0, 0)
    drawBackdrop(paper, stageWidth, stageHeight)
    paper.drawImage(view, INSET, INSET, stageWidth - INSET * 2, stageHeight - INSET * 2)
    drawFrame(paper, stageWidth, stageHeight, INSET + 1)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"))
    if (signal.aborted) return
    if (!blob) return speak("", "The picture didn't come out. Try again?", 3000)
    const file = new File([blob], "paper-sandbox.png", { type: "image/png" })
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try {
        return await navigator.share({ files: [file] })
      } catch (reason) {
        // They closed the sheet: that's an answer. Anything else falls back to a download.
        if ((reason as Error).name === "AbortError") return
      }
    }
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    speak("", "Picture saved.", 2200)
  }

  /* ---------- Hands ---------- */

  function firstTouch() {
    sound.touch()
    if (touched) return
    touched = true
    world.seen = 0
    if (undo.hidden) quiet()
  }

  const place = (event: PointerEvent) => {
    const edge = stage.getBoundingClientRect()
    return { x: (event.clientX - edge.left - INSET) / cell - 0.5, y: (event.clientY - edge.top - INSET) / cell - 0.5 }
  }
  const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, run: (event: HTMLElementEventMap[K]) => void) =>
    target.addEventListener(type, run as EventListener, { signal })

  on(stage, "pointerdown", (event) => {
    box.classList.remove("keys")
    if ((event.target as HTMLElement).closest(".say button")) return
    if (event.pointerType === "mouse" && event.button === 1) return
    event.preventDefault()
    stage.focus({ preventScroll: true })
    firstTouch()
    try {
      stage.setPointerCapture(event.pointerId)
    } catch {
      // The finger is already gone.
    }
    const { x, y } = place(event)
    // The right button always rubs out.
    fingers.set(event.pointerId, { x, y, wasX: x, wasY: y, tool: event.button === 2 ? "rubber" : tool })
    if (event.pointerType === "mouse") showRing(x, y)
    go()
  })
  on(stage, "pointermove", (event) => {
    const { x, y } = place(event)
    if (event.pointerType === "mouse") showRing(x, y)
    const finger = fingers.get(event.pointerId)
    if (finger) {
      finger.x = x
      finger.y = y
    }
  })
  const lift = (event: PointerEvent) => {
    const finger = fingers.get(event.pointerId)
    if (!finger) return
    // A tap can start and end between two steps. It still counts.
    if (finger.tool) pour(world, finger.tool, finger.wasX, finger.wasY, finger.x, finger.y, SIZES[size].cells * REACH[finger.tool])
    fingers.delete(event.pointerId)
    go()
  }
  on(stage, "pointerup", lift)
  on(stage, "pointercancel", lift)
  on(stage, "pointerleave", () => ring.classList.remove("on"))
  on(stage, "contextmenu", (event) => event.preventDefault())
  // Safari can still scroll or zoom the page from a touch unless this says no.
  stage.addEventListener("touchmove", (event) => event.preventDefault(), { signal, passive: false })

  on(box, "keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault()
      event.stopPropagation()
      return openPanel(false)
    }
    if (!panel.hidden || event.metaKey || event.ctrlKey || event.altKey) return
    const number = Number(event.key)
    if (event.key !== " " && number >= 1 && number <= TOOLS.length) {
      choose(TOOLS[number - 1])
      live.textContent = LABELS[tool]
      return
    }
    if (event.key === "+" || event.key === "=") return resize(size + 1)
    if (event.key === "-") return resize(size - 1)
    const pours = event.key === " " && event.target === stage
    if (!pours && !event.key.startsWith("Arrow")) return
    event.preventDefault()
    if (event.repeat) return
    if (pours) firstTouch()
    keys.add(event.key)
    showRing(cursor.x, cursor.y)
    go()
  })
  on(box, "keyup", (event) => {
    keys.delete(event.key)
    // The edge lights up only for people who got here by keyboard.
    if (event.key === "Tab" || event.key.startsWith("Arrow")) box.classList.add("keys")
  })
  on(box, "focusout", () => keys.clear())

  on(box, "click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>("button")
    sound.touch()
    if (event.target === panel) return openPanel(false)
    if (!button) return
    if (button.dataset.tool) choose(button.dataset.tool as Tool)
    else if (button.dataset.act) act(button.dataset.act)
    else if (button === undo) {
      if (kept) setWorld(kept)
      kept = null
      touched = true
      quiet()
    } else openPanel(false)
  })

  const watcher = new ResizeObserver(measure)
  watcher.observe(el)
  choose(tool)
  resize(size)
  tally()
  measure()
  sizeRing()
  speak("", matchMedia("(pointer: coarse)").matches ? "Press and pour" : "Press and pour, or use the arrow keys and Space", 0)
  stage.focus({ preventScroll: true })

  return {
    setPaused(value) {
      if (paused === value) return
      paused = value
      if (paused) {
        cancelAnimationFrame(frame)
        frame = 0
        fingers.clear()
        keys.clear()
        sound.hush()
      } else {
        sound.unhush()
        go()
      }
    },
    setSound(value) {
      sound.set(value)
      sound.touch()
    },
    destroy() {
      gone.abort()
      cancelAnimationFrame(frame)
      clearTimeout(sayTimer)
      watcher.disconnect()
      sound.close()
      root.replaceChildren()
    },
  }
}
