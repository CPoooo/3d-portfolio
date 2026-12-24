/**
 * Crossing between the world and the website (spec 33): three sheets of cut
 * paper slide over the page, the other page opens behind them, and they slide
 * on and away. Plain DOM, because it has to outlive the page it starts on.
 */
import { PALETTE } from "@/components/world/palette"
import type { Mode } from "./mode"

/** Milliseconds for the sheets to cover, and to leave. Together under the 1.2 s a transition may take. */
const COVER = 420
const LEAVE = 420
/** Each sheet starts this long after the one before. */
const APART = 65
/** A page this slow is shown however far it has got. */
const PATIENCE = 4000

/** The last sheet has the colour of the sky on both sides. */
const SHEETS = [PALETTE.seaDeep, PALETTE.seaShallow, PALETTE.skyHorizon]
const BUMP = 60

/** Scallops along the front edge of a sheet, the way the paper island cuts its waves. */
const wave = `M0 24${`q${BUMP / 2} -36 ${BUMP} 0`.repeat(40)}V25H0Z`

let lift: (() => void) | null = null

/** Slide the paper over, then call `go`. Everything it adds is gone again after `arrived`. */
export function cross(to: Mode, go: () => void) {
  if (lift) return
  // To the website the sheets come from below, like a page being pushed up. To the world they go back down.
  const from = to === "lame" ? 1 : -1
  const box = document.createElement("div")
  box.setAttribute("aria-hidden", "true")
  box.dataset.testid = "crossing"
  box.style.cssText = "position:fixed;inset:0;z-index:200;overflow:hidden"
  const sheets = SHEETS.map((colour) => {
    const sheet = document.createElement("div")
    sheet.style.cssText = `position:absolute;inset:0;background:${colour};transform:translateY(${from * 110}%)`
    sheet.innerHTML = `<svg width="${BUMP * 40}" height="25" fill="${colour}" style="position:absolute;left:0;${from > 0 ? "bottom:calc(100% - 1px)" : "top:calc(100% - 1px);transform:scaleY(-1)"}"><path d="${wave}"/></svg>`
    return box.appendChild(sheet)
  })
  document.body.append(box)

  sheets.forEach((s, i) =>
    s.animate([{ transform: `translateY(${from * 110}%)` }, { transform: "none" }], { duration: COVER - APART * 2, delay: i * APART, easing: "cubic-bezier(0.3, 0.6, 0.3, 1)", fill: "forwards" })
  )
  let gone = false
  const leave = () => {
    if (gone) return
    gone = true
    clearTimeout(patience)
    go()
  }
  const covered = setTimeout(leave, COVER)
  // A tap says "get on with it".
  box.addEventListener("pointerdown", leave, { once: true })
  const patience = setTimeout(() => lift?.(), COVER + PATIENCE)

  lift = () => {
    lift = null
    clearTimeout(covered)
    clearTimeout(patience)
    box.style.pointerEvents = "none"
    // The two sheets behind have done their work.
    sheets[0].remove()
    sheets[1].remove()
    const away = sheets[2].animate([{ transform: "none" }, { transform: `translateY(${from * -110}%)` }], { duration: LEAVE, easing: "cubic-bezier(0.5, 0, 0.7, 0.4)", fill: "forwards" })
    away.finished.catch(() => {}).then(() => box.remove())
  }
}

/**
 * The other page is on screen: let the paper go. At once, because the world's
 * first frame can hold a slow phone up for a while, and an animation that has
 * already started carries on through that.
 */
export const arrived = () => lift?.()
