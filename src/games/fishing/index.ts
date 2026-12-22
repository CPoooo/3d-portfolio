/**
 * Paper Bay: a calm fishing game for the arcade, cut from paper.
 *
 * `mount` puts the whole game inside the element it is given and `destroy` takes all
 * of it away again. The rules are in sim.ts, the drawing in scene.ts and art.ts.
 */
import { FISH_ART, paste } from "./art"
import { clueFor, FISH, rarityOf, RIPPLES } from "./fish"
import type { ArcadeHandle, ArcadeHost } from "./host"
import { found, journalStore } from "./journal"
import { draw, fromX, layout, newView, type Stand, throwBits, toX, toY } from "./scene"
import { type Catch, type Event, letGo, newDay, newGame, STEP, step, verdict } from "./sim"
import { newSound } from "./sound"
import { CSS } from "./style"

export type { ArcadeHandle, ArcadeHost } from "./host"

export const contract = 1
export const meta = {
  id: "fishing",
  title: "Paper Bay",
  controls: "Hold and let go to cast. Pull when the float goes under. Hold to reel, ease off before the line snaps.",
} as const

/** Making elements, tersely. */
function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (className) e.className = className
  if (text) e.textContent = text
  return e
}

/** A picture of one fish, sharp on any screen. */
function portrait(fish: number, w: number, h: number, known = true) {
  const canvas = make("canvas")
  const ratio = Math.min(3, window.devicePixelRatio || 1)
  canvas.width = w * ratio
  canvas.height = h * ratio
  canvas.setAttribute("aria-hidden", "true")
  const c = canvas.getContext("2d")
  if (c) {
    const k = Math.min(w / 136, h / 100) * ratio
    c.setTransform(k, 0, 0, k, (w / 2) * ratio, (h / 2) * ratio)
    paste(c, FISH_ART[fish], known ? {} : { silhouette: "#c5cdd6" })
  }
  return canvas
}

