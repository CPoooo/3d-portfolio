import { GOLD } from "./art"
import { PALETTE as P } from "@/components/world/palette"
import { botInput } from "./bot"
import { type Ghost, type Recorder, capture, finishGhost, ghostAt, ghostTimeAt, record } from "./ghost"
import { keyFor, keyInput, lift, press, slide, thumb, thumbInput } from "./input"
import { lerp, wrap } from "./math"
import { clock, openSaves } from "./saves"
import { type Shown, createScene } from "./scene"
import { DT, GOLD_FROM, type Input, LAPS, type Race, createRace, step } from "./sim"
import { createSound } from "./sound"
import { CSS } from "./style"
import { SPECS, type Track, buildTrack } from "./tracks"
import { createUi } from "./ui"

/** Cornerfold: a paper kart sprint. Follows version 1 of the arcade contract (docs/specs/21-arcade.md). */

export const contract = 1
export const meta = {
  id: "cornerfold",
  title: "Cornerfold",
  controls: "Slide your thumb to steer and further to drift, or use the arrow keys and Space. Let go on gold.",
} as const

export type Host = { sound: boolean; reducedMotion: boolean; storagePrefix: string; seed?: number; exit(): void }
export type Handle = { setPaused(paused: boolean): void; setSound(on: boolean): void; destroy(): void }

/** The race never jumps ahead by more than this after a slow frame. */
const LONGEST_FRAME = 0.1
/** The kart rolls on for this long before the results appear. */
const ROLL_OUT = 1.3
const NO_INPUT: Input = { steer: 0, drift: false }

