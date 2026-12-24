/**
 * How the sky, the light and the far sea look in each phase of the day, and
 * anywhere between (WORLD.md `(light :sun :sky)`). No three.js, so tests and the
 * page around the world can read it.
 *
 * Day is the island's own palette, number for number: the default look never
 * changes. The other three are tuned against it. Night is moonlit, not dark:
 * every place still has to be found.
 */
import { between, blendAt, direction, mixHex, wrapTurn, type Direction, type Phase } from "@/lib/sky-time"
import { LIGHT, PALETTE } from "../palette"

export type SkyLook = {
  /** The sky, from overhead down to the horizon. The horizon is also the haze that far things fade into. */
  top: string
  mid: string
  horizon: string
  /** The sun's face, its halo colour, and how strong the halo is close in, far out and along the horizon. */
  disc: string
  glow: string
  halo: number
  spread: number
  band: number
  moon: number
  stars: number
  cloudTop: string
  cloudBelly: string
  /** Light the clouds catch on the sunny side. */
  cloudSun: number
  seaDeep: string
  seaShallow: string
  /** Colour of the surf, which draws itself unlit. */
  foam: string
  /** Strength of the sparkles on the water. */
  glint: number
  /** The key light: the sun, or the moon at night. It is the one that casts shadows. */
  keyColor: string
  keyIntensity: number
  rimColor: string
  rimIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  /** Share of the studio reflections that make the toy plastic shine. */
  reflections: number
  /** How far the island's lamps are turned up: windows, the lighthouse and the arcade's sign. */
  lamps: number
}

export const LOOKS: Record<Phase, SkyLook> = {
  day: {
    top: PALETTE.skyTop,
    mid: PALETTE.skyMid,
    horizon: PALETTE.skyHorizon,
    disc: PALETTE.sunDisc,
    glow: "#fff3da",
    halo: 0.45,
    spread: 0.16,
    band: 0,
    moon: 0,
    stars: 0,
    cloudTop: PALETTE.cloud,
    cloudBelly: PALETTE.cloudShade,
    cloudSun: 0.08,
    seaDeep: PALETTE.seaDeep,
    seaShallow: PALETTE.seaShallow,
    foam: PALETTE.foam,
    glint: 0.22,
    keyColor: LIGHT.sunColor,
    keyIntensity: LIGHT.sunIntensity,
    rimColor: LIGHT.rimColor,
    rimIntensity: LIGHT.rimIntensity,
    hemiSky: LIGHT.skyColor,
    hemiGround: LIGHT.groundColor,
    hemiIntensity: LIGHT.hemiIntensity,
    reflections: 1,
    lamps: 0,
  },
  dawn: {
    top: "#6fa3e0",
    mid: "#f0b6cf",
    horizon: "#ffd3c2",
    disc: "#fff0c4",
    glow: "#ffcf9a",
    halo: 0.5,
    spread: 0.22,
    band: 0.35,
    moon: 0,
    stars: 0,
    cloudTop: "#fff0e6",
    cloudBelly: "#e2b3c6",
    cloudSun: 0.08,
    seaDeep: "#3f86bf",
    seaShallow: "#7fd3d2",
    foam: "#fff3ea",
    glint: 0.26,
    keyColor: "#ffdcb8",
    keyIntensity: 2.1,
    rimColor: "#ffd2c4",
    rimIntensity: 0.8,
    hemiSky: "#ffe6ea",
    hemiGround: "#a9cf7e",
    hemiIntensity: 1.4,
    reflections: 0.85,
    lamps: 0.4,
  },
  dusk: {
    top: "#3b4a9c",
    mid: "#c46a9b",
    horizon: "#ffab6b",
    disc: "#fff0bd",
    glow: "#ff9a55",
    halo: 0.5,
    spread: 0.26,
    band: 0.45,
    moon: 0,
    stars: 0,
    cloudTop: "#ffc9a3",
    cloudBelly: "#9a6aa6",
    cloudSun: 0.08,
    seaDeep: "#2f5aa0",
    seaShallow: "#6fb0c4",
    foam: "#ffdcc6",
    glint: 0.28,
    keyColor: "#ffb273",
    keyIntensity: 2.1,
    rimColor: "#ff9e86",
    rimIntensity: 0.8,
    hemiSky: "#e9b9d0",
    hemiGround: "#93a86a",
    hemiIntensity: 1.4,
    reflections: 0.7,
    lamps: 0.75,
  },
  night: {
    top: "#0b1636",
    mid: "#1a2f63",
    horizon: "#3a5b94",
    disc: "#ffe2a0",
    glow: "#a9c6ff",
    halo: 0,
    spread: 0,
    band: 0,
    moon: 1,
    stars: 1,
    cloudTop: "#5f7fb8",
    cloudBelly: "#2c4477",
    cloudSun: 0.02,
    seaDeep: "#12346f",
    seaShallow: "#2a7ba6",
    foam: "#a9c4e6",
    glint: 0.12,
    keyColor: "#a9c4ff",
    keyIntensity: 1.25,
    rimColor: "#8fb0ff",
    rimIntensity: 0.7,
    hemiSky: "#7f9fe0",
    hemiGround: "#3f6a78",
    hemiIntensity: 1.05,
    reflections: 0.45,
    lamps: 1,
  },
}

