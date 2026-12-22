/**
 * The sky as a still picture in CSS: behind the loading screen, and as the
 * whole view where the 3D world can't run or the visitor asked for less motion.
 * It shows one phase, picked once per page load (lib/sky-time.ts skyScript),
 * and nothing in it moves.
 *
 * Text can sit anywhere on it, so each picture brings its own ink:
 * `var(--sky-ink)` for titles and `var(--sky-ink-soft)` for the line under
 * them. A unit test holds both to 4.5:1 against every colour in the picture
 * (the stars are left out: they are specks, smaller than a full stop).
 */
import { SKY_ATTR, type Oklch, type Phase } from "@/lib/sky-time"

type Still = {
  /** Top to bottom, with where each colour sits in percent. The last ones are the sea. */
  stops: readonly (readonly [Oklch, number])[]
  /** The sun or its glow: where, how wide in percent of the picture, and its colour. */
  sun?: { x: number; y: number; w: number; h: number; color: Oklch; alpha: number }
  ink: Oklch
  soft: Oklch
}

export const STILLS: Record<Phase, Still> = {
  // The sky the loading screen has always had, unchanged.
  day: {
    stops: [
      [[0.68, 0.14, 245], 0],
      [[0.8, 0.09, 230], 48],
      [[0.93, 0.04, 210], 72],
      [[0.72, 0.12, 225], 100],
    ],
    sun: { x: 70, y: 12, w: 60, h: 40, color: [0.99, 0.03, 95], alpha: 0.9 },
    ink: [0.22, 0.04, 255],
    soft: [0.3, 0.05, 250],
  },
  dawn: {
    stops: [
      [[0.74, 0.09, 255], 0],
      [[0.83, 0.08, 350], 46],
      [[0.92, 0.07, 75], 72],
      [[0.74, 0.08, 230], 100],
    ],
    sun: { x: 62, y: 70, w: 55, h: 26, color: [0.97, 0.07, 85], alpha: 0.9 },
    ink: [0.22, 0.04, 285],
    soft: [0.32, 0.06, 300],
  },
  dusk: {
    stops: [
      [[0.27, 0.1, 280], 0],
      [[0.36, 0.13, 320], 46],
      [[0.5, 0.15, 25], 74],
      [[0.3, 0.08, 270], 100],
    ],
    sun: { x: 40, y: 74, w: 55, h: 22, color: [0.56, 0.15, 45], alpha: 0.9 },
    ink: [0.99, 0.01, 80],
    soft: [0.96, 0.03, 70],
  },
  night: {
    stops: [
      [[0.17, 0.05, 268], 0],
      [[0.25, 0.08, 266], 48],
      [[0.38, 0.09, 260], 72],
      [[0.24, 0.07, 258], 100],
    ],
    ink: [0.98, 0.01, 250],
    soft: [0.88, 0.04, 250],
  },
}

const css = ([l, c, h]: Oklch, alpha = 1) => `oklch(${l} ${c} ${h}${alpha < 1 ? ` / ${alpha}` : ""})`

/** A few dozen stars, drawn once as a background. They keep to the top 200 px, above where an upright phone puts its words. */
function starfield() {
  let seed = 9
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const dots = Array.from({ length: 34 }, () => {
    const r = 0.5 + next() ** 3 * 1.1
    return `<circle cx='${(next() * 400).toFixed(0)}' cy='${(next() * 200).toFixed(0)}' r='${r.toFixed(1)}' opacity='${(0.45 + next() * 0.5).toFixed(2)}'/>`
  }).join("")
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='200' fill='#e8f0ff'>${dots}</svg>`)}")`
}

function background(phase: Phase) {
  const { stops, sun } = STILLS[phase]
  const sky = `linear-gradient(180deg, ${stops.map(([c, at]) => `${css(c)} ${at}%`).join(", ")})`
  if (sun) return `radial-gradient(${sun.w}% ${sun.h}% at ${sun.x}% ${sun.y}%, ${css(sun.color, sun.alpha)}, transparent 70%), ${sky}`
  return `${starfield()} 0 0 / 400px 200px repeat-x, ${sky}`
}

/**
 * The whole stylesheet: day by default, the others when skyScript marked the
 * page. Give `.still-sky` to whatever should show the picture. The inks sit on
 * <html>, so words beside the picture can use them as well as words inside it.
 */
export function stillSkyCss() {
  const rule = (phase: Phase) => {
    const { ink, soft } = STILLS[phase]
    const page = phase === "day" ? "html" : `html[${SKY_ATTR}="${phase}"]`
    return `${page}{--sky-ink:${css(ink)};--sky-ink-soft:${css(soft)}}${page} .still-sky{background:${background(phase)}}`
  }
  return (["day", "dawn", "dusk", "night"] as const).map(rule).join("\n")
}
