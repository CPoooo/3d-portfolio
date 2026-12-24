import { PALETTE } from "@/components/world/palette"

/** Colours by time of day, and the few paper shapes everything is cut from. */

export type Hour = {
  name: string
  top: string
  mid: string
  low: string
  /** The sun by day, the moon by night. Never the clouds' colour, or a cloud could hide in it. */
  disc: string
  far: string
  sea: string
  hill: string
  hillNear: string
  pine: string
  pineDark: string
  cloud: string
  cloudShade: string
  valance: string
}

/** Blend two #rrggbb colours. */
export function blend(a: string, b: string, t: number): string {
  if (t <= 0) return a
  if (t >= 1) return b
  const x = parseInt(a.slice(1), 16)
  const y = parseInt(b.slice(1), 16)
  let out = 0
  for (const shift of [16, 8, 0]) {
    const from = (x >> shift) & 255
    const to = (y >> shift) & 255
    out |= Math.round(from + (to - from) * t) << shift
  }
  return "#" + out.toString(16).padStart(6, "0")
}

const P = PALETTE
const NIGHT = P.visor

const HOURS: Hour[] = [
  {
    name: "Morning",
    top: P.skyTop, mid: P.skyMid, low: P.skyHorizon, disc: blend(P.sunDisc, P.mesaCap, 0.5),
    far: blend(P.mesaLight, P.skyHorizon, 0.45), sea: P.seaShallow,
    hill: P.grassLight, hillNear: P.grass, pine: P.leaf, pineDark: blend(P.grassDeep, P.shade, 0.22),
    cloud: P.cloud, cloudShade: P.cloudShade, valance: P.mesa,
  },
  {
    name: "Golden hour",
    top: blend(P.mesa, P.accent, 0.5), mid: P.mesaLight, low: P.sunDisc, disc: P.mesaCap,
    far: blend(P.mesa, P.mesaDark, 0.5), sea: blend(P.seaShallow, P.mesaCap, 0.35),
    hill: blend(P.grassLight, P.mesaLight, 0.4), hillNear: blend(P.grass, P.mesaLight, 0.3),
    pine: blend(P.leaf, P.mesa, 0.18), pineDark: blend(P.grassDeep, P.mesaDark, 0.38),
    cloud: P.white, cloudShade: blend(P.mesaCap, P.mesaLight, 0.5), valance: P.mesaDark,
  },
  {
    name: "Dusk",
    top: blend(NIGHT, P.skyTop, 0.35), mid: blend(P.mesaDark, P.skyTop, 0.42), low: P.mesaLight, disc: P.mesa,
    far: blend(P.mesaDark, NIGHT, 0.35), sea: blend(P.seaDeep, P.mesaDark, 0.3),
    hill: blend(P.grassDeep, NIGHT, 0.35), hillNear: blend(P.grassDeep, NIGHT, 0.5),
    pine: blend(P.leaf, NIGHT, 0.4), pineDark: blend(P.grassDeep, NIGHT, 0.7),
    cloud: P.mesaCap, cloudShade: blend(P.mesaLight, P.mesaDark, 0.35), valance: blend(P.mesaDark, NIGHT, 0.35),
  },
  {
    name: "Moonlight",
    top: blend(NIGHT, "#000000", 0.25), mid: blend(NIGHT, P.skyTop, 0.12), low: blend(NIGHT, P.skyTop, 0.38), disc: P.sunDisc,
    far: blend(NIGHT, P.skyTop, 0.24), sea: blend(NIGHT, P.seaDeep, 0.5),
    hill: blend(P.grassDeep, NIGHT, 0.68), hillNear: blend(P.grassDeep, NIGHT, 0.58),
    pine: blend(P.leaf, NIGHT, 0.48), pineDark: blend(P.grassDeep, NIGHT, 0.8),
    cloud: P.cloudShade, cloudShade: blend(P.cloudShade, NIGHT, 0.4), valance: blend(NIGHT, P.mesaDark, 0.3),
  },
]

/** Metres each hour lasts, and how many of them go into turning to the next. */
export const HOUR_LENGTH = 130
const TURN = 14

export function hourIndex(x: number): number {
  return Math.floor(Math.max(0, x) / HOUR_LENGTH) % HOURS.length
}

export const hourName = (x: number) => HOURS[hourIndex(x)].name

let cached: { key: string; hour: Hour } | null = null

/** The colours at a distance. Blends in 24 steps, so the same object serves many frames. */
export function hourAt(x: number): Hour {
  const i = hourIndex(x)
  const into = Math.max(0, x) % HOUR_LENGTH
  const t = Math.ceil(Math.max(0, (into - (HOUR_LENGTH - TURN)) / TURN) * 24) / 24
  const key = `${i}:${t}`
  if (cached?.key === key) return cached.hour
  const from = HOURS[i]
  const to = HOURS[(i + 1) % HOURS.length]
  const hour = { ...from }
  for (const part of Object.keys(from) as (keyof Hour)[]) {
    if (part !== "name") hour[part] = blend(from[part], to[part], t)
  }
  cached = { key, hour }
  return hour
}

export type Pen = CanvasRenderingContext2D

export function shape(c: Pen, points: readonly (readonly [number, number])[]): void {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
}

export const SHADOW = "rgba(31,51,80,0.2)"

/** Fill the current path twice, once as its own shadow: a sheet lying on another. */
export function lay(c: Pen, draw: () => void, colour: string, drop: number): void {
  c.save()
  c.translate(drop * 0.6, drop)
  draw()
  c.fillStyle = SHADOW
  c.fill()
  c.restore()
  draw()
  c.fillStyle = colour
  c.fill()
}

/** The papers a glider can be folded from. Each is won by a best distance. */
export type Paper = { name: string; at: number; light: string; mid: string; dark: string; ink: string; print: "none" | "ruled" | "grid" | "news" | "parcel" | "stars" }

export const PAPERS: Paper[] = [
  { name: "Plain", at: 0, light: P.white, mid: P.cloudShade, dark: blend(P.cloudShade, P.shade, 0.3), ink: P.shade, print: "none" },
  { name: "Ruled", at: 60, light: "#fffdf0", mid: blend(P.sunDisc, P.shade, 0.14), dark: blend(P.sunDisc, P.shade, 0.34), ink: P.skyTop, print: "ruled" },
  { name: "Graph", at: 140, light: "#eefbf3", mid: blend("#eefbf3", P.shade, 0.16), dark: blend("#eefbf3", P.shade, 0.36), ink: P.grassDeep, print: "grid" },
  { name: "Newsprint", at: 260, light: "#efe9dc", mid: blend("#efe9dc", P.shade, 0.18), dark: blend("#efe9dc", P.shade, 0.4), ink: P.visor, print: "news" },
  { name: "Parcel", at: 420, light: P.mesaLight, mid: P.mesa, dark: P.mesaDark, ink: P.white, print: "parcel" },
  { name: "Starlight", at: 650, light: blend(P.visor, P.skyTop, 0.4), mid: blend(P.visor, P.skyTop, 0.2), dark: P.visor, ink: P.sunDisc, print: "stars" },
]

export function paperFor(best: number): Paper {
  return PAPERS.filter((p) => best >= p.at).at(-1) ?? PAPERS[0]
}

export function nextPaper(best: number): Paper | null {
  return PAPERS.find((p) => p.at > best) ?? null
}
