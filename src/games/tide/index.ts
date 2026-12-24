import { createScene } from "./draw"
import type { ArcadeHandle, ArcadeHost } from "@/arcade/contract"
import { ICONS, PAUSE, SHELL } from "./icons"
import { HIGH_WATER, STEP, UPGRADES, pearlsNeeded } from "./rules"
import { laneAt } from "./scenery"
import { aim, choose, multiplier, newGame, startWave, step, undertow, type Game, type TideEvent } from "./sim"
import { createSound } from "./sound"
import { CSS } from "./style"

export const contract = 1

export const meta = {
  id: "tide",
  title: "Hold the Tide",
  controls: "Drag, or use the arrow keys, to change lane. Tap Undertow, or press Space, to pull the sea back.",
}

/** Seconds a held arrow key waits before it repeats, and between repeats. */
const HOLD_WAIT = 0.19
const HOLD_EVERY = 0.085

/** A panel ignores presses for this long, so a last-second Space doesn't pick a card. */
const SETTLE = 350

type Best = { score: number; wave: number }

const isBest = (v: unknown): v is Best =>
  typeof v === "object" && v !== null && Number.isFinite((v as Best).score) && Number.isFinite((v as Best).wave)

export function mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle {
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  root.innerHTML = `<style>${CSS}</style>
<div class="stage${host.reducedMotion ? "" : " motion"}" tabindex="0" role="application" aria-label="${meta.title}. ${meta.controls}">
  <canvas aria-hidden="true"></canvas>
  <div class="bar" hidden>
    <div class="tag"><span class="score">0</span><span class="times" hidden></span></div>
    <div class="tag wave"></div>
    <button class="tag pause" type="button" aria-label="Pause">${PAUSE}</button>
  </div>
  <div class="hint" hidden></div>
  <div class="dock" hidden><button class="tow" type="button" aria-disabled="true"><i></i><span>${SHELL}<em style="font-style:normal"></em></span></button></div>
  <div class="veil"></div>
  <div class="live" aria-live="polite"></div>
</div>`
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const stage = find(".stage")
  const bar = find(".bar")
  const dock = find(".dock")
  const hint = find(".hint")
  const veil = find(".veil")
  const live = find(".live")
  const tow = find<HTMLButtonElement>(".tow")
  const scoreText = find(".score")
  const timesText = find(".times")
  const waveText = find(".wave")
  const towText = find("em")

  const scene = createScene(find<HTMLCanvasElement>("canvas"), host.reducedMotion)
  const sound = createSound()
  const bestKey = `${host.storagePrefix}best`
  let rounds = 0
  const freshSeed = () => (host.seed === undefined ? Math.floor(Math.random() * 2 ** 31) : host.seed + rounds)

  let game: Game = newGame(freshSeed())
  let frame = 0
  let last = 0
  let spare = 0
  let hidden = false
  let stopped = false
  let panelIn = 0
  let hintLeft = 0
  let held = 0
  let heldFor = 0
  let touch = false
  let openedAt = 0
  const told = new Set<string>()

  function readBest(): Best | null {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(bestKey) ?? "null")
      return isBest(value) ? value : null
    } catch {
      return null
    }
  }

  function saveBest(best: Best) {
    try {
      localStorage.setItem(bestKey, JSON.stringify(best))
    } catch {
      // Private windows may refuse. The round still counts, just not next time.
    }
  }

  const say = (text: string) => (live.textContent = text)

  function tell(text: string, seconds = 3.4) {
    hint.textContent = text
    hint.hidden = false
    hintLeft = seconds
    say(text)
  }

  function tellOnce(id: string, text: string) {
    if (told.has(id)) return
    told.add(id)
    tell(text, 4.2)
  }

  function openPanel(html: string, focus: string) {
    veil.innerHTML = `<div class="sheet">${html}</div>`
    veil.hidden = false
    hint.hidden = true
    held = 0
    openedAt = performance.now()
    veil.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
  }

  function closePanel() {
    veil.hidden = true
    veil.innerHTML = ""
    stage.focus({ preventScroll: true })
  }

  function showTitle() {
    const best = readBest()
    openPanel(
      `<h2>${meta.title}</h2>
<p>Paper creatures ride in on the waves. Keep them off your sandcastles.</p>
<p class="quiet">When the sea goes out they're stranded, and worth double.</p>
<button class="go" type="button" data-do="start">Start</button>
${best ? `<p class="quiet">Your best: ${best.score.toLocaleString("en-US")}, wave ${best.wave}</p>` : ""}`,
      ".go",
    )
  }

  function start() {
    if (rounds > 0 || game.status !== "ready") game = newGame(freshSeed())
    rounds += 1
    scene.clear()
    startWave(game)
    bar.hidden = dock.hidden = false
    closePanel()
    tellOnce("move", touch ? "Drag to change lane" : "Arrow keys or mouse to change lane")
  }

  function showCards() {
    openPanel(
      `<h2>${game.wave === 5 ? "You held the shore!" : `Wave ${game.wave} held`}</h2>
<p class="quiet">${game.wave === 5 ? "The sea isn't finished. Pick one and see how far you get." : "Pick one before the tide turns."}</p>
<div class="cards">${game.offer
        .map((id) => `<button class="card" type="button" data-pick="${id}">${ICONS[id]}<b>${UPGRADES[id].title}</b><span>${UPGRADES[id].line}</span></button>`)
        .join("")}</div>`,
      ".card",
    )
    say(`Wave ${game.wave} held. Score ${game.score}. Pick one of three.`)
  }

  function showOver() {
    const before = readBest()
    const record = !before || game.score > before.score
    if (record) saveBest({ score: game.score, wave: game.wave })
    openPanel(
      `<h2>The sea got in</h2>
<p class="big">${game.score.toLocaleString("en-US")}</p>
<p class="quiet">${record ? (before ? `New best! It was ${before.score.toLocaleString("en-US")}.` : "Your first score to beat.") : `Your best is ${before.score.toLocaleString("en-US")}.`} You reached wave ${game.wave}.</p>
<button class="go" type="button" data-do="start">Play again</button>`,
      ".go",
    )
    bar.hidden = dock.hidden = true
    say(`The sea got in. Score ${game.score}, wave ${game.wave}.${record ? " New best." : ""}`)
  }

  const waiting = () => !veil.hidden

  function pause() {
    if (game.status !== "play" || waiting()) return
    openPanel(`<h2>Paused</h2><p>The tide will wait.</p><button class="go" type="button" data-do="resume">Carry on</button>`, ".go")
  }

  const pullBack = () => undertow(game)

  function hear(e: TideEvent) {
    sound.play(e)
    scene.note(e, game)
    if (e.type === "wave" && e.wave > 1) tell(e.wave % 5 === 0 ? `Wave ${e.wave}. Something big is coming` : `Wave ${e.wave}`, 1.8)
    else if (e.type === "tide" && e.phase === "ebb" && game.creatures.length) tellOnce("ebb", "Tide's going out. Stranded ones score double!")
    else if (e.type === "tide" && e.phase === "flood" && told.has("ebb")) tellOnce("flood", "Here it comes again. Guard the front!")
    else if (e.type === "tink") tellOnce("turtle", "Pebbles bounce off a turtle until it's stranded")
    else if (e.type === "charged") tellOnce("tow", touch ? "Tap Undertow to pull the sea back!" : "Press Space to pull the sea back!")
    else if (e.type === "bite" && e.left === 0) tell("One lane is bare. Guard it!", 2.4)
    else if (e.type === "clear") panelIn = 0.25
    else if (e.type === "breach") panelIn = 1.5
  }

  /** Only touches the page when a value has changed. */
  const shown = { score: -1, times: -1, wave: -1, pearls: -1, need: -1 }
  function updateBar() {
    if (shown.score !== game.score) scoreText.textContent = (shown.score = game.score).toLocaleString("en-US")
    const times = multiplier(game.chain)
    if (shown.times !== times) {
      shown.times = times
      timesText.hidden = times === 1
      timesText.textContent = `×${times}`
    }
    if (shown.wave !== game.wave) waveText.textContent = `Wave ${(shown.wave = game.wave)}`
    const need = pearlsNeeded(game.levels)
    if (shown.pearls !== game.pearls || shown.need !== need) {
      shown.pearls = game.pearls
      shown.need = need
      const ready = game.pearls >= need
      tow.style.setProperty("--full", String(game.pearls / need))
      tow.setAttribute("aria-disabled", String(!ready))
      towText.textContent = ready ? "Undertow!" : `${game.pearls} of ${need} pearls`
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    // After a stall, carry on from here and don't fast-forward.
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now
    const frozen = waiting() && game.status === "play"
    if (held && !frozen) {
      heldFor += dt
      if (heldFor > HOLD_WAIT) {
        heldFor -= HOLD_EVERY
        aim(game, game.lane + held)
      }
    }
    if (!frozen) {
      for (spare += dt; spare >= STEP; spare -= STEP) step(game, STEP)
      for (const e of game.events) hear(e)
      game.events.length = 0
      if (panelIn > 0 && (panelIn -= dt) <= 0) {
        if (game.status === "cards") showCards()
        else if (game.status === "over") showOver()
      }
      if (hintLeft > 0 && (hintLeft -= dt) <= 0) hint.hidden = true
      sound.sea(Math.min(1, game.water.line / HIGH_WATER))
    }
    scene.render(game, frozen ? 0 : dt)
    updateBar()
  }

  function run() {
    cancelAnimationFrame(frame)
    if (hidden || stopped) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const gone = new AbortController()
  const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, act: (e: HTMLElementEventMap[K]) => void) =>
    target.addEventListener(type, act, { signal: gone.signal })

  function aimAt(e: PointerEvent) {
    if (game.status !== "play" || waiting()) return
    const box = stage.getBoundingClientRect()
    // The site may scale the frame, so measure against what is on screen.
    aim(game, laneAt(scene.view, ((e.clientX - box.left) * scene.view.w) / box.width))
  }

  on(stage, "pointerdown", (e) => {
    touch = e.pointerType !== "mouse"
    if ((e.target as Element).closest("button")) return
    aimAt(e)
  })
  on(stage, "pointermove", (e) => {
    if (e.pointerType === "mouse" || e.buttons) aimAt(e)
  })
  on(tow, "pointerdown", (e) => {
    // On the press, not the release: timing is the point of it.
    if (e.button === 0) pullBack()
  })
  on(stage, "click", (e) => {
    const button = (e.target as Element).closest<HTMLElement>("button")
    if (!button) return
    if (button === tow) return void (e.detail === 0 && pullBack())
    if (button.classList.contains("pause")) return pause()
    if (performance.now() - openedAt < SETTLE && button.dataset.do !== "resume") return
    if (button.dataset.do === "start") return start()
    if (button.dataset.do === "resume") return closePanel()
    const pick = game.offer.find((id) => id === button.dataset.pick)
    if (pick && choose(game, pick)) closePanel()
  })
  on(stage, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const way = key === "ArrowLeft" || key === "a" ? -1 : key === "ArrowRight" || key === "d" ? 1 : 0
    if (waiting()) {
      const buttons = [...veil.querySelectorAll<HTMLElement>("button")]
      const number = Number(key)
      if (number >= 1 && number <= buttons.length && buttons.length > 1) buttons[number - 1].click()
      const along = way || (key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0)
      if (!along) return
      const at = buttons.indexOf(root.activeElement as HTMLElement)
      buttons[(at + along + buttons.length) % buttons.length]?.focus()
      e.preventDefault()
      return
    }
    if (way) {
      if (!e.repeat) {
        touch = false
        held = way
        heldFor = 0
        aim(game, game.lane + way)
      }
      e.preventDefault()
    } else if ((key === " " || key === "ArrowUp" || key === "w") && root.activeElement === stage) {
      if (!e.repeat) pullBack()
      e.preventDefault()
    } else if (key === "p" && !e.repeat) pause()
  })
  on(stage, "keyup", (e) => {
    const key = e.key.toLowerCase()
    const way = key === "arrowleft" || key === "a" ? -1 : key === "arrowright" || key === "d" ? 1 : 0
    if (way && way === held) held = 0
  })
  on(stage, "focusout", () => (held = 0))

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = stage
    if (w && h) scene.resize(w, h)
  }
  const watcher = new ResizeObserver(fit)
  watcher.observe(el)
  fit()
  showTitle()
  sound.set(host.sound)
  run()

  return {
    setPaused(paused) {
      if (stopped || paused === hidden) return
      hidden = paused
      sound.hold(paused)
      // Coming back mid-wave needs a tap, so nobody loses a lane they couldn't see.
      if (paused) pause()
      run()
    },
    setSound: (next) => {
      if (!stopped) sound.set(next)
    },
    destroy() {
      if (stopped) return
      stopped = true
      cancelAnimationFrame(frame)
      watcher.disconnect()
      gone.abort()
      sound.stop()
      root.innerHTML = ""
    },
  }
}

