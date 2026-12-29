import { BLACK_WIDE, isBlack, LOWEST, placeOf, whiteNote } from "./keys"
import type { Hole } from "./roll"
import { PAPER } from "./style"

/** How fast the paper runs, in pixels a second. */
export const SPEED = 92

export type View = {
  /** The white key at the left edge, and how wide a white key is. */
  first: number
  key: number
  /** Where the paper is. */
  now: number
  /** Up: what was played climbs away from the keys. Down: what comes next runs toward them. */
  way: "up" | "down"
  /** Lifted out of the way, 0 to 1, while the roll is turned over. */
  lifted: number
}

/**
 * Draws the roll as paper with real holes in it: the sky is an element behind this canvas, and it
 * shows wherever the paper is cut away.
 */
export function createPaper(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!
  let width = 0
  let height = 0

  function slot(x: number, y: number, w: number, h: number) {
    g.beginPath()
    g.roundRect(x - w / 2, y, w, Math.max(h, 4), Math.min(w / 2, h / 2, 9))
  }

  return {
    resize(w: number, h: number) {
      const sharp = Math.min(2, window.devicePixelRatio || 1)
      width = w
      height = h
      canvas.width = Math.max(1, Math.round(w * sharp))
      canvas.height = Math.max(1, Math.round(h * sharp))
      g.setTransform(sharp, 0, 0, sharp, 0, 0)
    },
    /** `todo` is true for a hole that is only marked, and still has to be made. */
    draw(holes: readonly Hole[], { first, key, now, way, lifted }: View, todo: (hole: Hole) => boolean) {
      g.clearRect(0, 0, width, height)
      const bottom = height - 6 - lifted * (height + 40)
      g.fillStyle = PAPER.ivory
      g.fillRect(0, 0, width, bottom + 40)

      for (let i = Math.floor(first); i <= first + width / key + 1; i++) {
        g.fillStyle = (whiteNote(i) - LOWEST) % 12 ? PAPER.lane : PAPER.octave
        g.fillRect((i - first) * key - 0.75, 0, 1.5, bottom + 40)
      }
      // The row of small holes that pulls the paper along.
      const slip = ((way === "up" ? -now : now) * SPEED) % 22
      g.globalCompositeOperation = "destination-out"
      for (let y = slip - 22; y < bottom + 40; y += 22)
        for (const x of [6, width - 6]) {
          g.beginPath()
          g.arc(x, y + 11, 2.2, 0, 7)
          g.fill()
        }

      const cut: [Hole, number, number, number, number][] = []
      for (const hole of holes) {
        const near = way === "up" ? now - hole.at - hole.long : hole.at - now
        const h = hole.long * SPEED - 3
        const y = bottom - near * SPEED - h
        if (y > height || y + h < 0) continue
        const x = (placeOf(hole.note) - first) * key
        const w = Math.min(isBlack(hole.note) ? 26 : 38, key * (isBlack(hole.note) ? BLACK_WIDE * 0.75 : 0.62))
        if (x < -w || x > width + w) continue
        cut.push([hole, x, y, w, Math.max(5, h)])
      }
      for (const [hole, x, y, w, h] of cut) {
        if (todo(hole)) continue
        slot(x, y, w, h)
        g.fill()
      }
      g.globalCompositeOperation = "source-over"
      for (const [hole, x, y, w, h] of cut) {
        slot(x, y, w, h)
        if (todo(hole)) {
          g.fillStyle = "#fff3c9"
          g.fill()
          g.setLineDash([6, 5])
          g.lineWidth = 2.5
          g.strokeStyle = "#7b8598"
          g.stroke()
          g.setLineDash([])
        } else {
          // The cut edge throws a little shade on the sky behind it.
          g.save()
          g.clip()
          g.lineWidth = 6
          g.strokeStyle = "rgba(27,42,68,.34)"
          g.beginPath()
          g.roundRect(x - w / 2 - 2, y - 1, w + 4, h + 8, Math.min(w / 2, 9))
          g.stroke()
          g.restore()
        }
      }
      if (lifted > 0) {
        g.fillStyle = "rgba(27,42,68,.2)"
        g.fillRect(0, bottom + 40, width, 4)
      }
    },
  }
}

type Dot = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; colour: string; age: number }
const COLOURS = [PAPER.ivory, PAPER.ivory, "#3fd6e3", "#ffd84a", "#ff8a3d", "#2f8ff0"]

/** What the punch cuts out: small dots of paper that flutter down over the keys. */
export function createDots(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!
  let dots: Dot[] = []
  let width = 0
  let height = 0
  return {
    resize(w: number, h: number) {
      width = w
      height = h
      canvas.width = Math.round(w)
      canvas.height = Math.round(h)
    },
    burst(x: number, y: number) {
      for (let i = 0; i < 4 && dots.length < 90; i++)
        dots.push({ x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 90, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 12, colour: COLOURS[Math.floor(Math.random() * COLOURS.length)], age: 0 })
    },
    get busy() {
      return dots.length > 0
    },
    step(seconds: number) {
      if (!dots.length) return
      g.clearRect(0, 0, width, height)
      dots = dots.filter((d) => (d.age += seconds) < 1.7 && d.y < height + 8)
      for (const d of dots) {
        d.vy += (260 - d.vy * 1.9) * seconds
        d.vx += Math.sin(d.age * 9 + d.turn) * 160 * seconds
        d.x += d.vx * seconds
        d.y += d.vy * seconds
        g.globalAlpha = Math.min(1, (1.7 - d.age) * 3)
        g.fillStyle = d.colour
        g.beginPath()
        g.ellipse(d.x, d.y, 5, 1.4 + 3 * Math.abs(Math.sin(d.turn + d.age * d.spin)), d.turn, 0, 7)
        g.fill()
        g.lineWidth = 0.7
        g.strokeStyle = "rgba(27,42,68,.25)"
        g.stroke()
      }
      g.globalAlpha = 1
    },
  }
}
