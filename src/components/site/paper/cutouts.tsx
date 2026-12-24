import { PALETTE } from "@/components/world/palette"
import type { Landmark } from "@/lib/world"
import { path, round, snip, strip, type Point } from "./cut"

/**
 * The flat pieces. Each is a stack of paper sheets, drawn bottom sheet first in a box `100` wide
 * whose bottom edge is the ground. All of it is our own island: the same places, materials and
 * accents as the 3D landmarks, and nothing from anywhere else.
 */
type Sheet = {
  d: string
  fill: string
  /** Part of the piece's silhouette: the white card behind it, and its shadow on the ground, follow it. */
  edge?: boolean
  /** Printed on the sheet below, so it has no thickness of its own. */
  ink?: boolean
}

export type Cutout = {
  /** Size on the map, in ground units. */
  width: number
  height: number
  /** Height of the drawing box, for a width of 100. */
  tall: number
  sheets: Sheet[]
}

const CARD = "#fffdf7"
const WOOD = "#a8774f"
const NAVY = "#3d4b63"

const rect = (x: number, y: number, w: number, h: number, seed = 1) =>
  snip([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], seed, 0.6)

function cutout(width: number, tall: number, sheets: Sheet[]): Cutout {
  return { width, height: (width * tall) / 100, tall, sheets }
}

/** Fruit, petals or leaves scattered at fixed spots. */
const dots = (spots: Point[], r: number, fill: string): Sheet[] =>
  spots.map(([x, y], i) => ({ d: round(x, y, r, r, i + 3, 10), fill }))