export function mount(el: HTMLElement, host: Host): Handle {
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = CSS
  const game = document.createElement("div")
  game.className = host.reducedMotion ? "game still" : "game"
  game.tabIndex = -1
  const canvas = document.createElement("canvas")
  canvas.setAttribute("role", "img")
  canvas.setAttribute("aria-label", "A paper kart on an island track")
  game.append(canvas)
  root.append(style, game)

  const tracks = SPECS.map(buildTrack)
  const saves = openSaves(host.storagePrefix)
  const sound = createSound(host.sound)
  const scene = createScene(canvas, host.reducedMotion)
  /** Your own choice wins. Until you make one, reduced motion gets the camera that never moves. */
  const camera = () => saves.camera() ?? (host.reducedMotion ? "whole" : "follow")

  type Screen = "menu" | "race" | "panel" | "results"
  let screen: Screen = "menu"
  let track = tracks.find((t) => t.id === saves.lastTrack()) ?? tracks[0]
  let race: Race = createRace(track)
  let shown = pose(race)
  let earlier = shown
  let ghost: Ghost | null = null
  let before: number | null = null
  let tape: Recorder = record()
  let spare = 0
  let rolled = 0
  let last = 0
  let frame = 0
  let hostPaused = false
  /** Counts down a short "ready" after a pause, so nobody is thrown into a bend. */
  let ready = 0
  let learnt = false
  let usesKeys = !matchMedia("(pointer: coarse)").matches
  const finger = thumb()
  let fingerId: number | null = null
  const held = new Set<string>()

  function pose(r: Race): Shown {
    const k = r.kart
    return { x: k.x, y: k.y, z: k.z, dir: k.dir, nose: k.dir + k.slip, roll: -k.slip * 0.14, tip: k.z > 0 ? k.vz * 0.02 : k.boost > 0 ? 0.07 : 0, steer: k.steer }
  }
  function between(a: Shown, b: Shown, t: number): Shown {
    const mix = (k: "x" | "y" | "z" | "roll" | "tip" | "steer") => lerp(a[k], b[k], t)
    const turn = (k: "dir" | "nose") => a[k] + wrap(b[k] - a[k]) * t
    return { x: mix("x"), y: mix("y"), z: mix("z"), roll: mix("roll"), tip: mix("tip"), steer: mix("steer"), dir: turn("dir"), nose: turn("nose") }
  }

  const how = () => (usesKeys ? "Arrows steer. Hold Space to drift, let go on gold." : "Slide to steer, further to drift. Let go on gold.")

  function freshRace(next: Track) {
    if (next !== track) {
      track = next
      scene.setTrack(track)
    }
    race = createRace(track)
    shown = earlier = pose(race)
    spare = rolled = ready = 0
    tape = record()
    scene.settle(race.kart.dir)
  }

  function start(next: Track) {
    sound.hush(false)
    saves.setLastTrack(next.id)
    freshRace(next)
    ghost = saves.best(track)
    before = ghost?.time ?? null
    screen = "race"
    lift(finger)
    held.clear()
    ui.race()
    ui.big("3")
    openingHint()
    ui.say(`${track.name}. ${LAPS} laps.`)
    game.focus({ preventScroll: true })
  }

  const openingHint = () => ui.hint(usesKeys ? "<b>Arrows</b> steer. Hold <b>Space</b> to drift." : "<b>Slide</b> to steer. Slide <b>further</b> to drift.")

  function openMenu(focus: boolean) {
    // The menu sits over a kart that drives itself.
    screen = "menu"
    sound.hush(false)
    freshRace(track)
    for (let i = 0; i < 260; i++) step(race, botInput(race))
    shown = earlier = pose(race)
    scene.settle(race.kart.dir)
    ghost = null
    ui.menu(how(), focus)
  }

  function openPause(focus = true) {
    if (screen !== "race" || race.phase === "done") return
    screen = "panel"
    lift(finger)
    held.clear()
    sound.hush(true)
    ui.paused(focus)
  }

  const ui = createUi(tracks, saves, camera, {
    start,
    again: () => start(track),
    menu: () => openMenu(true),
    pause: () => openPause(),
    next: () => start(tracks[(tracks.indexOf(track) + 1) % tracks.length]),
    resume() {
      sound.hush(false)
      screen = "race"
      ready = race.phase === "racing" ? 0.9 : 0
      if (race.phase === "countdown") openingHint()
      ui.race()
      game.focus({ preventScroll: true })
    },
    swapCamera() {
      saves.setCamera(camera() === "whole" ? "follow" : "whole")
      applyCamera()
      if (screen === "menu") ui.menu(how(), false)
      else ui.paused(false)
      const buttons = root.querySelectorAll<HTMLButtonElement>(".wrap button")
      buttons[buttons.length - 1]?.focus({ preventScroll: true })
    },
  })
  // While you race, the menu's demo and the race use the camera you picked.
  const applyCamera = () => scene.setWhole(camera() === "whole")
  game.append(...ui.nodes)

  function finish() {
    screen = "results"
    const best = Math.min(...race.laps)
    ui.results({ track, laps: race.laps, total: race.laps.reduce((a, b) => a + b, 0), crisp: race.crisp, best, before })
  }

  function react() {
    for (const e of race.events) {
      if (e.type === "tick") {
        ui.big(String(e.left))
        sound.tick()
      } else if (e.type === "go") {
        ui.big("Go!")
        sound.go()
      } else if (e.type === "gold") sound.gold()
      else if (e.type === "fold") {
        if (e.fold === "crisp") {
          learnt = true
          scene.pop(e.streak > 1 ? `Crisp ×${e.streak}` : "Crisp!", P.accent)
          scene.burst(shown, 12, [GOLD, P.white, P.accent], 7)
        } else if (e.fold === "crumpled") {
          scene.pop("Crumpled", P.mesaDark)
          scene.burst(shown, 8, [P.rock, P.white], 4)
        } else if (race.kart.boost > 0) scene.pop("Soft", P.visor)
        sound.fold(e.fold, e.streak)
      } else if (e.type === "wall") {
        scene.bump(e.hard)
        sound.wall(e.hard)
        scene.burst(shown, 5, [P.white, P.accent], 4)
      } else if (e.type === "jump") sound.jump()
      else if (e.type === "land") {
        sound.land()
        scene.burst(shown, 10, [P.white, P.seaShallow], 5)
      } else if (e.type === "lap") onLap(e.lap, e.time)
      else if (e.type === "finish") {
        sound.finish()
        ui.hint("")
        ui.big("Finish!")
        scene.burst(shown, 40, [GOLD, P.accent, P.white, P.skyTop, P.leaf], 11)
      }
    }
  }

  function onLap(lap: number, time: number) {
    const beaten = ghost !== null && time < ghost.time
    const best = ghost === null || beaten
    if (best) {
      // From here on you race the lap you have just driven, and it's safe even if you stop now.
      ghost = finishGhost(tape, track, time)
      saves.setBest(track, ghost)
    }
    tape = record()
    sound.lap(beaten)
    if (lap < LAPS) scene.pop(clock(time), best ? P.accent : P.visor)
    ui.say(`Lap ${lap}, ${clock(time)} seconds${beaten ? ", your best" : ""}.`)
  }

  function hints() {
    const k = race.kart
    if (race.phase === "countdown") return
    if (race.clock > 0.7) ui.big("")
    if (learnt || before !== null) return ui.hint(race.clock < 2.5 ? "Let go of a drift on <b>gold</b>" : "")
    if (k.drift) return ui.hint(k.held < GOLD_FROM ? "Hold it until <b>gold</b>" : "<b>Now, let go!</b>")
    if (race.clock > 14) ui.hint("")
  }

  function advance(dt: number) {
    const racing = screen === "race"
    if (ready > 0) {
      ready -= dt
      ui.big(ready > 0 ? "Ready" : "")
      if (ready > 0) return
    }
    spare += dt
    while (spare >= DT) {
      spare -= DT
      earlier = shown
      const driving = racing && race.phase !== "done"
      const input = driving ? (finger.down ? thumbInput(finger) : keyInput(held)) : race.phase === "countdown" ? NO_INPUT : botInput(race)
      const lapping = race.phase === "racing"
      step(race, input)
      shown = pose(race)
      if (!racing) {
        // The kart behind the menu never finishes.
        if (screen === "menu" && race.phase === "done") freshRace(track)
        continue
      }
      react()
      if (lapping && race.phase === "racing") capture(tape, race)
    }
    if (racing && race.phase === "done") {
      rolled += dt
      if (rolled > ROLL_OUT) finish()
    }
  }

  function render(dt: number) {
    const racing = screen === "race" || screen === "panel"
    const lapTime = race.clock - race.lapStart
    if (screen === "race" && race.phase !== "done") {
      ui.hud(Math.min(race.laps.length + 1, LAPS), LAPS, lapTime)
      const along = race.travelled - race.laps.length * track.length
      ui.gap(ghost && race.phase === "racing" && along > 12 ? lapTime - ghostTimeAt(ghost, along) : null)
      hints()
    }
    const follow = racing && ghost && race.phase === "racing" && lapTime < ghost.time ? ghostAt(ghost, lapTime) : null
    scene.draw({
      me: between(earlier, shown, spare / DT),
      kart: race.kart,
      ghost: follow && { ...follow, roll: 0, tip: 0, steer: 0 },
      thumb: finger,
      dt,
      controls: screen === "race",
    })
  }

  // Sharp first, then fewer pixels if this device can't keep up.
  const sharp = Math.min(devicePixelRatio || 1, 2)
  let pixels = sharp
  let slow = 0
  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const gap = last ? (now - last) / 1000 : 0
    last = now
    const dt = Math.min(gap, LONGEST_FRAME)
    // Keys only reach the game while it has the focus, so losing it to the page around us pauses the race.
    if (screen === "race" && usesKeys && !root.activeElement && document.hasFocus()) openPause(false)
    const moving = screen === "race" || (screen === "menu" && !host.reducedMotion)
    if (moving) advance(dt)
    render(moving ? dt : 0)
    if (screen === "race") sound.run(race.kart.speed, race.kart.drift ? Math.min(race.kart.held, 1) : 0, race.kart.boost > 0)
    // A phone saving its battery runs at a steady 30 a second whatever we draw, so only worse than that costs more sharpness.
    const late = pixels === sharp ? 0.024 : 0.04
    slow = gap > late && gap < 0.3 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 45 && pixels > 1) {
      pixels = Math.max(1, pixels - 0.5)
      slow = 0
      fit()
    }
  }
  function run() {
    cancelAnimationFrame(frame)
    last = 0
    frame = requestAnimationFrame(tick)
  }

  function fit() {
    const box = el.getBoundingClientRect()
    scene.resize(box.width, box.height, pixels)
    if (hostPaused) render(0)
  }
  const watcher = new ResizeObserver(fit)

  game.addEventListener("pointerdown", (e) => {
    sound.wake()
    if (e.target !== canvas || screen !== "race" || fingerId !== null) return
    usesKeys = false
    fingerId = e.pointerId
    canvas.setPointerCapture(e.pointerId)
    press(finger, e.clientX - canvas.getBoundingClientRect().left)
    e.preventDefault()
    game.focus({ preventScroll: true })
  })
  game.addEventListener("pointermove", (e) => {
    if (e.pointerId === fingerId) slide(finger, e.clientX - canvas.getBoundingClientRect().left)
  })
  const up = (e: PointerEvent) => {
    if (e.pointerId !== fingerId) return
    fingerId = null
    lift(finger)
  }
  game.addEventListener("pointerup", up)
  game.addEventListener("pointercancel", up)
  game.addEventListener("contextmenu", (e) => e.preventDefault())
  game.addEventListener("keydown", (e) => {
    sound.wake()
    // A key still held from the race must not press a button that has just appeared.
    if (e.repeat && screen !== "race" && (e.code === "Space" || e.code === "Enter")) e.preventDefault()
    if (screen !== "race" || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === "KeyP") return openPause()
    if (e.code === "KeyR") return start(track)
    if (!keyFor(e.code) || (e.target instanceof HTMLButtonElement && e.code === "Space")) return
    usesKeys = true
    held.add(e.code)
    e.preventDefault()
  })
  game.addEventListener("keyup", (e) => held.delete(e.code))
  game.addEventListener("focusout", () => held.clear())

  scene.setFont(getComputedStyle(game).fontFamily)
  scene.setTrack(track)
  applyCamera()
  fit()
  openMenu(false)
  watcher.observe(el)
  run()

  let gone = false
  return {
    setPaused(paused) {
      if (gone || paused === hostPaused) return
      hostPaused = paused
      if (paused) {
        cancelAnimationFrame(frame)
        lift(finger)
        fingerId = null
        held.clear()
        sound.hush(true)
      } else {
        if (screen === "race" && race.phase === "racing") ready = 0.9
        sound.hush(screen === "panel")
        run()
      }
    },
    setSound(on) {
      if (!gone) sound.set(on)
    },
    destroy() {
      if (gone) return
      gone = true
      cancelAnimationFrame(frame)
      watcher.disconnect()
      sound.close()
      // Every other listener is on this element, so it goes with it.
      root.replaceChildren()
    },
  }
}
