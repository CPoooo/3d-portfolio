import type { ArcadeHandle, ArcadeHost } from "@/arcade/contract"
import { ICONS } from "./icons"
import { BLACK_LONG, forceAt, hasBlack, howMany, isBlack, keyAt, LETTERS, placeOf, TYPED, WHITES, whiteNote } from "./keys"
import { createDots, createPaper } from "./paper"
import { createPunch, createReader, createWaiter, endOf, type Hole } from "./roll"
import { createSound } from "./sound"
import { CSS } from "./style"
import { TUNES, type Tune } from "./tunes"
import type { ToneName } from "./voice"

export const contract = 1

export const meta = {
  id: "piano",
  title: "Piano",
  controls: "Tap the keys, or play the row from A on a keyboard with the black keys above it. Z and X change octave. Hold Space for the pedal.",
}

/** What a page around the piano may offer on top of the contract. */
type Host = ArcadeHost & {
  /** The piano wants to float: let the cabinet go, and show the island behind it. */
  float?(on: boolean): void
}
type Handle = ArcadeHandle & { setTone(name: ToneName, told?: (done: number) => void): Promise<void> }

/** Fingers need wide keys. A mouse is pointed, but the letters on the keys have to be readable. */
const FINGER = 44
const MOUSE = 56
/** Seconds to lift the roll out and feed it back in from the top. */
const TURN = 0.62
/** How much paper runs before the first hole reaches the bar. */
const LEAD = 1.1
/** How far ahead of its moment a note is handed to the sound card, so a late frame can't be heard. */
const AHEAD = 0.09

const isHole = (v: unknown): v is Hole =>
  typeof v === "object" && v !== null && ["note", "at", "long", "force"].every((k) => Number.isFinite((v as Record<string, unknown>)[k]))

const bed = (name: string) => `<div class="bed ${name}"><div class="strip"></div></div>`

