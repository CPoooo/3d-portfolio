/**
 * The world's colours and surface finishes in one place (WORLD.md §2).
 * No three.js imports, so tests and DOM code can read it.
 *
 * Rule: a place's own colour comes from its `accent` in src/content. The world
 * never invents brand colours.
 */
export const PALETTE = {
  skyTop: "#2f8ff0",
  skyMid: "#79c3fb",
  skyHorizon: "#d8f2ff",
  sunDisc: "#fff6dc",
  seaDeep: "#1683d8",
  seaShallow: "#3fd6e3",
  foam: "#ffffff",
  grass: "#76cf45",
  grassLight: "#a8e766",
  grassDeep: "#4fae3a",
  mesa: "#e2703d",
  mesaLight: "#f4ad73",
  mesaDark: "#b44c2b",
  mesaCap: "#f6c48f",
  coast: "#f4dc9c",
  sand: "#f8e4ab",
  wetSand: "#dcb878",
  path: "#f3e3bb",
  pathEdge: "#e2c993",
  bark: "#8a5a3b",
  leaf: "#4cb53d",
  leafLight: "#82da52",
  rock: "#c9c4bc",
  white: "#fbfbf8",
  suit: "#f5f6f8",
  visor: "#1b2a44",
  accent: "#ff8a3d",
  /** Soft contact shadows: a cool blue-grey, never black. */
  shade: "#1f3350",
  cloud: "#ffffff",
  cloudShade: "#cfe3f7",
} as const

/**
 * Surface finishes. Toy plastic is glossy with a soft clearcoat; natural things
 * are matte. Every material in the world should use one of these.
 */
export const FINISH = {
  plastic: { roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 },
  gloss: { roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.2 },
  matte: { roughness: 0.78 },
  ground: { roughness: 0.92 },
  foliage: { roughness: 0.6 },
  rock: { roughness: 0.72 },
} as const

/** Light rig (WORLD.md §1 light). */
export const LIGHT = {
  sunColor: "#fff1d6",
  sunIntensity: 2.6,
  /** Direction the sun shines from, relative to the explorer. */
  sunOffset: [14, 22, 9] as const,
  rimColor: "#bfe0ff",
  rimIntensity: 0.9,
  skyColor: "#cfeaff",
  groundColor: "#93cf62",
  hemiIntensity: 1.05,
  exposure: 1.0,
} as const
