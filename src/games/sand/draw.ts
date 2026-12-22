/**
 * Turns the grid into cut paper: flat colours, corners snipped at 45 degrees, a
 * thin light edge along the top of every piece and one hard shadow on the sheet
 * behind. `paint` is plain numbers in, pixels out, so it is tested without a page.
 */
import { PALETTE } from "@/components/world/palette"
import { Cell, SAND_TONES, colourOf, plantOf, type World } from "./world"

/** Pixels per cell, each way. Three is what the corner cutting needs. */
export const SCALE = 3

/** Sand in the order it pours: beach, then the red mesa's layers, then back. */
export const SAND_COLOURS = [PALETTE.sand, PALETTE.mesaCap, PALETTE.mesaLight, PALETTE.mesa, PALETTE.mesaDark, PALETTE.wetSand]
const DAMP_COLOURS = ["#d9bd7c", "#d79f66", "#c98048", "#b45329", "#8b381f", "#b08c50"]
const PETALS = [PALETTE.accent, PALETTE.white, "#f26d85", "#ffd24a", "#9a7be0"]

/** Every colour a cell can be. The order here gives each one its id. Id 0 is nothing. */
const INKS = [
  "",
  ...SAND_COLOURS,
  ...DAMP_COLOURS,
  PALETTE.seaShallow,
  "#2aa9de",
  PALETTE.seaDeep,
  PALETTE.bark,
  PALETTE.rock,
  "#fff1a8",
  "#ffc244",
  PALETTE.accent,
  "#ee5a2b",
  PALETTE.cloud,
  PALETTE.cloudShade,
  "#a9e8e4",
  "#fff8e6",
  PALETTE.leaf,
  PALETTE.leafLight,
  PALETTE.grassDeep,
  "#3d9a58",
  ...PETALS,
  "#8a4b2a",
  "#ffcf3f",
]
const DRY = 1
const DAMP = DRY + SAND_TONES
const WATER = DAMP + SAND_TONES
const SEED = WATER + 3
const STONE = SEED + 1
const FLAME = STONE + 1
const STEAM = FLAME + 4
const GLASS = STEAM + 2
const CORN = GLASS + 1
const GREEN = CORN + 1
const PETAL = GREEN + 4
const HEART = PETAL + PETALS.length

/** How see-through each ink is, for the few that aren't solid paper. */
const alphaOf = (id: number) => (id === GLASS ? 120 : id === STEAM || id === STEAM + 1 ? 225 : 255)
/** Flames and steam are light, so they cast no shadow. */
const isLight = (id: number) => id >= FLAME && id < GLASS

export const rgb = (hex: string) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)) as [number, number, number]
/** One pixel the way a canvas stores it on every phone and computer we care about (little-endian). */
const pack = ([r, g, b]: number[], alpha: number) => ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0
const towards = (from: number[], to: number, amount: number) => from.map((c) => Math.round(c + (to - c) * amount))

const FLAT = new Uint32Array(INKS.length)
const EDGE = new Uint32Array(INKS.length)
const CASTS = new Uint8Array(INKS.length)
INKS.forEach((hex, id) => {
  if (!id) return
  FLAT[id] = pack(rgb(hex), alphaOf(id))
  // A cut edge on every flicker would turn a flame into static.
  const lift = id >= FLAME && id < STEAM ? 0 : 0.5
  EDGE[id] = pack(towards(rgb(hex), 255, lift), id === GLASS ? 235 : alphaOf(id))
  CASTS[id] = isLight(id) ? 0 : 1
})
const SHADOW = pack(rgb(PALETTE.shade), 56)

export type Sheet = {
  readonly width: number
  readonly height: number
  /** Ink of each cell, then of each pixel after the corners are cut. */
  readonly cells: Uint8Array
  readonly inks: Uint8Array
  readonly pixels: Uint32Array
}

export function createSheet(world: World, pixels?: Uint32Array): Sheet {
  const width = world.w * SCALE
  const height = world.h * SCALE
  return {
    width,
    height,
    cells: new Uint8Array(world.w * world.h),
    inks: new Uint8Array(width * height),
    pixels: pixels ?? new Uint32Array(width * height),
  }
}

