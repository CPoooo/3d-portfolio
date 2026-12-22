/**
 * Cut paper. Everything in the game is a stack of flat pieces, each with a pale cut
 * edge and a second flat shape for its shadow. No blur and no gradients.
 */

/** From src/components/world/palette.ts, so the bay belongs to the same island. */
export const INK = "#1b2a44"
export const SHADE = "#1f3350"
const WHITE = "#fbfbf8"
const ORANGE = "#ff8a3d"

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`

/**
 * One piece of a cutout. "cut" pieces have an edge and make up the outline, "flat"
 * pieces are glued on top, and a number draws the path as a line that thick.
 */
type Piece = readonly [path: string, colour: string, kind: "cut" | "flat" | number]
export type Cutout = readonly Piece[]

const eye = (x: number, y: number, r = 5): Piece[] => [
  [circle(x, y, r), WHITE, "flat"],
  [circle(x - r * 0.2, y, r * 0.55), INK, "flat"],
]

/** Fish face left and fit a box about 120 wide and 90 tall, centred on 0, 0. */
export const FISH_ART: readonly Cutout[] = [
  // Buttonfin
  [
    ["M30 0L56-20Q48 0 56 20Z", "#e2703d", "cut"],
    ["M-14-24Q4-46 24-22Z", "#e2703d", "cut"],
    [oval(-2, 0, 38, 29), "#f4ad73", "cut"],
    [circle(8, 1, 15), "#fff3dc", "flat"],
    [circle(8, 1, 11), "#f6c48f", "flat"],
    [circle(4, -3, 2.4) + circle(12, -3, 2.4) + circle(4, 5, 2.4) + circle(12, 5, 2.4), "#b44c2b", "flat"],
    ["M-33 10Q-28 15-22 12", INK, 2.5],
    ...eye(-24, -5, 6),
  ],
  // Sandloaf
  [
    ["M38 2L58-14L54 3L58 18Z", "#dcb878", "cut"],
    ["M-46 12Q-54-10-36-15Q-32-32-12-28Q4-38 20-28Q44-26 43-2Q46 18 34 23L-34 23Q-44 22-46 12Z", "#e9b264", "cut"],
    ["M-43 14Q-20 20 42 12Q42 20 34 23L-34 23Q-42 22-43 14Z", "#c98b3f", "flat"],
    ["M-14-20L-4-4M4-23L14-7M22-20L31-6", "#fbe3b4", 6],
    ["M-42 8Q-36 12-30 8", INK, 2.5],
    ...eye(-32, -3, 5),
  ],
  // Kettleback
  [
    ["M30-14C66-22 66 30 26 20", "#1f6f80", 9],
    ["M-20 8Q-46 4-50-26L-36-29Q-32-12-14-14Z", "#3fa9b5", "cut"],
    [circle(4, -42, 6), ORANGE, "cut"],
    ["M-18-27Q4-48 26-27Z", "#1f6f80", "cut"],
    [oval(4, 4, 35, 31), "#3fa9b5", "cut"],
    ["M-30 12Q4 22 38 12Q30 35 4 35Q-22 35-30 12Z", "#2f8f9d", "flat"],
    ["M-8 34L-14 42H-2ZM12 34L8 42H20Z", "#1f6f80", "flat"],
    [circle(16, 0, 3) + circle(25, -7, 3) + circle(26, 5, 3), "#bfeef0", "flat"],
    ["M-16-10L-4-6", INK, 3],
    ...eye(-10, 0, 6),
  ],
  // Pipsqueak
  [
    ["M22 0L48-16Q42 0 48 16Z", "#f2b632", "cut"],
    ["M-14-16L-16-38L-4-24L2-42L8-20Z", ORANGE, "cut"],
    ["M-34 0Q-24-24 2-22Q24-14 30 0Q24 14 2 22Q-24 24-34 0Z", "#ffd651", "cut"],
    [oval(-22, 9, 6, 8), "#b44c2b", "flat"],
    ["M6 2Q18 0 16 12Q8 12 6 2Z", "#f2b632", "flat"],
    ...eye(-12, -6, 9),
  ],
  // Clipper
  [
    ["M-4 14H42A14 14 0 0 0 42-14H-2A9 9 0 0 0-2 5H36", "#6f86a3", 5],
    ["M-56 0Q-44-18-18-15Q0-12 6 0Q0 12-18 15Q-44 18-56 0Z", "#c9d6e6", "cut"],
    ["M-22-14Q-14 0-22 14", "#6f86a3", 3],
    ["M-14-12Q-7 0-14 12", "#6f86a3", 3],
    ["M-50 5L-42 5", INK, 2.5],
    ...eye(-38, -4, 5),
  ],
  // Confettail
  [
    ["M10-4L46-40L54-32Z", "#ff6f91", "cut"],
    ["M10-2L58-20L60-9Z", "#ffd651", "cut"],
    ["M10 0L62 0L60 11Z", "#4cc6b0", "cut"],
    ["M10 2L56 20L49 29Z", "#5b9df0", "cut"],
    ["M8 4L38 38L28 42Z", ORANGE, "cut"],
    ["M-20-18L-6-40L8-18Z", "#ff6f91", "cut"],
    ["M-44 2Q-32-24-6-22Q18-16 20 0Q18 18-6 23Q-32 24-44 2Z", "#a884e8", "cut"],
    [circle(-4, -8, 3), "#ffd651", "flat"],
    [circle(6, 2, 3), "#4cc6b0", "flat"],
    [circle(-8, 10, 3), "#ff6f91", "flat"],
    ["M-37 8Q-30 13-24 8", INK, 2.5],
    ...eye(-24, -4, 6),
  ],
  // Slipper
  [
    ["M36 2L58-12L52 5L58 20Z", "#a93b4c", "cut"],
    ["M-54 6Q-54-20-26-22Q-2-22 6-6Q30-14 42-8Q50 4 44 15L-44 17Q-54 16-54 6Z", "#d95763", "cut"],
    ["M6-6Q30-14 42-8Q46-2 45 3Q20-4 2 4Q0-2 6-6Z", "#ffe6d6", "flat"],
    ["M-50 11L44 9L44 15L-44 17Q-50 17-50 11Z", "#8a5a3b", "flat"],
    [circle(-24, -24, 8), "#ffe6d6", "cut"],
    ["M-48 4Q-42 8-36 4", INK, 2.5],
    ...eye(-36, -6, 5),
  ],
  // Commuter
  [
    ["M46-4L62-16V14L46 4Z", "#2c7a3c", "cut"],
    ["M-10-15L4-30H22L16-15Z", "#2c7a3c", "cut"],
    ["M-60 6Q-54-16-30-17H36Q50-15 50 0Q50 15 36 16H-42Q-58 16-60 6Z", "#4cb53d", "cut"],
    ["M-58 9H50Q48 15 36 16H-42Q-56 16-58 9Z", "#fbfbf8", "flat"],
    ["M-18-9h11v11h-11zM-2-9h11v11h-11zM14-9h11v11h-11zM30-9h11v11h-11z", "#ffe9a3", "flat"],
    [circle(4, -1, 3) + circle(35, 0, 3), "#8a5a3b", "flat"],
    ["M-55 5H-46", INK, 2.5],
    ...eye(-38, -4, 6),
  ],
  // Moon Kite
  [
    ["M34 6Q48 22 42 34Q36 44 54 44", "#ffd651", 3],
    ["M40 18L52 14L50 26ZM42 20L32 24L36 13Z", "#ff6f91", "flat"],
    ["M38 34L50 32L46 43ZM40 36L30 38L36 28Z", "#4cc6b0", "flat"],
    ["M-50 2L-4-42L40 4L-4 38Z", "#3b3f8f", "cut"],
    ["M-50 2L-4-42L-4 38Z", "#5257b5", "flat"],
    ["M12-14A15 15 0 1 0 18 10A12 12 0 0 1 12-14Z", "#ffe9a3", "flat"],
    ["M-38 7Q-32 11-27 7", WHITE, 2.5],
    ...eye(-26, -2, 6),
  ],
  // Mumbler
  [
    ["M34 0L58-20Q52 0 56 22Z", "#6b4a86", "cut"],
    ["M-16-26L-8-40L4-32L14-42L30-22Z", "#6b4a86", "cut"],
    ["M-38-6Q-30-34 6-32Q40-26 42 0Q40 28 4 31Q-30 32-38 10Z", "#8f6bb0", "cut"],
    ["M-30 18Q0 28 38 12Q30 30 4 31Q-22 32-30 18Z", "#c3a6dc", "flat"],
    [oval(-39, -1, 11, 7), "#ff9aa8", "cut"],
    [oval(-37, 10, 10, 7), "#ff9aa8", "cut"],
    ["M-34 16Q-40 28-32 36M-26 18Q-28 30-20 36", "#6b4a86", 3],
    ["M8-4Q24-10 24 8Q12 10 8-4Z", "#6b4a86", "flat"],
    ...eye(-18, -12, 7),
    ["M-26-14Q-18-22-10-13Z", "#6b4a86", "flat"],
  ],
  // Lampwick
  [
    [circle(-46, -24, 15), "#ffe9a366", "flat"],
    ["M-10-20Q-20-50-46-34", "#5a4636", 4],
    ["M34 2L56-14L52 4L56 22Z", "#24506e", "cut"],
    ["M-38 6Q-34-24 0-24Q32-20 40 2Q32 26 0 28Q-32 28-38 6Z", "#2f6d94", "cut"],
    [circle(-46, -24, 8), "#ffd651", "cut"],
    ["M-34 12Q-22 20-10 14Q-22 28-34 12Z", "#17374d", "flat"],
    [circle(12, -8, 4) + circle(24, 0, 3) + circle(14, 8, 3), "#ffe9a3", "flat"],
    ...eye(-18, -4, 7),
  ],
  // Brolly
  [
    ["M0-4V32Q0 43-9 43Q-17 43-17 35", "#8a5a3b", 5],
    [circle(0, -42, 4), "#8a5a3b", "cut"],
    ["M-48 6Q-44-40 0-40Q44-40 48 6Q40-3 32 6Q24-3 16 6Q8-3 0 6Q-8-3-16 6Q-24-3-32 6Q-40-3-48 6Z", "#ff6f91", "cut"],
    ["M-16 6Q-18-22 0-40Q18-22 16 6Q8-3 0 6Q-8-3-16 6Z", "#fff3dc", "flat"],
    ["M32 6Q32-24 0-40Q44-40 48 6Q40-3 32 6Z", "#fff3dc", "flat"],
    ["M-40-4Q-34 0-28-5", INK, 2.5],
    ...eye(-33, -14, 6),
  ],
]

/** The explorer from behind, in a straw hat, about 100 tall with their feet at 0, 0. */
export const EXPLORER: Cutout = [
  ["M-22 0L-20-40H20L22 0H4L0-16L-4 0Z", "#dfe5ec", "cut"],
  ["M-26-26Q-30-60 0-62Q30-60 26-26Q0-18-26-26Z", "#f5f6f8", "cut"],
  ["M-16-56H16Q19-42 16-28H-16Q-19-42-16-56Z", "#c4cedb", "cut"],
  ["M-8-48H8V-38H-8Z", ORANGE, "flat"],
  [circle(0, -78, 22), "#f5f6f8", "cut"],
  ["M12-96.4A22 22 0 0 1 12-59.6Q18-78 12-96.4Z", INK, "flat"],
  [oval(0, -89, 33, 8), "#e9c879", "cut"],
  ["M-18-90Q-17-110 0-110Q17-110 18-90Q0-84-18-90Z", "#f3dc9c", "cut"],
  ["M-18-90Q-18-94-17-97Q0-91 17-97Q18-94 18-90Q0-84-18-90Z", ORANGE, "flat"],
]

/** What the explorer stands on when the game is played from the boat. */
export const BOAT: Cutout = [
  ["M-78-26Q-60-74 0-84Q60-74 78-26L62 30H-62Z", "#e2703d", "cut"],
  ["M-62-22Q-48-60 0-69Q48-60 62-22L50 30H-50Z", "#8a5a3b", "flat"],
  ["M-56-6H56L53 8H-53Z", "#f4ad73", "cut"],
]

/** Folded paper is cut once and kept. */
const paths = new Map<string, Path2D>()
export function path(d: string) {
  let p = paths.get(d)
  if (!p) paths.set(d, (p = new Path2D(d)))
  return p
}

type Ctx = CanvasRenderingContext2D

/** Draws a cutout at the current origin. A silhouette is one flat colour, with no edge. */
export function paste(c: Ctx, art: Cutout, options: { silhouette?: string; shadow?: number; edge?: number } = {}) {
  const { silhouette, shadow = 3, edge = 2.4 } = options
  c.lineCap = c.lineJoin = "round"
  const outline = (colour: string) => {
    c.fillStyle = c.strokeStyle = colour
    for (const [d, , kind] of art) {
      if (kind === "cut") c.fill(path(d))
      else if (typeof kind === "number" && kind > 3.5) {
        c.lineWidth = kind
        c.stroke(path(d))
      }
    }
  }
  if (silhouette) return outline(silhouette)
  if (shadow) {
    c.save()
    c.translate(shadow * 0.7, shadow)
    outline(`${SHADE}40`)
    c.restore()
  }
  for (const [d, colour, kind] of art) {
    const p = path(d)
    if (kind === "cut") {
      c.strokeStyle = "#ffffffd9"
      c.lineWidth = edge
      c.stroke(p)
    }
    if (typeof kind === "number") {
      c.strokeStyle = colour
      c.lineWidth = kind
      c.stroke(p)
    } else {
      c.fillStyle = colour
      c.fill(p)
    }
  }
}

/** Mixes two #rrggbb colours. */
export function mix(a: string, b: string, t: number) {
  const at = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16)
  const n = [1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t))
  return `#${n.map((v) => v.toString(16).padStart(2, "0")).join("")}`
}