const LANDMARKS: Record<Landmark, (accent: string) => Cutout> = {
  house: (accent) =>
    cutout(8.6, 104, [
      { d: rect(67, 14, 11, 30, 2), fill: CARD, edge: true },
      { d: rect(17, 48, 66, 56, 3), fill: "#fff3df", edge: true },
      { d: snip([[50, 6], [97, 52], [88, 60], [50, 24], [12, 60], [3, 52]], 4), fill: accent, edge: true },
      { d: snip([[50, 24], [83, 55], [17, 55]], 5), fill: "#ffe7c4", edge: true },
      { d: round(50, 43, 6, 6, 6, 12), fill: "#bfe8ff" },
      { d: rect(40, 66, 20, 38, 7), fill: "#8a5a3b" },
      { d: round(55, 86, 1.6, 1.6, 8, 8), fill: CARD, ink: true },
      { d: rect(22, 66, 13, 14, 9), fill: "#ffd873" },
      { d: rect(65, 66, 13, 14, 10), fill: "#ffd873" },
      { d: "M28 66h1.6v14H28zM22 72.4h13v1.6H22zM70.8 66h1.6v14h-1.6zM65 72.4h13v1.6H65z", fill: CARD, ink: true },
      { d: rect(12, 98, 76, 6, 11), fill: "#cfc7ba", edge: true },
    ]),
  tree: (accent) =>
    cutout(9.4, 118, [
      { d: snip([[42, 60], [58, 60], [63, 118], [37, 118]], 2), fill: PALETTE.bark, edge: true },
      { d: round(24, 56, 22, 20, 3), fill: PALETTE.leafLight, edge: true },
      { d: round(77, 54, 21, 20, 4), fill: PALETTE.leafLight, edge: true },
      { d: round(50, 40, 36, 36, 5, 26), fill: PALETTE.leaf, edge: true },
      { d: round(40, 30, 19, 16, 6), fill: "#66c94e" },
      ...dots([[33, 52], [52, 60], [69, 44], [61, 24], [30, 26], [48, 40], [18, 62], [82, 62]], 4, accent),
    ]),
  cactus: (accent) =>
    cutout(7.2, 142, [
      { d: strip(20, 62, 20, 84, 17, 2), fill: "#4fae55", edge: true },
      { d: strip(20, 86, 44, 90, 15, 3), fill: "#4fae55", edge: true },
      { d: strip(81, 48, 81, 70, 17, 4), fill: "#4fae55", edge: true },
      { d: strip(81, 72, 56, 78, 15, 5), fill: "#4fae55", edge: true },
      { d: strip(50, 34, 50, 126, 34, 6), fill: "#4fae55", edge: true },
      { d: "M41 36l1.5 98M50 28v108M59 36l-1.5 98M20 58v24M81 44v24", fill: "none", ink: true },
      { d: rect(24, 134, 52, 8, 7), fill: "#f2b47c", edge: true },
      ...([[38, 14], [62, 14], [50, 6], [43, 24], [57, 24]] as Point[]).map(([x, y], i) => ({ d: round(x, y, 7.5, 7.5, i + 8, 11), fill: accent, edge: true })),
      { d: round(50, 16, 5.5, 5.5, 14, 10), fill: "#ffe27a" },
    ]),
  windmill: (accent) => {
    const hub: Point = [50, 44]
    const blades = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + 0.2
      const at = (r: number, w: number): Point => [hub[0] + Math.cos(a + w) * r, hub[1] + Math.sin(a + w) * r]
      return { d: snip([at(9, -0.3), at(41, -0.2), at(43, 0.2), at(9, 0.42)], i + 3, 0.4), fill: i % 2 ? "#f4f0e6" : accent, edge: true }
    })
    return cutout(8.4, 156, [
      { d: snip([[44, 44], [56, 44], [77, 150], [68, 150], [50, 62], [32, 150], [23, 150]], 2), fill: "#e9e2d2", edge: true },
      { d: snip([[38.5, 96], [61.5, 96], [63, 101], [37, 101]], 12), fill: "#cdbfa3" },
      { d: snip([[31.5, 124], [68.5, 124], [70, 130], [30, 130]], 13), fill: "#cdbfa3" },
      { d: rect(16, 148, 68, 8, 14), fill: "#c9b89c", edge: true },
      ...blades,
      { d: round(hub[0], hub[1], 8.5, 8.5, 15, 14), fill: NAVY },
      { d: round(hub[0], hub[1], 3, 3, 16, 9), fill: CARD, ink: true },
    ])
  },
  lighthouse: (accent) => {
    const side = (y: number): number => 18 + ((y - 50) / 110) * 14
    const band = (y: number, h: number, seed: number) =>
      snip([[50 - side(y), y], [50 + side(y), y], [50 + side(y + h), y + h], [50 - side(y + h), y + h]], seed, 0.5)
    return cutout(7, 170, [
      { d: rect(35, 24, 30, 24, 2), fill: "#fff0a8", edge: true },
      { d: snip([[50, 2], [74, 26], [26, 26]], 3), fill: NAVY, edge: true },
      { d: band(50, 110, 4), fill: PALETTE.white, edge: true },
      { d: band(76, 26, 5), fill: accent },
      { d: band(128, 26, 6), fill: accent },
      { d: rect(24, 46, 52, 7, 7), fill: NAVY, edge: true },
      { d: snip([[43, 160], [43, 142], [50, 136], [57, 142], [57, 160]], 8), fill: "#8a5a3b" },
      { d: snip([[6, 170], [14, 158], [86, 158], [94, 170]], 9), fill: "#bdb6ab", edge: true },
    ])
  },
  arcade: (accent) => {
    // Pixel icons for the sign, as on the building: a cross, a heart and a nought.
    const icon = (rows: string[], x: number, y: number, fill: string): Sheet => ({
      d: rows.flatMap((row, j) => [...row].flatMap((on, i) => (on === "#" ? [`M${x + i * 3.2} ${y + j * 3.2}h3.2v3.2h-3.2z`] : []))).join(""),
      fill,
      ink: true,
    })
    return cutout(7.8, 132, [
      { d: rect(4, 125, 92, 7, 2), fill: "#cfc7ba", edge: true },
      { d: snip([[10, 4], [90, 4], [90, 126], [10, 126]], 3), fill: accent, edge: true },
      { d: snip([[18, 28], [82, 28], [82, 68], [18, 68]], 4), fill: PALETTE.visor },
      { d: rect(22, 32, 56, 32, 5), fill: PALETTE.skyMid },
      { d: rect(22, 54, 56, 10, 6), fill: PALETTE.seaDeep, ink: true },
      { d: "M34 54v-4h4v-4h14v4h6v4z", fill: PALETTE.leafLight, ink: true },
      { d: round(66, 42, 5, 5, 7, 12), fill: PALETTE.accent, ink: true },
      { d: snip([[3, 6], [97, 6], [97, 28], [3, 28]], 8), fill: PALETTE.visor, edge: true },
      icon(["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], 14, 9, PALETTE.seaShallow),
      icon([".#.#.", "#####", "#####", ".###.", "..#.."], 42, 9, PALETTE.sunDisc),
      icon([".###.", "#...#", "#...#", "#...#", ".###."], 70, 9, PALETTE.accent),
      { d: snip([[12, 70], [88, 70], [97, 82], [3, 82]], 9), fill: CARD, edge: true },
      { d: round(28, 75, 5, 5, 10, 12), fill: "#e8433a" },
      ...dots([[56, 76], [66, 76], [76, 76]], 3.4, PALETTE.seaDeep),
      { d: rect(28, 88, 44, 38, 11), fill: PALETTE.visor },
      { d: rect(30, 90, 15, 36, 12), fill: "#bfe8ff" },
      { d: rect(55, 90, 15, 36, 13), fill: "#bfe8ff" },
    ])
  },
  printer: (accent) =>
    cutout(6.8, 100, [
      { d: snip([[29, 4], [71, 4], [71, 50], [29, 50]], 2, 0.5), fill: CARD, edge: true },
      { d: rect(35, 11, 18, 4, 3), fill: accent, ink: true },
      { d: "M35 20h30v2H35zM35 26h30v2H35zM35 32h24v2H35z", fill: "#8a94a6", ink: true },
      { d: snip([[14, 72], [21, 72], [19, 100], [12, 100]], 4), fill: "#9a6a45", edge: true },
      { d: snip([[79, 72], [86, 72], [88, 100], [81, 100]], 5), fill: "#9a6a45", edge: true },
      { d: snip([[16, 40], [84, 40], [88, 46], [88, 70], [12, 70], [12, 46]], 6), fill: "#eef1f5", edge: true },
      { d: rect(24, 39, 52, 6, 7), fill: NAVY },
      { d: rect(24, 56, 34, 7, 8), fill: "#d5dbe4" },
      { d: round(75, 59, 3.4, 3.4, 9, 10), fill: "#3ccf62" },
      { d: rect(3, 69, 94, 8, 10), fill: "#c98b5a", edge: true },
    ]),
  pole: (accent) =>
    cutout(5.2, 138, [
      { d: rect(43, 8, 14, 130, 2), fill: WOOD, edge: true },
      { d: round(50, 9, 11, 9, 3, 12), fill: "#8a5f3e", edge: true },
      { d: snip([[14, 26], [82, 20], [87, 88], [19, 94]], 4), fill: CARD, edge: true },
      { d: snip([[25, 36], [54, 33.4], [54.6, 39.4], [25.6, 42]], 5, 0.3), fill: accent, ink: true },
      { d: "M26 50l48-4.2.3 3-48 4.2zM27 60l48-4.2.3 3-48 4.2zM28 70l48-4.2.3 3-48 4.2zM29 80l30-2.6.3 3-30 2.6z", fill: "#8a94a6", ink: true },
      { d: round(48, 26, 4, 4, 6, 10), fill: "#e8433a" },
    ]),
  mailbox: (accent) =>
    cutout(6.4, 122, [
      { d: rect(43, 62, 14, 60, 2), fill: WOOD, edge: true },
      { d: snip([[82, 10], [100, 14], [100, 26], [87, 26], [87, 48], [82, 48]], 3, 0.4), fill: "#e8433a", edge: true },
      { d: snip([[8, 70], [8, 34], [13, 20], [24, 12], [66, 12], [78, 20], [84, 34], [84, 70]], 4), fill: accent, edge: true },
      { d: snip([[14, 70], [14, 36], [19, 25], [28, 19], [38, 25], [43, 36], [43, 70]], 5), fill: NAVY },
      { d: snip([[2, 48], [34, 44], [37, 62], [5, 66]], 6, 0.4), fill: CARD, edge: true },
      { d: "M3 49l17 8 13.6-12 .8 1.6L20.4 59.4 3.4 51z", fill: "#8a94a6", ink: true },
    ]),
}

/** Our own explorer: a white suit, a wide dark visor and a backpack, waving. */
export function explorer(): Cutout {
  return cutout(4.3, 140, [
    { d: snip([[20, 62], [80, 62], [84, 102], [16, 102]], 2), fill: "#9fb2cc", edge: true },
    { d: strip(39, 108, 37, 128, 19, 3), fill: "#dfe5ee", edge: true },
    { d: strip(61, 108, 63, 128, 19, 4), fill: "#dfe5ee", edge: true },
    { d: strip(74, 74, 91, 48, 15, 5), fill: PALETTE.suit, edge: true },
    { d: strip(27, 74, 14, 96, 15, 6), fill: PALETTE.suit, edge: true },
    { d: snip([[31, 60], [69, 60], [76, 88], [72, 112], [28, 112], [24, 88]], 7), fill: PALETTE.suit, edge: true },
    { d: rect(39, 84, 22, 12, 8), fill: PALETTE.accent },
    { d: round(50, 34, 33, 31, 9, 26), fill: PALETTE.suit, edge: true },
    { d: round(50, 36, 25, 18, 10, 22), fill: PALETTE.visor },
    { d: snip([[34, 30], [44, 25], [47, 28], [37, 34]], 11, 0.3), fill: "#6f87ad", ink: true },
  ])
}

export const landmarkCutout = (landmark: Landmark, accent: string) => LANDMARKS[landmark](accent)

/** What stands around the places. Decoration, so none of it is a link. */
export const SCENERY = {
  tree: cutout(6.2, 118, [
    { d: snip([[43, 66], [57, 66], [61, 118], [39, 118]], 2), fill: PALETTE.bark, edge: true },
    { d: round(50, 42, 42, 39, 3, 24), fill: "#66c94e", edge: true },
    { d: round(40, 32, 21, 17, 4), fill: PALETTE.leafLight },
  ]),
  pine: cutout(5, 150, [
    { d: rect(43, 118, 14, 32, 2), fill: PALETTE.bark, edge: true },
    { d: snip([[50, 52], [94, 126], [6, 126]], 3), fill: "#3f9a3a", edge: true },
    { d: snip([[50, 28], [86, 92], [14, 92]], 4), fill: PALETTE.leaf, edge: true },
    { d: snip([[50, 4], [76, 56], [24, 56]], 5), fill: "#66c94e", edge: true },
  ]),
  palm: cutout(6.6, 134, [
    { d: snip([[46, 46], [55, 46], [64, 134], [50, 134]], 2), fill: "#b98a5c", edge: true },
    ...([[6, 58], [18, 24], [50, 8], [84, 22], [95, 56]] as Point[]).map(([x, y], i) => ({
      d: snip([[50, 48], [(50 + x) / 2 - 6, (48 + y) / 2 - 12], [x, y], [(50 + x) / 2 + 6, (48 + y) / 2 + 6]], i + 3, 0.6),
      fill: i % 2 ? PALETTE.leafLight : PALETTE.leaf,
      edge: true,
    })),
    { d: round(44, 52, 6, 6, 9, 10), fill: "#8a5a3b" },
    { d: round(56, 53, 6, 6, 10, 10), fill: "#8a5a3b" },
  ]),
  butte: cutout(9.6, 92, [
    { d: snip([[22, 6], [80, 3], [90, 40], [98, 92], [2, 92], [12, 44]], 2, 1.4), fill: PALETTE.mesa, edge: true },
    { d: snip([[22, 6], [80, 3], [84, 18], [18, 22]], 3, 1), fill: PALETTE.mesaCap },
    { d: snip([[13, 40], [89, 36], [92, 52], [9, 56]], 4, 1), fill: PALETTE.mesaLight },
    { d: snip([[6, 72], [95, 69], [97, 81], [4, 83]], 5, 1), fill: PALETTE.mesaDark },
  ]),
  saguaro: cutout(3, 130, [
    { d: strip(24, 66, 24, 80, 18, 2), fill: "#4fae55", edge: true },
    { d: strip(24, 84, 48, 86, 15, 3), fill: "#4fae55", edge: true },
    { d: strip(54, 26, 54, 118, 36, 4), fill: "#4fae55", edge: true },
  ]),
  rock: cutout(3.4, 52, [
    { d: snip([[8, 52], [2, 34], [22, 8], [58, 3], [88, 18], [98, 44], [94, 52]], 2, 1.2), fill: PALETTE.rock, edge: true },
    { d: snip([[22, 8], [58, 3], [70, 20], [34, 26]], 3, 0.8), fill: "#e2ded7" },
  ]),
  redRock: cutout(3.4, 46, [
    { d: snip([[4, 46], [6, 24], [32, 4], [70, 8], [96, 30], [98, 46]], 2, 1.2), fill: PALETTE.mesaDark, edge: true },
    { d: snip([[32, 4], [70, 8], [60, 22], [28, 20]], 3, 0.8), fill: PALETTE.mesa },
  ]),
  tuft: cutout(2, 60, [
    { d: path([[4, 60], [14, 22], [28, 44], [44, 2], [58, 42], [80, 16], [96, 60]]), fill: PALETTE.grassDeep, edge: true },
  ]),
  flower: cutout(1.7, 104, [
    { d: rect(45, 44, 10, 60, 2), fill: PALETTE.grassDeep, edge: true },
    { d: round(50, 32, 34, 30, 3, 9), fill: "#ff8fb0", edge: true },
    { d: round(50, 32, 12, 12, 4, 9), fill: "#ffe27a" },
  ]),
} satisfies Record<string, Cutout>

const SHADE = PALETTE.shade
/** How far each sheet floats above the one below, in drawing units. */
const LIFT = 1.5

/** The white card a piece is mounted on, as one path. */
const silhouette = (c: Cutout) => c.sheets.filter((s) => s.edge).map((s) => s.d).join("")

/** One piece, face on. */
export function CutoutArt({ cutout: c }: { cutout: Cutout }) {
  const back = silhouette(c)
  return (
    <svg viewBox={`-4 -4 108 ${c.tall + 4}`} aria-hidden>
      <path d={back} fill={SHADE} fillOpacity={0.28} transform="translate(2.4 2)" />
      <path d={back} fill={CARD} stroke={CARD} strokeWidth={4.5} strokeLinejoin="round" />
      {c.sheets.map((s, i) =>
        s.ink ? (
          <path key={i} d={s.d} fill={s.fill} {...(s.fill === "none" && { stroke: "#2f7d3c", strokeWidth: 1.6, strokeDasharray: "5 6", strokeLinecap: "round" as const })} />
        ) : (
          <g key={i}>
            <path d={s.d} fill={SHADE} fillOpacity={0.22} transform={`translate(${LIFT} ${LIFT})`} />
            <path d={s.d} fill={s.fill} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.9} strokeLinejoin="round" />
          </g>
        )
      )}
    </svg>
  )
}

/** The same piece's shadow: its silhouette, laid on the ground. */
export function CutoutShadow({ cutout: c }: { cutout: Cutout }) {
  return (
    <svg viewBox={`-4 -4 108 ${c.tall + 4}`} aria-hidden>
      <path d={silhouette(c)} fill={SHADE} />
    </svg>
  )
}
