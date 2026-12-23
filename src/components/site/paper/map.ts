/**
 * The paper island's map: the real island's places and coast, laid flat (spec 31).
 * Pure. Ground units are the world's: x to the right, z toward the reader.
 */
import { shoreRadius } from "@/components/world/terrain"
import { coastline } from "@/lib/minimap"
import type { Vec2 } from "@/lib/walk"
import { biomeAt, buildPlaces, placeName, type Biome, type Landmark, type Place } from "@/lib/world"

export type Piece = { id: string; name: string; landmark: Landmark; accent: string; href: string; at: Vec2 }

/** The part of the home page that says the same as a place. */
export function sectionHref(place: Pick<Place, "id" | "kind" | "lameHref">) {
  if (place.kind === "project") return `#${place.id}`
  return place.lameHref.replace(/^\//, "")
}

/** One cutout per place, in the order the page tells them. */
export function paperPieces(places: Place[] = buildPlaces()): Piece[] {
  return places.map((p) => ({
    id: p.id,
    name: placeName(p),
    landmark: p.landmark,
    accent: p.accent,
    href: sectionHref(p),
    at: p.position,
  }))
}

/** The longest name, in letters, that a tag shows on one line. */
const ONE_LINE = 13

/** A name as the one or two lines of its tag, split at the space nearest the middle. */
export function tagLines(name: string): string[] {
  const words = name.split(" ")
  if (name.length <= ONE_LINE || words.length < 2) return [name]
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")])
  return splits.reduce((best, s) => (longest(s) < longest(best) ? s : best))
}
const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length))

/** Radius where a biome is asked for its colour: well inland, away from the shared clearing. */
const INLAND = 15
/** How far the grass and rock sheets stop short of the water, so a rim of sand shows. */
const BEACH = 3.2
/** The meadow's clearing around the landing spot, which every biome's sheet leaves open. */
const CLEARING = 7

const SAMPLES = 80
const angles = Array.from({ length: SAMPLES }, (_, i) => (i / SAMPLES) * Math.PI * 2)
const at = (a: number, r: number): Vec2 => [Math.sin(a) * r, -Math.cos(a) * r]
const biomeOf = (a: number) => biomeAt(...at(a, INLAND))

/** The coast, `grow` units further out (or in, when negative). */
export function coast(grow = 0): Vec2[] {
  return coastline((a) => shoreRadius(a) + grow, SAMPLES)
}

/** The grass: its own sector out to the beach, plus the clearing in the middle. */
export function meadow(inset = 0): Vec2[] {
  return angles.map((a) => at(a, biomeOf(a) === "meadow" ? shoreRadius(a) - BEACH - inset : CLEARING - inset))
}

/** The red rock: its sector, cut off where the clearing begins. */
export function mesa(inset = 0): Vec2[] {
  return sector("mesa", CLEARING + 0.6 + inset, BEACH + inset, inset / 12)
}

function sector(biome: Biome, inner: number, beach: number, narrow: number): Vec2[] {
  // Start the walk outside the sector, so its samples come out as one run.
  const start = angles.findIndex((a, i) => biomeOf(a) === biome && biomeOf(angles[(i + SAMPLES - 1) % SAMPLES]) !== biome)
  const run = angles.map((_, i) => angles[(start + i) % SAMPLES]).filter((a) => biomeOf(a) === biome)
  const trim = Math.round((narrow / (Math.PI * 2)) * SAMPLES)
  const kept = run.slice(trim, run.length - trim)
  return [...kept.map((a) => at(a, shoreRadius(a) - beach)), ...kept.toReversed().map((a) => at(a, inner))]
}

/** Stepping stones from the landing spot to a place, stopping before its feet. */
export function stones([x, z]: Vec2, from = 4.4, gap = 1.55, before = 1.6): Vec2[] {
  const length = Math.hypot(x, z)
  const count = Math.max(0, Math.floor((length - before - from) / gap) + 1)
  return Array.from({ length: count }, (_, i) => {
    const r = from + i * gap
    // A light sway, so a trail reads as laid by hand.
    const side = Math.sin(i * 1.7 + x) * 0.35
    return [(x / length) * r - (z / length) * side, (z / length) * r + (x / length) * side]
  })
}