/** Which ink each cell gets. Water is lighter near its surface, in three flat layers. */
function choose(world: World, cells: Uint8Array) {
  const { w, h, kind, a, tint, tick } = world
  const beat = tick >> 3
  for (let x = 0; x < w; x++) {
    let deep = 0
    for (let y = 0; y < h; y++) {
      const i = y * w + x
      const k = kind[i]
      if (k !== Cell.Water) deep = 0
      let ink = 0
      switch (k) {
        case Cell.Sand:
          ink = (a[i] ? DAMP : DRY) + tint[i]
          break
        case Cell.Water:
          // One loose drop on top of a pool isn't a new surface.
          if (deep || x === 0 || x === w - 1 || kind[i - 1] === Cell.Water || kind[i + 1] === Cell.Water) deep++
          ink = WATER + (deep < 5 ? 0 : deep < 14 ? 1 : 2)
          break
        case Cell.Seed:
          ink = SEED
          break
        case Cell.Stone:
          ink = STONE
          break
        case Cell.Fire:
          // Young flames are yellow and old ones red. They flicker in small patches, not cell by cell.
          ink = FLAME + Math.max(0, Math.min(3, 3 - (a[i] >> 4) - (((x >> 1) + (y >> 2) + beat) & 1)))
          break
        case Cell.Steam:
          ink = STEAM + (((x >> 2) + (y >> 2)) & 1)
          break
        case Cell.Glass:
          ink = GLASS
          break
        case Cell.Popcorn:
          ink = CORN
          break
        case Cell.Stem:
        case Cell.Tip:
          ink = plantOf(tint[i]) === 1 ? SEED : GREEN + (plantOf(tint[i]) === 2 ? 3 : 2)
          break
        case Cell.Leaf:
          ink = GREEN + (colourOf(tint[i]) & 1)
          break
        case Cell.Petal:
          ink = PETAL + colourOf(tint[i])
          break
        case Cell.Bud:
          ink = plantOf(tint[i]) === 1 ? GREEN : colourOf(tint[i]) === 1 || colourOf(tint[i]) > 2 ? HEART : HEART + 1
          break
      }
      cells[i] = ink
    }
  }
  // Sparks and wisps that nearly touch join up, so a fire is one cut-out flame and steam is a puff.
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (kind[i] !== Cell.Empty) continue
      let hot = 0
      let misty = 0
      let ink = 0
      for (const j of [i - w, i - 1, i + 1, i + w]) {
        if (kind[j] === Cell.Fire) hot++
        else if (kind[j] === Cell.Steam) misty++
        else continue
        ink = Math.max(ink, cells[j])
      }
      if (hot > 1 || misty > 1) cells[i] = ink
    }
  }
}

/**
 * Makes each cell nine pixels and cuts the corners where two neighbours agree
 * (the scale3x rule), so a 45 degree stair becomes one clean cut.
 */
function snip(cells: Uint8Array, w: number, h: number, inks: Uint8Array) {
  const width = w * SCALE
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const e = cells[i]
      const o = y * SCALE * width + x * SCALE
      const p = o + width
      const q = p + width
      const b = y > 0 ? cells[i - w] : e
      const d = x > 0 ? cells[i - 1] : e
      const f = x < w - 1 ? cells[i + 1] : e
      const n = y < h - 1 ? cells[i + w] : e
      if (b === n || d === f) {
        inks[o] = inks[o + 1] = inks[o + 2] = e
        inks[p] = inks[p + 1] = inks[p + 2] = e
        inks[q] = inks[q + 1] = inks[q + 2] = e
        continue
      }
      const aa = y > 0 && x > 0 ? cells[i - w - 1] : e
      const c = y > 0 && x < w - 1 ? cells[i - w + 1] : e
      const g = y < h - 1 && x > 0 ? cells[i + w - 1] : e
      const j = y < h - 1 && x < w - 1 ? cells[i + w + 1] : e
      inks[o] = d === b ? d : e
      inks[o + 1] = (d === b && e !== c) || (b === f && e !== aa) ? b : e
      inks[o + 2] = b === f ? f : e
      inks[p] = (d === b && e !== g) || (d === n && e !== aa) ? d : e
      inks[p + 1] = e
      inks[p + 2] = (b === f && e !== j) || (n === f && e !== c) ? f : e
      inks[q] = d === n ? d : e
      inks[q + 1] = (d === n && e !== j) || (n === f && e !== g) ? n : e
      inks[q + 2] = n === f ? f : e
    }
  }
}

/** Shadow offset in pixels, right and down: the sun is up on the left. */
const SHADOW_X = 4
const SHADOW_Y = 5

function colour(sheet: Sheet) {
  const { width, height, inks, pixels } = sheet
  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) {
      const i = row + x
      const ink = inks[i]
      if (ink) pixels[i] = y > 0 && inks[i - width] !== ink ? EDGE[ink] : FLAT[ink]
      else pixels[i] = x >= SHADOW_X && y >= SHADOW_Y && CASTS[inks[i - SHADOW_Y * width - SHADOW_X]] ? SHADOW : 0
    }
  }
}

export function paint(world: World, sheet: Sheet) {
  choose(world, sheet.cells)
  snip(sheet.cells, world.w, world.h, sheet.inks)
  colour(sheet)
}

/* ---------- The box around it: drawn once for each size ---------- */

type Pen = CanvasRenderingContext2D

/** A gentle wavy edge that is the same every time. */
const wave = (x: number, n: number) => Math.sin(x * 0.9 + n * 2.1) * 0.55 + Math.sin(x * 2.3 + n * 4.7) * 0.3 + Math.sin(x * 5.1 + n) * 0.08