/** `from: "boat"` is the same bay with a hull under your feet, for the boat's session. */
export function mount(el: HTMLElement, host: ArcadeHost, options: { from?: Stand } = {}): ArcadeHandle {
  const shadow = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  const style = make("style")
  style.textContent = CSS
  const root = make("div", host.reducedMotion ? "root still" : "root")
  root.tabIndex = 0
  root.setAttribute("role", "application")
  root.setAttribute("aria-label", `${meta.title}. ${meta.controls} Arrow keys aim, Space is your hand, J opens the journal.`)

  const stage = make("div", "stage")
  const canvas = make("canvas")
  canvas.setAttribute("aria-hidden", "true")
  stage.append(canvas)

  const hud = make("div", "hud")
  const tally = make("div", "slip")
  const score = make("div", "score", "0")
  const best = make("div", "small")
  tally.append(score, best)
  const wish = make("div", "slip wish")
  const bookButton = make("button", "push")
  bookButton.type = "button"
  hud.append(tally, wish, bookButton)

  const hint = make("div", "slip hint off")
  const catchVeil = make("div", "veil")
  const panel = make("div", "veil panel")
  catchVeil.hidden = panel.hidden = true
  const say = make("div", "say")
  say.setAttribute("role", "status")
  const shout = make("div", "say")
  shout.setAttribute("role", "alert")
  root.append(stage, hint, hud, catchVeil, panel, say, shout)
  shadow.replaceChildren(style, root)

  const store = journalStore(host.storagePrefix, () => window.localStorage)
  const journal = store.load()
  const view = newView(host.reducedMotion, options.from ?? "jetty")
  const sound = newSound(host.sound)
  const g = newGame(host.seed ?? Math.floor(Math.random() * 2 ** 31), 3.3, journal.size)
  const c = canvas.getContext("2d")!

  const hand = { pointer: -1, down: false, key: false, left: false, right: false, aimX: 0 }
  let coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false
  let bestBefore = journal.bestDay
  /** Lessons stop once you've landed a fish. */
  let learned = journal.days > 0 || found(journal) > 0
  let toast = { text: "", left: 0, hot: false }
  let paused = false
  let frame = 0
  let last = 0
  let owed = 0

  // ---- words on the screen

  function hudNow() {
    score.textContent = String(g.score)
    best.textContent = journal.bestDay ? `Best ${Math.max(journal.bestDay, g.score)}` : "First day"
    const met = g.catches.some((x) => x.wish)
    wish.classList.toggle("met", met)
    wish.replaceChildren(make("span", "small", "Double today"), make("b", "", RIPPLES[g.wish].name[0].toUpperCase() + RIPPLES[g.wish].name.slice(1)))
    bookButton.textContent = `Journal ${found(journal)}/${FISH.length}`
    bookButton.setAttribute("aria-label", `Open the journal, ${found(journal)} of ${FISH.length} fish found`)
  }

  function tell(text: string, seconds = 1.6, hot = false) {
    toast = { text, left: seconds, hot }
    say.textContent = text
  }

  /** What to do right now. Silent once you know how, except where it saves a fish. */
  function lesson(): [string, boolean] {
    const f = g.fight
    if (f) {
      if (f.mode === "tell" && f.next === "leap") return ["It's going to jump. Let go!", true]
      if (f.mode === "leap") return hand.down || hand.key ? ["Let go!", true] : ["Let it jump…", false]
      if (f.tension > 0.86) return ["Ease off!", true]
      if (f.loose > 0.7) return ["Reel in, it's slipping!", true]
      if (!learned) return [coarse ? "Hold to reel. Lift when it pulls hard." : "Hold to reel. Let go when it pulls hard.", false]
      return ["", false]
    }
    if (g.phase === "wait" && g.curious?.stage === "bite") return ["Now!", true]
    if (learned) return ["", false]
    if (g.phase === "look") return [coarse ? "Hold your thumb under a ripple" : "Hold the mouse, or Space, under a ripple", false]
    if (g.phase === "aim") return ["Let go when the ring reaches it", false]
    if (g.phase === "wait") return g.curious ? ["Wait… until the float goes right under", false] : ["Nothing there. Tap to pull it in", false]
    return ["", false]
  }

  function words(dt: number) {
    toast.left -= dt
    const [text, hot] = lesson()
    const show = hot || toast.left <= 0 ? { text, hot } : toast
    if (hint.textContent !== show.text && show.text) hint.textContent = show.text
    hint.classList.toggle("off", !show.text || !catchVeil.hidden || !panel.hidden)
    hint.classList.toggle("hot", show.hot)
  }

  // ---- paper cards

  function showCatch(x: Catch) {
    const fish = FISH[x.fish]
    const card = make("div", "card catch")
    if (x.isNew || x.record) card.append(make("div", "stamp", x.isNew ? "New!" : "Biggest yet"))
    const why = make("div", "why")
    if (x.perfect) why.append(make("span", "", "Right on it"))
    if (x.wish) why.append(make("span", "", "Counts double"))
    if (x.isNew) why.append(make("span", "", "First one +40"))
    why.append(make("span", "sum", `+${x.points}`))
    card.append(portrait(x.fish, 240, 170), make("h2", "", `${fish.name}, ${x.cm} cm`), make("p", "", fish.line), why, make("div", "small", coarse ? "Tap to carry on" : "Click or press Space"))
    catchVeil.replaceChildren(card)
    catchVeil.hidden = false
    say.textContent = `Caught: ${fish.name}, ${x.cm} centimetres, ${x.points} points.${x.isNew ? " New in the journal." : ""}`
  }

  function openPanel(card: HTMLElement, focus: HTMLElement) {
    release()
    panel.replaceChildren(card)
    panel.hidden = false
    stage.inert = hud.inert = true
    focus.focus({ preventScroll: true })
  }

  function closePanel() {
    panel.hidden = true
    panel.replaceChildren()
    stage.inert = hud.inert = false
    root.focus({ preventScroll: true })
  }

  function openBook() {
    if (!panel.hidden && g.phase !== "over") return
    const card = make("div", "card book")
    card.setAttribute("role", "dialog")
    card.setAttribute("aria-label", "Journal")
    const head = make("div", "head")
    const close = make("button", "", "Close")
    close.type = "button"
    close.addEventListener("click", closeBook)
    const title = make("div")
    title.append(make("h2", "", "Journal"), make("div", "small", `${found(journal)} of ${FISH.length} fish · best day ${journal.bestDay}`))
    head.append(title, close)
    const pages = make("ul", "pages")
    pages.tabIndex = 0
    pages.setAttribute("aria-label", "Fish")
    FISH.forEach((fish, i) => {
      const cm = journal.size[i]
      const page = make("li", cm ? "" : "none")
      page.append(portrait(i, 108, 78, cm > 0), make("h3", "", cm ? fish.name : "Not met yet"), make("p", "", cm ? fish.line : `${clueFor(i)}.`))
      if (cm) page.append(make("p", "small", `Best ${cm} cm · ${journal.count[i]} caught`))
      pages.append(page)
    })
    card.append(head, pages)
    openPanel(card, close)
  }

  function closeBook() {
    if (g.phase === "over") showDay()
    else closePanel()
  }

  function showDay() {
    const card = make("div", "card day")
    card.setAttribute("role", "dialog")
    card.setAttribute("aria-label", "The day is done")
    const record = g.score > bestBefore && g.score > 0
    const haul = make("div", "haul")
    g.catches.forEach((x) => haul.append(portrait(x.fish, 52, 40)))
    const missing = FISH.map((_, i) => i).filter((i) => !journal.size[i])
    const next = make("div", "next", missing.length ? `Still out there: ${clueFor(missing[journal.days % missing.length]).toLowerCase()}.` : "You've met every fish in the bay. They speak well of you.")
    const again = make("button", "go", "Fish another day")
    again.type = "button"
    const shown = performance.now()
    again.addEventListener("click", () => {
      // A hand still busy fishing shouldn't skip past the day's tally.
      if (performance.now() - shown < 600) return
      bestBefore = journal.bestDay
      newDay(g)
      closePanel()
      hudNow()
      tell(`Today, ${RIPPLES[g.wish].name} ${g.wish === 2 ? "counts" : "count"} double`, 2.4)
    })
    const book = make("button", "", "Journal")
    book.type = "button"
    book.addEventListener("click", openBook)
    const row = make("div", "row")
    row.append(again, book)
    card.append(make("h2", "", verdict(g.score)), make("div", "big", String(g.score)), make("div", "small", record ? "Your best day yet" : `Best day ${journal.bestDay}`), haul, next, row)
    openPanel(card, again)
    say.textContent = `The day is done. ${g.score} points from ${g.catches.length} fish.`
  }

  // ---- what happened in the bay

  function react(e: Event) {
    const x = toX(view, g.float.x)
    const y = toY(view, g.float.v)
    switch (e.type) {
      case "cast":
        sound.cast()
        break
      case "plop":
        sound.plop()
        throwBits(view, x, y, 7)
        if (e.quality === "perfect") tell("Right on it!", 1.2)
        break
      case "nibble":
        view.dip = 1
        sound.nibble()
        break
      case "bite":
        sound.bite()
        throwBits(view, x, y, 8)
        shout.textContent = ""
        shout.textContent = "Now!"
        break
      case "early":
        sound.sigh()
        tell(g.curious ? "Too soon. It's still there…" : "Too soon. It's gone")
        break
      case "missed":
        sound.sigh()
        tell("Too late. It let go")
        break
      case "hooked":
        sound.splash()
        throwBits(view, x, y, 14)
        tell("Got one!", 0.8)
        break
      case "tell":
        sound.tell()
        break
      case "leap":
      case "splash":
      case "dash":
        sound.splash()
        throwBits(view, x, y, 12)
        break
      case "bow":
        tell("Nicely done. It's tiring", 1.1)
        break
      case "snap":
        sound.snap()
        tell("The line snapped!")
        break
      case "slip":
        sound.sigh()
        tell("Too slack. It slipped off")
        break
      case "evening":
        tell("Evening. Different fish are about", 2.4)
        break
      case "lastLight":
        tell("Last light. Time for one more", 2.4)
        break
      case "caught": {
        const { fish, cm, isNew } = e.catch
        journal.size[fish] = Math.max(journal.size[fish], cm)
        journal.count[fish]++
        journal.bestDay = Math.max(journal.bestDay, g.score)
        store.save(journal)
        learned = true
        sound.caught(rarityOf(fish), isNew)
        throwBits(view, view.w / 2, view.h * 0.45, isNew ? 46 : 20, true)
        hudNow()
        showCatch(e.catch)
        break
      }
      case "over":
        journal.days++
        store.save(journal)
        sound.over()
        showDay()
        break
    }
  }

  // ---- the hand

  function release() {
    hand.pointer = -1
    hand.down = hand.key = hand.left = hand.right = false
    letGo(g)
  }

  const aimAt = (e: PointerEvent) => {
    const box = stage.getBoundingClientRect()
    // The frame may be drawn smaller than it is laid out.
    hand.aimX = fromX(view, ((e.clientX - box.left) * view.w) / (box.width || 1))
  }
  const life = new AbortController()
  const on = <K extends keyof HTMLElementEventMap>(node: HTMLElement, type: K, run: (e: HTMLElementEventMap[K]) => void) => node.addEventListener(type, run, { signal: life.signal })

  on(stage, "pointerdown", (e) => {
    if (hand.pointer !== -1 || e.button) return
    e.preventDefault()
    root.focus({ preventScroll: true })
    coarse = e.pointerType === "touch"
    root.classList.remove("keys")
    hand.pointer = e.pointerId
    hand.down = true
    try {
      stage.setPointerCapture(e.pointerId)
    } catch {
      // A pointer that is already gone can't be captured. Its "up" still arrives.
    }
    aimAt(e)
    sound.wake()
  })
  on(stage, "pointermove", (e) => {
    if (e.pointerId === hand.pointer || (hand.pointer === -1 && e.pointerType === "mouse")) aimAt(e)
  })
  on(stage, "pointerup", (e) => {
    if (e.pointerId !== hand.pointer) return
    hand.pointer = -1
    hand.down = false
  })
  on(stage, "pointercancel", (e) => {
    if (e.pointerId === hand.pointer) release()
  })
  on(root, "contextmenu", (e) => e.preventDefault())

  const key = (e: KeyboardEvent, down: boolean) => {
    if (e.key === "Escape" && down && !panel.hidden && panel.querySelector(".book")) {
      // Escape shuts the journal first. The next one is the frame's.
      e.preventDefault()
      e.stopPropagation()
      closeBook()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (!panel.hidden || e.target instanceof HTMLButtonElement) return
    if (e.key === " " || e.key === "Enter") {
      hand.key = down
      if (down) sound.wake()
    } else if (e.key === "ArrowLeft" || e.key === "a") hand.left = down
    else if (e.key === "ArrowRight" || e.key === "d") hand.right = down
    else if (e.key === "j" && down) openBook()
    else return
    if (down) {
      coarse = false
      root.classList.add("keys")
    }
    e.preventDefault()
  }
  on(root, "keydown", (e) => key(e, true))
  on(root, "keyup", (e) => key(e, false))
  on(root, "blur", () => {
    if (hand.key || hand.left || hand.right) release()
  })
  on(bookButton, "click", openBook)

  // ---- time

  function advance(dt: number) {
    owed += dt
    while (owed >= STEP) {
      owed -= STEP
      if (hand.left !== hand.right) hand.aimX = Math.min(g.half, Math.max(-g.half, hand.aimX + (hand.right ? 5 : -5) * STEP))
      step(g, { hold: hand.down || hand.key, aimX: hand.aimX })
      if (g.phase !== "show") catchVeil.hidden = true
      for (const e of g.events) react(e)
      if (!panel.hidden) owed = 0
    }
    if (g.fight && (hand.down || hand.key)) sound.reel(g.fight.tension, dt)
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    // A slow frame slows the game down a little. It never skips the bite.
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (panel.hidden) advance(dt)
    draw(c, view, g, dt)
    words(dt)
  }

  function start() {
    cancelAnimationFrame(frame)
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function fit() {
    const w = Math.max(1, el.clientWidth)
    const h = Math.max(1, root.clientHeight)
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    g.half = layout(view, w, h) - 0.25
    for (const s of g.signs) s.x = Math.min(g.half - 0.4, Math.max(0.4 - g.half, s.x))
    draw(c, view, g, 0)
  }
  const watch = new ResizeObserver(fit)
  watch.observe(el)

  hudNow()
  fit()
  start()
  root.focus({ preventScroll: true })
  // Kept where a test page can reach it. Nothing in the game reads it.
  if (host.seed !== undefined) Object.assign(root, { game: g, view })

  return {
    setPaused(next) {
      if (next === paused) return
      paused = next
      sound.pause(paused)
      if (paused) {
        cancelAnimationFrame(frame)
        release()
      } else start()
    },
    setSound: (next) => sound.set(next),
    destroy() {
      cancelAnimationFrame(frame)
      watch.disconnect()
      life.abort()
      sound.close()
      shadow.replaceChildren()
    },
  }
}