/* -------------------------------------------------------------- sun and moon */

const noon = Math.hypot(...LIGHT.sunOffset)
/** Where the sun stands all day today, front right, which the day keeps. */
const NOON: Direction = [LIGHT.sunOffset[0] / noon, LIGHT.sunOffset[1] / noon, LIGHT.sunOffset[2] / noon]

type Path = readonly { turn: number; at: Direction }[]

/**
 * The sun through one turn of the wheel. It rises and sets just off centre of the
 * landing view: the camera looks down at the island and shows only a sliver of
 * sky, so whatever is worth seeing has to happen there.
 */
const SUN_PATH: Path = [
  { turn: 0, at: NOON },
  { turn: 0.03, at: NOON },
  { turn: 0.235, at: direction(-3, 2) },
  { turn: 0.265, at: direction(-3.5, -0.6) },
  { turn: 0.36, at: direction(-6, -10) },
  { turn: 0.64, at: direction(12, -10) },
  { turn: 0.735, at: direction(9.5, -0.6) },
  { turn: 0.765, at: direction(9, 2) },
  { turn: 0.97, at: NOON },
  { turn: 1, at: NOON },
]

/** The moon comes up out of the sea as the last light goes, and is back in it before the sun. */
const MOON_PATH: Path = [
  { turn: 0, at: direction(0, -30) },
  { turn: 0.3, at: direction(11, -8) },
  { turn: 0.46, at: direction(9, 0.6) },
  { turn: 0.5, at: direction(8, 1.6) },
  { turn: 0.54, at: direction(7, 0.6) },
  { turn: 0.7, at: direction(5, -8) },
  { turn: 1, at: direction(0, -30) },
]

function along(path: Path, turn: number): Direction {
  const w = wrapTurn(turn)
  const next = Math.max(1, path.findIndex((stop) => w <= stop.turn))
  const a = path[next - 1]
  const b = path[next]
  return between(a.at, b.at, (w - a.turn) / (b.turn - a.turn))
}

/** The lowest the light shines from, so shadows get long but never cross the whole island. */
const LOWEST_LIGHT = Math.sin((26 * Math.PI) / 180)

function raised([x, y, z]: Direction): Direction {
  if (y >= LOWEST_LIGHT) return [x, y, z]
  const flat = Math.sqrt(1 - LOWEST_LIGHT ** 2) / Math.hypot(x, z)
  return [x * flat, LOWEST_LIGHT, z * flat]
}

/** From high on the left at night, so faces turned to the visitor keep some light. */
const MOONLIGHT = direction(-55, 48)

/* ----------------------------------------------------------- any time of day */

export type SkyNow = SkyLook & {
  /** Where the sun and the moon are drawn. */
  sun: Direction
  moonAt: Direction
  /** Where the key light shines from. */
  key: Direction
}

/** Everything the scene needs at one place on the wheel (sky-time.ts). */
export function lookAt(turn: number): SkyNow {
  // The same default as the blend: a broken clock gets the day.
  const now = Number.isFinite(turn) ? turn : 0
  const { from, to, t } = blendAt(now)
  const a = LOOKS[from]
  const b = LOOKS[to]
  const sun = along(SUN_PATH, now)
  const look = mixLooks(a, b, t)
  // One light has to turn from the sun into the moon. It fades out, changes places in the dark, and fades back in.
  const handover = from !== to && (from === "night" || to === "night")
  const moonlit = (t < 0.5 ? from : to) === "night"
  if (handover) {
    const own = moonlit ? LOOKS.night : from === "night" ? b : a
    look.keyColor = own.keyColor
    look.keyIntensity = own.keyIntensity * Math.abs(1 - 2 * t)
  }
  return { ...look, sun, moonAt: along(MOON_PATH, now), key: moonlit ? MOONLIGHT : raised(sun) }
}

function mixLooks(a: SkyLook, b: SkyLook, t: number): SkyLook {
  const out: Record<string, string | number> = {}
  for (const k of Object.keys(a) as (keyof SkyLook)[]) {
    const x = a[k]
    const y = b[k]
    out[k] = typeof x === "number" ? x + ((y as number) - x) * t : mixHex(x, y as string, t)
  }
  return out as SkyLook
}
