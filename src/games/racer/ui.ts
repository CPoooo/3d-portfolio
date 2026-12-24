import { PALETTE as P } from "@/components/world/palette"
import { type CameraChoice, type Saves, clock, medalFor, nextMedal } from "./saves"
import { outline } from "./scene"
import type { Medal, Track } from "./tracks"

/** The words and buttons over the picture. Real elements, so they work with a keyboard and a screen reader. */

type Child = Node | string | null
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...children: Child[]) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children.filter((c) => c !== null))
  return node
}
function button(className: string, press: () => void, ...children: Child[]) {
  const b = el("button", className, ...children)
  b.type = "button"
  b.addEventListener("click", press)
  return b
}

const BIOME_COLOUR = { meadow: P.grass, mesa: P.mesa, coast: P.sand }

function map(track: Track) {
  const { d, start } = outline(track, 76)
  const holder = el("span")
  holder.setAttribute("aria-hidden", "true")
  holder.innerHTML = `<svg viewBox="0 0 76 76"><rect width="76" height="76" fill="${BIOME_COLOUR[track.biome]}"/><path d="${d}" fill="none" stroke="${P.shade}" stroke-opacity=".2" stroke-width="8" transform="translate(1.5 2)"/><path d="${d}" fill="none" stroke="#fffdf6" stroke-width="8"/><path d="${d}" fill="none" stroke="${P.path}" stroke-width="5"/><circle cx="${start[0]}" cy="${start[1]}" r="4" fill="${P.accent}" stroke="#fff" stroke-width="1.5"/></svg>`
  return holder
}

const MEDAL: Record<Medal, string> = { gold: "Gold", silver: "Silver", bronze: "Bronze" }
function stamp(medal: Medal, whole = false) {
  const s = el("span", "stamp", whole ? MEDAL[medal] : MEDAL[medal][0])
  s.dataset.m = medal
  s.setAttribute("role", "img")
  s.setAttribute("aria-label", MEDAL[medal])
  return s
}

export type Result = { track: Track; laps: number[]; total: number; crisp: number; best: number; /** Best lap before this race. */ before: number | null }

export type Actions = {
  start(track: Track): void
  resume(): void
  again(): void
  menu(): void
  pause(): void
  next(): void
  swapCamera(): void
}

export function createUi(tracks: readonly Track[], saves: Saves, camera: () => CameraChoice, actions: Actions) {
  const lap = el("span")
  const time = el("span", "time")
  const gap = el("div", "paper gap")
  gap.hidden = true
  const pause = button("paper", actions.pause)
  pause.setAttribute("aria-label", "Pause")
  pause.innerHTML = `<svg width="18" height="18" aria-hidden="true"><path d="M3 1h4v16H3zM11 1h4v16h-4z" fill="currentColor"/></svg>`
  const hud = el("div", "hud", el("div", "paper", lap, time), gap, pause)
  const big = el("div", "big")
  big.setAttribute("aria-hidden", "true")
  const hint = el("div", "paper hint")
  const panel = el("div", "wrap")
  const live = el("div", "sr")
  live.setAttribute("aria-live", "polite")
  hud.hidden = big.hidden = hint.hidden = panel.hidden = true

  const setHint = (html: string) => {
    if (hint.dataset.now === html) return
    hint.dataset.now = html
    hint.hidden = !html
    hint.innerHTML = html
  }
  const show = (...children: HTMLElement[]) => {
    setHint("")
    big.hidden = true
    panel.replaceChildren(...children)
    panel.hidden = false
  }
  const cameraButton = () => button("paper go", actions.swapCamera, camera() === "whole" ? "View: whole track" : "View: behind the kart")

  return {
    nodes: [hud, big, hint, panel, live],

    menu(how: string, focus: boolean) {
      hud.hidden = true
      const list = tracks.map((track) => {
        const best = saves.best(track)?.time ?? null
        const medal = best === null ? null : medalFor(track, best)
        return button(
          "paper track",
          () => actions.start(track),
          map(track),
          el("span", "", el("strong", "", track.name), track.line),
          el("span", "best", medal ? stamp(medal) : null, best === null ? "" : ` ${clock(best)}`),
        )
      })
      show(el("div", "menu", el("h2", "", "Cornerfold"), el("p", "paper sub", how), el("div", "tracks", ...list), el("div", "row", cameraButton())))
      if (focus) (list.find((_, i) => tracks[i].id === saves.lastTrack()) ?? list[0]).focus({ preventScroll: true })
    },

    paused(focus: boolean) {
      const go = button("paper go main", actions.resume, "Keep going")
      show(el("div", "paper card", el("h3", "", "Paused"), el("div", "row", go, button("paper go", actions.again, "Start again"), button("paper go", actions.menu, "Tracks")), el("div", "row", cameraButton())))
      if (focus) go.focus({ preventScroll: true })
    },

    results(r: Result) {
      hud.hidden = true
      const record = r.before === null || r.best < r.before
      const medal = medalFor(r.track, r.best)
      const next = nextMedal(r.track, record ? r.best : Math.min(r.best, r.before ?? r.best))
      const again = button("paper go main", actions.again, "Race again")
      const lapList = el("ul", "laps", ...r.laps.map((t) => {
        const li = el("li", "", clock(t))
        if (t === r.best) li.dataset.best = ""
        return li
      }))
      const aim = next
        ? `${MEDAL[next]} is ${clock(r.track.medals[next])}. ${record ? "Your ghost is waiting." : `Your ghost still leads by ${clock(r.best - r.before!)}.`}`
        : record ? "Nothing left to beat but yourself." : `Your ghost still leads by ${clock(r.best - r.before!)}.`
      const folds = r.crisp === 0 ? "No crisp folds yet: let go of a drift on gold" : r.crisp === 1 ? "1 crisp fold" : `${r.crisp} crisp folds`
      show(
        el(
          "div", "paper card",
          medal ? stamp(medal, true) : null,
          el("h3", "", record ? (r.before === null ? "First lap on paper" : "New best lap") : "Best lap this race"),
          el("div", "best", clock(r.best)),
          lapList,
          el("p", "", `Race ${clock(r.total)}. ${folds}.`),
          el("p", "", aim),
          el("div", "row", again, button("paper go", actions.next, "Next track"), button("paper go", actions.menu, "Tracks")),
        ),
      )
      again.focus({ preventScroll: true })
      live.textContent = `Finished. Best lap ${clock(r.best)} seconds.${medal ? ` ${MEDAL[medal]}.` : ""}`
    },

    race() {
      panel.hidden = true
      hud.hidden = false
      gap.hidden = true
    },

    hud(lapNumber: number, laps: number, lapTime: number) {
      const text = `Lap ${lapNumber}/${laps}`
      if (lap.textContent !== text) lap.textContent = text
      time.textContent = clock(Math.max(0, lapTime))
    },

    /** Seconds behind your ghost. Negative is ahead. */
    gap(seconds: number | null) {
      gap.hidden = seconds === null
      if (seconds === null) return
      const ahead = seconds < 0
      gap.dataset.ahead = ahead ? "yes" : "no"
      gap.textContent = `${Math.abs(seconds).toFixed(1)} ${ahead ? "ahead" : "behind"}`
    },

    big(text: string) {
      big.hidden = !text
      big.textContent = text
    },

    hint: setHint,

    say(text: string) {
      live.textContent = text
    },
  }
}
export type Ui = ReturnType<typeof createUi>