/** One sheet of paper: everything under a wavy line, with a shadow on the sheet behind and a light cut edge. */
function sheetOfPaper(pen: Pen, width: number, height: number, top: number, swell: number, n: number, fill: string) {
  const trace = () => {
    pen.beginPath()
    pen.moveTo(-20, height + 20)
    for (let x = -20; x <= width + 20; x += 4) pen.lineTo(x, top + wave((x / Math.max(width, 300)) * 7, n) * swell)
    pen.lineTo(width + 20, height + 20)
    pen.closePath()
  }
  pen.save()
  pen.shadowColor = "rgba(31, 51, 80, 0.2)"
  pen.shadowBlur = 10 * pen.getTransform().a
  pen.shadowOffsetY = -3 * pen.getTransform().a
  pen.fillStyle = fill
  trace()
  pen.fill()
  pen.restore()
  pen.save()
  trace()
  pen.clip()
  pen.strokeStyle = "rgba(255, 255, 255, 0.55)"
  pen.lineWidth = 3
  trace()
  pen.stroke()
  pen.restore()
}

function cloud(pen: Pen, x: number, y: number, size: number) {
  pen.save()
  pen.shadowColor = "rgba(31, 51, 80, 0.14)"
  pen.shadowBlur = 6 * pen.getTransform().a
  pen.shadowOffsetX = 3 * pen.getTransform().a
  pen.shadowOffsetY = 4 * pen.getTransform().a
  pen.fillStyle = PALETTE.cloud
  pen.beginPath()
  // Three puffs of different sizes on one flat base.
  pen.arc(x - size * 0.62, y - size * 0.3, size * 0.3, Math.PI * 0.5, Math.PI * 1.6)
  pen.arc(x - size * 0.08, y - size * 0.46, size * 0.44, Math.PI * 1.15, Math.PI * 1.9)
  pen.arc(x + size * 0.58, y - size * 0.32, size * 0.32, Math.PI * 1.35, Math.PI * 0.5)
  pen.closePath()
  pen.fill()
  pen.restore()
}

/** The back of the box: sky, sun, clouds and far hills, pale enough that anything poured stands out. */
export function drawBackdrop(pen: Pen, width: number, height: number) {
  pen.fillStyle = "#a9dafb"
  pen.fillRect(0, 0, width, height)
  const unit = Math.min(width, height)

  pen.save()
  pen.shadowColor = "rgba(31, 51, 80, 0.16)"
  pen.shadowBlur = 8 * pen.getTransform().a
  pen.shadowOffsetX = 3 * pen.getTransform().a
  pen.shadowOffsetY = 4 * pen.getTransform().a
  pen.fillStyle = PALETTE.sunDisc
  pen.beginPath()
  pen.arc(width * 0.76, height * 0.2, unit * 0.12, 0, Math.PI * 2)
  pen.fill()
  pen.restore()

  sheetOfPaper(pen, width, height, height * 0.4, unit * 0.05, 1, "#bfe5fc")
  cloud(pen, width * 0.3, height * 0.24, unit * 0.15)
  cloud(pen, width * 0.88, height * 0.36, unit * 0.1)
  sheetOfPaper(pen, width, height, height * 0.58, unit * 0.045, 2, "#d3eefd")
  sheetOfPaper(pen, width, height, height * 0.74, unit * 0.04, 3, "#dff0d6")
  sheetOfPaper(pen, width, height, height * 0.87, unit * 0.03, 5, "#cfe9bd")
}

/** The front of the box: a white frame with a hand-cut opening. Keeps to the outer `inset` pixels. */
export function drawFrame(pen: Pen, width: number, height: number, inset: number) {
  const corner = Math.min(26, width * 0.07)
  // The wobble fades to nothing at each corner, so the sides meet cleanly.
  const wobble = (t: number, n: number, length: number) =>
    inset + wave(t / 46, n) * 1.8 * Math.min(1, (t - corner) / 40, (length - corner - t) / 40)
  pen.save()
  pen.beginPath()
  pen.rect(-20, -20, width + 40, height + 40)
  for (let x = corner; x <= width - corner; x += 6) {
    if (x === corner) pen.moveTo(x, wobble(x, 1, width))
    else pen.lineTo(x, wobble(x, 1, width))
  }
  pen.quadraticCurveTo(width - inset, inset, width - inset, corner)
  for (let y = corner; y <= height - corner; y += 6) pen.lineTo(width - wobble(y, 2, height), y)
  pen.quadraticCurveTo(width - inset, height - inset, width - corner, height - inset)
  for (let x = width - corner; x >= corner; x -= 6) pen.lineTo(x, height - wobble(x, 3, width))
  pen.quadraticCurveTo(inset, height - inset, inset, height - corner)
  for (let y = height - corner; y >= corner; y -= 6) pen.lineTo(wobble(y, 4, height), y)
  pen.quadraticCurveTo(inset, inset, corner, inset)
  pen.closePath()
  const scale = pen.getTransform().a
  pen.shadowColor = "rgba(31, 51, 80, 0.42)"
  pen.shadowBlur = 9 * scale
  pen.shadowOffsetX = 2 * scale
  pen.shadowOffsetY = 4 * scale
  pen.fillStyle = PALETTE.white
  pen.fill("evenodd")
  pen.restore()
}
