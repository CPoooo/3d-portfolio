/**
 * How the sky, the light and the far sea look in each phase of the day, and at
 * any hour between (WORLD.md `(light :sun :sky)`). No three.js, so tests and the
 * page around the world can read it.
 *
 * Day is the island's own palette, number for number: the default look never
 * changes. The other three are tuned against it. Night is moonlit, not dark:
 * every place still has to be found.
 */
import { blendAt, direction, mixHex, turn, type Direction, type Phase } from "@/lib/sky-time"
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
  },
}

/* -------------------------------------------------------------- sun and moon */

const noon = Math.hypot(...LIGHT.sunOffset)
/** Where the sun stands all day today, front right, which the day keeps. */
const NOON: Direction = [LIGHT.sunOffset[0] / noon, LIGHT.sunOffset[1] / noon, LIGHT.sunOffset[2] / noon]
/** Touching the sea, just off centre of the landing view. The camera looks down at the island and shows only a sliver of sky, so sun and moon both have to be in it. */
const SUNRISE = direction(9, 0.6)
const SUNSET = direction(-3, 0.6)
export const MOON = direction(8, 0.4)

/** The sun from below the horizon to the rise, its place in the day, the set, and below again. */
const SUN_PATH: readonly { hour: number; at: Direction }[] = [
  { hour: 4.75, at: direction(12, -10) },
  { hour: 6.25, at: SUNRISE },
  { hour: 6.75, at: SUNRISE },
  { hour: 8, at: NOON },
  { hour: 17, at: NOON },
  { hour: 18.25, at: SUNSET },
  { hour: 19, at: SUNSET },
  { hour: 20.25, at: direction(-6, -10) },
]

/** Where the sun stands at an hour from 0 to 24. */
export function sunAt(hour: number): Direction {
  // The same default as the look: a broken clock gets the day.
  if (!Number.isFinite(hour)) return NOON
  const next = SUN_PATH.findIndex((stop) => hour <= stop.hour)
  if (next === 0) return SUN_PATH[0].at
  if (next < 0) return SUN_PATH[SUN_PATH.length - 1].at
  const a = SUN_PATH[next - 1]
  const b = SUN_PATH[next]
  return turn(a.at, b.at, (hour - a.hour) / (b.hour - a.hour))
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

/* ----------------------------------------------------------------- any hour */

export type SkyNow = SkyLook & {
  /** Where the sun is drawn. */
  sun: Direction
  /** Where the key light shines from. */
  key: Direction
}

/** Everything the scene needs for one hour of the visitor's day. */
export function lookAt(hour: number): SkyNow {
  const { from, to, t } = blendAt(hour)
  const a = LOOKS[from]
  const b = LOOKS[to]
  const sun = sunAt(hour)
  const look = mixLooks(a, b, t)
  // One light has to turn from the sun into the moon. It fades out, changes places in the dark, and fades back in.
  const handover = from !== to && (from === "night" || to === "night")
  const moonlit = (t < 0.5 ? from : to) === "night"
  if (handover) {
    const own = moonlit ? LOOKS.night : from === "night" ? b : a
    look.keyColor = own.keyColor
    look.keyIntensity = own.keyIntensity * Math.abs(1 - 2 * t)
  }
  return { ...look, sun, key: moonlit ? MOONLIGHT : raised(sun) }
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