export function mount(el: HTMLElement, host: Host): Handle {
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  root.innerHTML = `<style>${CSS}</style>
<div class="stage${host.reducedMotion ? "" : " motion"}" tabindex="0" role="application" aria-label="${meta.title}. ${meta.controls}">
  <div class="case">
    <div class="grab" aria-hidden="true"></div>
    <div class="roll"><div class="sky"><canvas aria-hidden="true"></canvas><p class="hint">Play something. The paper remembers it.</p></div><div class="bar"></div></div>
    <div class="head">
      <div class="tools">
        <button class="pill wide dark play" type="button"></button>
        <button class="pill wide tunes" type="button">${ICONS.tunes}<span>Tunes</span></button>
        <button class="pill fresh" type="button" aria-label="New roll">${ICONS.fresh}</button>
        <button class="pill zoom" type="button"></button>
      </div>
      <div class="reach">
        <button class="pill lower" type="button" aria-label="Lower">${ICONS.left}</button>
        <div class="mini" role="slider" tabindex="0" aria-label="Part of the keyboard" aria-valuemin="1"></div>
        <button class="pill higher" type="button" aria-label="Higher">${ICONS.right}</button>
        <button class="pill pedal" type="button" aria-label="Pedal" aria-pressed="false">${ICONS.pedal}</button>
      </div>
    </div>
    ${bed("upper")}${bed("lower")}
    <canvas class="dots" aria-hidden="true"></canvas>
  </div>
  <div class="veil" hidden></div>
  <div class="live" aria-live="polite"></div>
</div>`
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const stage = find(".stage")
  const box = find(".case")
  const sky = find(".sky")
  const hint = find(".hint")
  const playButton = find<HTMLButtonElement>(".play")
  const freshButton = find<HTMLButtonElement>(".fresh")
  const zoomButton = find<HTMLButtonElement>(".zoom")
  const pedalButton = find<HTMLButtonElement>(".pedal")
  const mini = find(".mini")
  const veil = find(".veil")
  const live = find(".live")
  const beds = [find(".bed.lower"), find(".bed.upper")]

  const paper = createPaper(find<HTMLCanvasElement>(".sky canvas"))
  const dots = createDots(find<HTMLCanvasElement>(".dots"))
  const sound = createSound(host.sound, "warm")
  const saved = `${host.storagePrefix}roll`
  const say = (text: string) => (live.textContent = text)
  const ended = new AbortController()
  const { signal } = ended

  /* ------------------------------------------------------------ the keys */

  const strips = beds.map((b) => b.firstElementChild as HTMLElement)
  /** For each strip, the element of every note. */
  const faces = strips.map((strip) => {
    const byNote = new Map<number, HTMLElement>()
    let html = ""
    for (let i = 0; i < WHITES; i++) html += `<div class="key w" data-n="${whiteNote(i)}" style="--i:${i}"><b>${i % 7 ? "" : `C${2 + i / 7}`}</b></div>`
    for (let i = 0; i < WHITES; i++) if (hasBlack(i)) html += `<div class="key b" data-n="${whiteNote(i) + 1}" style="--i:${i + 1}"><b></b></div>`
    strip.innerHTML = html
    for (const key of strip.children) byNote.set(Number((key as HTMLElement).dataset.n), key as HTMLElement)
    return byNote
  })
  const faceClass = (note: number, name: string, on: boolean) => {
    for (const face of faces) face.get(note)?.classList.toggle(name, on)
  }

  /** How many white keys show, how wide each is, and the first of them. `slide` is where they are on the way there. */
  let count = 8
  let keyWide = 46
  let first = 14
  let slide = 14
  let only = false
  let rows = 1

  const typing = window.matchMedia("(hover: hover) and (pointer: fine)").matches
  /** The C under the letter A. */
  const home = () => {
    const c = Math.ceil(first / 7) * 7
    return whiteNote(Math.min(WHITES - 1, count >= 15 && c + 7 < first + count ? c + 7 : c))
  }

  function letters() {
    if (!typing) return
    stage.classList.add("typed")
    const from = home()
    for (const [note, face] of faces[0]) {
      const letter = LETTERS[note - from]
      const b = face.firstElementChild!
      b.className = letter ? "t" : ""
      b.textContent = letter ?? ((note - 36) % 12 ? "" : `C${note / 12 - 1}`)
    }
  }

  function place() {
    strips.forEach((strip, row) => {
      strip.style.transform = `translateX(${-(slide + row * 7) * keyWide}px)`
    })
    const mark = mini.querySelector("i")!
    mark.style.left = `calc(5px + (100% - 10px) * ${slide / WHITES} - 2px)`
    mark.style.width = `calc((100% - 10px) * ${(count + (rows - 1) * 7) / WHITES} + 4px)`
  }

  function goTo(white: number, now = false) {
    const last = WHITES - count - (rows - 1) * 7
    first = Math.max(0, Math.min(last, Math.round(white)))
    if (now || host.reducedMotion) slide = first
    mini.setAttribute("aria-valuemax", String(last + 1))
    mini.setAttribute("aria-valuenow", String(first + 1))
    letters()
    place()
    wakeUp()
  }

  mini.insertAdjacentHTML(
    "afterbegin",
    `<svg viewBox="0 0 ${WHITES * 10} 60" preserveAspectRatio="none">${Array.from({ length: WHITES }, (_, i) => `<rect x="${i * 10 + 0.6}" width="8.8" height="60" rx="2" fill="#dfe4ec"/>`).join("")}${Array.from({ length: WHITES }, (_, i) => (hasBlack(i) ? `<rect x="${i * 10 + 7}" width="6" height="36" fill="#1b2a44"/>` : "")).join("")}</svg><i></i>`
  )

  function fit() {
    const { width, height } = stage.getBoundingClientRect()
    if (!width || !height) return
    stage.classList.toggle("low", height < 420)
    stage.classList.toggle("wide", width >= 700)
    rows = only && width < 700 && height >= 420 ? 2 : 1
    const across = beds[0].clientWidth
    const middle = first + count / 2
    count = Math.min(WHITES, howMany(across, typing ? MOUSE : FINGER))
    keyWide = across / count
    stage.style.setProperty("--k", String(keyWide))
    paper.resize(sky.clientWidth, sky.clientHeight)
    dots.resize(box.clientWidth, box.clientHeight)
    // The same part of the keyboard, as near as a C at the left edge allows.
    goTo(rows === 2 && first > 7 ? first - 7 : Math.round((middle - count / 2) / 7) * 7, true)
    clampPanel()
    render()
  }

  /* ------------------------------------------------------------ pressing them */

  /** Everything holding a note down: fingers, letters, the piano itself. */
  const holders = new Map<string, number>()
  const isHeld = (note: number, by?: string) => [...holders].some(([who, n]) => n === note && (by === undefined || who.startsWith(by)))
  let pedal = false
  /** Notes the pedal is keeping up after their keys were let go. */
  const kept = new Set<number>()

  type Mode = "free" | "reading" | "learning"
  let mode: Mode = "free"
  /** The tune on the paper, or null for the visitor's own playing. */
  let tune: Tune | null = null
  let holes: Hole[] = read()
  let punch = createPunch(holes)
  let reader = createReader([])
  let waiter = createWaiter([])
  /** Where the paper is while it is read, and how far the turning over has got (1 is done). */
  let now = 0
  let turning = 1
  /** The paper that is on its way out while the roll is turned over. */
  let leaving: { holes: Hole[]; now: number } = { holes: [], now: 0 }

  function read(): Hole[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(saved) ?? "[]")
      return Array.isArray(value) && value.every(isHole) ? value : []
    } catch {
      return []
    }
  }
  function save() {
    if (tune) return
    try {
      localStorage.setItem(saved, JSON.stringify(holes.map((h) => ({ note: h.note, at: +h.at.toFixed(3), long: +h.long.toFixed(3), force: +h.force.toFixed(2) }))))
    } catch {
      // Private windows may refuse. The roll still plays, just not next time.
    }
  }

  function burst(note: number) {
    if (only || host.reducedMotion) return
    const rect = sky.getBoundingClientRect()
    const from = box.getBoundingClientRect()
    dots.burst((placeOf(note) - slide) * keyWide + 12, rect.bottom - from.top)
  }

  function press(who: string, note: number, force: number) {
    lift(who)
    sound.wake()
    holders.set(who, note)
    faceClass(note, "on", true)
    faceClass(note, "self", false)
    sound.down(note, force)
    kept.delete(note)
    if (mode === "learning") {
      const made = waiter.play(note, now)
      if (made) {
        burst(note)
        ask()
      }
    } else if (mode === "free") {
      if (tune) freshRoll()
      punch.down(note, force)
      burst(note)
      hint.hidden = true
      buttons()
    }
    wakeUp()
  }

  function lift(who: string) {
    const note = holders.get(who)
    if (note === undefined) return
    holders.delete(who)
    if (isHeld(note)) return
    faceClass(note, "on", false)
    if (pedal) kept.add(note)
    else quiet(note)
  }

  function quiet(note: number) {
    sound.up(note)
    punch.up(note)
  }

  function setPedal(on: boolean) {
    pedal = on
    pedalButton.setAttribute("aria-pressed", String(on))
    if (on) return
    for (const note of kept) quiet(note)
    kept.clear()
  }

  function letGo() {
    for (const who of [...holders.keys()]) lift(who)
    for (const note of kept) quiet(note)
    kept.clear()
  }

  /** The key under a finger, in whichever row it is, and how near the front. */
  function under(e: PointerEvent) {
    for (const [row, b] of beds.entries()) {
      const r = b.getBoundingClientRect()
      if (!r.height || e.clientY < r.top || e.clientY > r.bottom) continue
      const y = (e.clientY - r.top) / r.height
      const note = keyAt((e.clientX - r.left) / keyWide + slide + row * 7, y)
      if (note !== null && e.clientX >= r.left && e.clientX <= r.right) return { note, y: isBlack(note) ? y / BLACK_LONG : y }
    }
    return null
  }

  for (const b of beds) {
    b.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      stage.focus({ preventScroll: true })
      const hit = under(e)
      if (hit) press(`finger ${e.pointerId}`, hit.note, forceAt(hit.y))
    })
    // A finger that slides plays every key it crosses.
    b.addEventListener("pointermove", (e) => {
      const who = `finger ${e.pointerId}`
      if (!b.hasPointerCapture(e.pointerId)) return
      const hit = under(e)
      if (!hit) return lift(who)
      if (holders.get(who) !== hit.note) press(who, hit.note, forceAt(hit.y) * 0.86)
    })
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      b.addEventListener(end, (e) => {
        lift(`finger ${e.pointerId}`)
        // An iPhone only lets sound begin when a finger comes up.
        sound.wake()
      })
    b.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false })
    b.addEventListener("contextmenu", (e) => e.preventDefault())
  }

  stage.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      // Closes what the piano itself opened, first the drawer and then the floating view. After that it is the frame's.
      if (!veil.hidden) closeDrawer()
      else if (only) setOnly(false)
      else return
      e.preventDefault()
      e.stopPropagation()
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey || !veil.hidden) return
    const step = TYPED[e.code]
    const inButton = (e.target as HTMLElement).closest("button, .mini")
    if (step !== undefined) {
      e.preventDefault()
      const note = home() + step
      if (!e.repeat && note <= 96) press(`letter ${e.code}`, note, e.shiftKey ? 0.98 : 0.8)
    } else if (e.code === "KeyZ" || e.code === "KeyX") {
      if (!e.repeat) goTo(first + (e.code === "KeyX" ? 7 : -7))
    } else if (e.code === "Space" && !inButton) {
      e.preventDefault()
      if (!e.repeat) setPedal(true)
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault()
      goTo(first + (e.key === "ArrowRight" ? 1 : -1))
    }
  })
  stage.addEventListener("keyup", (e) => {
    lift(`letter ${e.code}`)
    if (e.code === "Space" && !(e.target as HTMLElement).closest("button")) setPedal(false)
  })
  window.addEventListener("blur", letGo, { signal })

  /* ------------------------------------------------------------ the roll */

  function ask() {
    const asks = new Set(waiter.asks.map((h) => h.note))
    for (const face of faces) for (const [note, key] of face) key.classList.toggle("ask", mode === "learning" && asks.has(note))
  }

  function buttons() {
    const busy = mode !== "free"
    playButton.innerHTML = busy ? `${ICONS.stop}Stop` : `${ICONS.play}Play it back`
    playButton.disabled = !busy && !holes.length
    freshButton.disabled = !holes.length
    zoomButton.innerHTML = only ? ICONS.paper : ICONS.only
    zoomButton.setAttribute("aria-label", only ? "Show the paper" : "Just the piano")
    hint.hidden = holes.length > 0
  }

  function freshRoll() {
    stop()
    tune = null
    holes = []
    punch = createPunch(holes)
    buttons()
    render()
  }

  /** Turns the roll over and runs it past the bar. With `learn`, it waits there for the visitor. */
  function start(learn: boolean) {
    letGo()
    sound.wake()
    leaving = { holes: punch.holes, now: punch.now }
    mode = learn ? "learning" : "reading"
    now = -LEAD
    turning = only || host.reducedMotion ? 1 : 0
    reader = createReader(learn && tune ? tune.holes.filter((h) => !tune!.tune.includes(h)) : holes)
    waiter = createWaiter(learn && tune ? tune.tune : [])
    ask()
    buttons()
    follow()
    wakeUp()
    say(learn ? "The paper waits for you at every note." : "Playing.")
  }

  function stop() {
    if (mode === "free") return
    mode = "free"
    for (const who of [...holders.keys()]) if (who.startsWith("self")) holders.delete(who)
    for (const face of faces) for (const key of face.values()) key.classList.remove("self", "ask")
    sound.hush()
    waiter = createWaiter([])
    punch = createPunch(holes)
    buttons()
    render()
  }

  /** Keeps the next notes of the tune on the keys that show. Nothing moves while they all do. */
  function follow() {
    const shown = count + (rows - 1) * 7
    const ahead = (line: readonly Hole[]) => line.filter((h) => h.at + h.long > now && h.at < now + (mode === "learning" ? 1.2 : 2.6)).map((h) => placeOf(h.note))
    const ends = (places: number[]) => [Math.floor(Math.min(...places)), Math.ceil(Math.max(...places))]
    // Both hands if there is room for them, and otherwise the tune with as much of the left hand as fits.
    let soon = ahead(holes)
    if (!soon.length) return
    let [low, high] = ends(soon)
    const crowded = high - low > shown
    if (crowded && tune) {
      soon = ahead(tune.tune)
      if (!soon.length) return
      ;[low, high] = ends(soon)
    }
    if (low >= first && high <= first + shown) return
    if (high - low >= shown) {
      if (soon[0] < first || soon[0] > first + shown) goTo(soon[0] - shown / 2)
    } else goTo(crowded ? high + 1 - shown : (low + high) / 2 - shown / 2)
  }

  /** The keys the paper presses by itself. */
  function selfPlay(to: number) {
    const clock = sound.clock()
    // Never past a note the visitor still has to play: the piano comes in with them.
    for (const move of reader.until(Math.min(to + AHEAD, waiter.wall - 0.001))) {
      const wait = Math.max(0, move.at - to)
      const when = clock === null ? 0 : clock + wait
      if (move.down) {
        sound.down(move.note, move.force, when)
        holders.set(`self ${move.note}`, move.note)
        if (!isHeld(move.note, "finger") && !isHeld(move.note, "letter")) faceClass(move.note, "self", true)
        faceClass(move.note, "on", true)
      } else {
        holders.delete(`self ${move.note}`)
        faceClass(move.note, "self", false)
        if (isHeld(move.note)) continue
        faceClass(move.note, "on", false)
        sound.up(move.note, when)
      }
    }
  }

  /* ------------------------------------------------------------ time */

  let frame = 0
  let last = 0
  let paused = false

  function render() {
    if (only) return
    const reading = mode !== "free"
    // First the old paper goes up and out, then the other side comes down.
    const over = turning < 0.5
    const lifted = turning >= 1 ? 0 : over ? (turning * 2) ** 2 : (2 - turning * 2) ** 2
    const flipped = reading && !over
    const view = { first: slide, key: keyWide, lifted }
    if (flipped) paper.draw(holes, { ...view, now, way: "down" }, (h) => waiter.has(h))
    else paper.draw(reading ? leaving.holes : holes, { ...view, now: reading ? leaving.now : punch.now, way: "up" }, () => false)
  }

  function tick(at: number) {
    frame = 0
    if (paused) return
    const seconds = Math.min(0.1, last ? (at - last) / 1000 : 0.016)
    last = at
    let busy = false

    if (slide !== first) {
      slide += (first - slide) * (1 - Math.exp(-seconds * 16))
      if (Math.abs(slide - first) < 0.01) slide = first
      place()
      busy = true
    }
    if (turning < 1) {
      turning = Math.min(1, turning + seconds / TURN)
      busy = true
    } else if (mode !== "free") {
      now = Math.min(now + seconds, waiter.wall)
      selfPlay(now)
      follow()
      if (reader.done && waiter.wall === Infinity && now > endOf(holes) + 0.5) {
        const learned = mode === "learning"
        stop()
        say(learned ? "You played all of it." : "")
      }
      busy = true
    } else if (punch.running) {
      punch.step(seconds)
      if (!punch.running) save()
      busy = true
    }
    dots.step(seconds)
    render()
    if (busy || dots.busy) wakeUp()
    else last = 0
  }
  function wakeUp() {
    if (!frame && !paused) frame = requestAnimationFrame(tick)
  }

  /* ------------------------------------------------------------ the buttons */

  const tap = (button: HTMLElement, act: () => void) => button.addEventListener("click", act)
  tap(playButton, () => (mode === "free" ? start(false) : stop()))
  tap(freshButton, () => {
    freshRoll()
    save()
    say("A new roll.")
  })
  tap(zoomButton, () => setOnly(!only))
  tap(pedalButton, () => setPedal(!pedal))
  tap(find(".lower"), () => goTo(first - 7))
  tap(find(".higher"), () => goTo(first + 7))
  tap(find(".tunes"), openDrawer)

  const drag = (part: HTMLElement, move: (e: PointerEvent, begun: PointerEvent) => void) => {
    let begun: PointerEvent | null = null
    part.addEventListener("pointerdown", (e) => {
      e.preventDefault()
      part.setPointerCapture(e.pointerId)
      begun = e
      move(e, e)
    })
    part.addEventListener("pointermove", (e) => begun?.pointerId === e.pointerId && move(e, begun))
    for (const end of ["pointerup", "pointercancel"] as const) part.addEventListener(end, () => (begun = null))
  }
  drag(mini, (e) => {
    const r = mini.getBoundingClientRect()
    goTo(((e.clientX - r.left - 5) / (r.width - 10)) * WHITES - (count + (rows - 1) * 7) / 2)
  })

  /* ---- just the piano */

  let moved: [number, number] = [0, 0]
  function clampPanel() {
    if (!only) return
    const h = box.offsetHeight
    const w = box.offsetWidth
    const room = stage.getBoundingClientRect()
    const side = Math.max(0, (room.width - w) / 2)
    moved = [Math.max(-side, Math.min(side, moved[0])), Math.max(-(room.height - h - 20), Math.min(0, moved[1]))]
    box.style.setProperty("--dx", `${moved[0]}px`)
    box.style.setProperty("--dy", `${moved[1]}px`)
  }
  let from: [number, number] = [0, 0]
  drag(find(".grab"), (e, begun) => {
    if (e === begun) from = [...moved]
    moved = [from[0] + e.clientX - begun.clientX, from[1] + e.clientY - begun.clientY]
    clampPanel()
  })

  /** Where the keys were before the piano floated. */
  let before = first

  function setOnly(on: boolean) {
    only = on
    if (on) before = first
    else first = before
    moved = [0, 0]
    stage.classList.toggle("only", on)
    stage.classList.toggle("back", !on)
    host.float?.(on)
    buttons()
    fit()
    if (mode !== "free") follow()
    say(on ? "Just the piano, over the island." : "The piano and its paper.")
  }

  /* ---- the drawer */

  function openDrawer() {
    letGo()
    stop()
    veil.innerHTML = `<div class="sheet" role="dialog" aria-label="Tunes"><header><h2>Tunes</h2><button class="pill" type="button" data-do="close" aria-label="Close">${ICONS.close}</button></header>${TUNES.map(
      (t) => `<div class="tune"><h3>${t.name}</h3><p>${t.line}</p><span></span><button class="pill" type="button" data-do="learn" data-id="${t.id}">Teach me</button><button class="pill dark" type="button" data-do="hear" data-id="${t.id}">Play it</button></div>`
    ).join("")}</div>`
    veil.hidden = false
    veil.querySelector<HTMLElement>("[data-do=hear]")?.focus({ preventScroll: true })
  }
  function closeDrawer() {
    veil.hidden = true
    veil.innerHTML = ""
    stage.focus({ preventScroll: true })
  }
  veil.addEventListener("click", (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>("[data-do]")
    if (!button) {
      if (e.target === veil) closeDrawer()
      return
    }
    closeDrawer()
    const picked = TUNES.find((t) => t.id === button.dataset.id)
    if (!picked) return
    save()
    tune = picked
    holes = picked.holes
    start(button.dataset.do === "learn")
  })

  /* ------------------------------------------------------------ begin */

  buttons()
  const watch = new ResizeObserver(fit)
  watch.observe(stage)
  watch.observe(beds[0])
  fit()
  stage.focus({ preventScroll: true })

  return {
    ready: sound.prepare(),
    setTone: (name, told) => sound.setTone(name, told),
    setPaused(next) {
      paused = next
      if (next) {
        letGo()
        save()
        cancelAnimationFrame(frame)
        frame = 0
        last = 0
      } else wakeUp()
      sound.setPaused(next)
    },
    setSound(on) {
      sound.setOn(on)
      if (on) sound.wake()
    },
    destroy() {
      cancelAnimationFrame(frame)
      frame = 0
      paused = true
      save()
      ended.abort()
      watch.disconnect()
      sound.close()
      root.replaceChildren()
    },
  }
}
