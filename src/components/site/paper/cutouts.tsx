import { PALETTE } from "@/components/world/palette"
import type { Landmark } from "@/lib/world"
import { path, round, snip, strip, type Point } from "./cut"
import { CARD, cutout, rect, type Cutout, type Sheet } from "./cutout"

const WOOD = "#a8774f"
const NAVY = "#3d4b63"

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
  piano: (accent) => {
    const keys = Array.from({ length: 13 }, (_, i) => 11.5 + i * 6)
    return cutout(7.4, 122, [
      { d: snip([[24, 4], [76, 4], [74, 62], [26, 62]], 3, 0.5), fill: "#fffdf4", edge: true },
      ...([[32, 14, 9, "#2f8ff0"], [46, 24, 6, PALETTE.accent], [60, 12, 6, PALETTE.leaf], [66, 30, 9, "#2f8ff0"], [38, 38, 7, "#2f8ff0"], [54, 42, 6, PALETTE.accent]] as const).map(([x, y, h, fill]): Sheet => ({ d: rect(x, y, 4.5, h, x), fill, ink: true })),
      { d: snip([[9, 60], [91, 60], [91, 116], [9, 116]], 4), fill: "#ff9282", edge: true },
      { d: rect(5, 54, 90, 8, 5), fill: accent, edge: true },
      { d: rect(22, 66, 56, 15, 6), fill: PALETTE.visor },
      { d: rect(26, 66, 48, 15, 7), fill: "#fffdf4", ink: true },
      { d: "M31 69h4v3h-4zM43 75h4v3h-4zM55 70h4v3h-4zM65 75h4v3h-4z", fill: "#2f8ff0", ink: true },
      { d: rect(6, 84, 88, 20, 8), fill: accent, edge: true },
      { d: rect(11, 86, 78, 12, 9), fill: "#fffaf0", ink: true },
      { d: keys.slice(1).map((x) => `M${x - 0.3} 86h.6v12h-.6z`).join("") + keys.slice(1).filter((_, i) => ![2, 6].includes(i % 7)).map((x) => `M${x - 1.6} 86h3.2v7h-3.2z`).join(""), fill: PALETTE.visor, ink: true },
      { d: rect(4, 114, 92, 8, 10), fill: accent, edge: true },
      { d: "M94 74h5v-8", fill: "none", ink: true },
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
