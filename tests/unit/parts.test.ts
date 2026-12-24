import { execFileSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { LATER_PLACES } from "@/content/map"
import { PARTS } from "@/content/parts"
import { padsFor, scatter, solid } from "@/components/world/scatter"
import { FOOTPRINT } from "@/lib/walk"
import { buildPlaces, type Place } from "@/lib/world"

/** Spec 26, part A: the island in named parts, and a map that stays put. */

const DIR = "src/components/world/parts"
/** What the parts share. Not parts themselves. */
const SHARED = ["instanced.tsx", "materials.ts", "place-fx.ts", "toy-kit.ts", "use-ground-tap.ts"]

describe("the island's parts", () => {
  const files = readdirSync(DIR)

  it("has one file per part, and one part per file", () => {
    expect(files.filter((f) => !SHARED.includes(f)).sort()).toEqual(PARTS.map((p) => `${p.id}.tsx`).sort())
  })

  it("keeps every file small enough to read in one go", () => {
    for (const f of files) expect(readFileSync(`${DIR}/${f}`, "utf8").split("\n").length, f).toBeLessThanOrEqual(200)
  })

  it.each(PARTS)("can prove when $id came", ({ proof }) => {
    // A part on its way into its first commit has none yet.
    if (existsSync(proof.path) && readFileSync(proof.path, "utf8").includes(proof.text)) return
    const commits = execFileSync("git", ["log", "--format=%h", "-S", proof.text, "--", proof.path], { encoding: "utf8" }).trim()
    expect(commits, `"${proof.text}" was never in ${proof.path}`).not.toBe("")
  })
})

describe("the pinned map", () => {
  const places = buildPlaces()
  /** The part of a place that moves things: everything else about it is words. */
  const scene = (list: Place[]) => scatter(list, padsFor(list))
  const now = scene(places)
  /** Ground spots, without heights: a new place levels the ground just around it. */
  const spots = (items: { p: number[] }[]) => items.map((i) => `${i.p[0]} ${i.p[2]}`)
  const KINDS = ["trunks", "canopies", "palms", "fronds", "cacti", "rocks", "flowers", "tufts", "mesas"] as const

  const pretend: Place = { ...places[2], id: "pretend", position: [-15, -10] }

  it("lets a new place clear its own circle and trail, and move nothing else", () => {
    const after = scene([...places, pretend])
    const trail = after.stones.filter((s) => s.owner === "pretend")
    expect(trail.length).toBeGreaterThan(5)
    // The widest thing that stands beside a place or a trail: a palm's fronds.
    const nearIt = (x: number, z: number) =>
      Math.hypot(x - pretend.position[0], z - pretend.position[1]) < 8 || trail.some((s) => Math.hypot(x - s.p[0], z - s.p[2]) < 3.5)
    let gone = 0
    for (const kind of KINDS) {
      const kept = new Set(spots(after[kind]))
      for (const item of now[kind]) {
        if (kept.has(`${item.p[0]} ${item.p[2]}`)) continue
        gone++
        expect(nearIt(item.p[0], item.p[2]), `${kind} at ${item.p}`).toBe(true)
      }
      // Nothing new was planted either.
      const before = new Set(spots(now[kind]))
      for (const spot of kept) expect(before.has(spot), `${kind} at ${spot}`).toBe(true)
    }
    expect(gone).toBeGreaterThan(0)
    for (const s of solid(after)) expect(Math.hypot(s.position[0] - pretend.position[0], s.position[1] - pretend.position[1])).toBeGreaterThan(3)
    expect(spots(after.stones.filter((s) => s.owner !== "pretend"))).toEqual(spots(now.stones))
  })

  it("leads no later trail through another place", () => {
    for (const { id } of LATER_PLACES)
      for (const s of now.stones.filter((s) => s.owner === id))
        for (const p of places.filter((p) => p.id !== id))
          // Its footprint and the ring drawn round it, and half a stone.
          expect(Math.hypot(s.p[0] - p.position[0], s.p[2] - p.position[1]), `${id}'s trail and ${p.id}`).toBeGreaterThan(FOOTPRINT[p.landmark] + 1.2)
  })

  it("takes only its own trail and shadow away when a project goes", () => {
    const without = places.filter((p) => p.id !== "project-undead-horizon")
    const after = scene(without)
    for (const kind of KINDS) expect(spots(after[kind]), kind).toEqual(spots(now[kind]))
    expect(spots(after.stones)).toEqual(spots(now.stones.filter((s) => s.owner !== "project-undead-horizon")))
    expect(after.shadows.length).toBe(now.shadows.length - 1)
    expect(without.every((p) => places.find((q) => q.id === p.id)!.position === p.position)).toBe(true)
  })
})
