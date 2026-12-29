import { createElement, Suspense } from "react"
import { afterEach, describe, expect, it } from "vitest"
import type * as THREE from "three"

import { FIRST_PLACES } from "@/content/map"
import { TOYS, type ToySpot } from "@/content/toys"
import { footprints } from "@/components/world/blockers"
import { padsFor, scatter, solid } from "@/components/world/scatter"
import { world, worldStore } from "@/components/world/store"
import SoftServe from "@/components/world/toys/soft-serve"
import { besideToy, toyReach } from "@/lib/toys"
import { dist, FOOTPRINT } from "@/lib/walk"
import { buildPlaces } from "@/lib/world"
import { boundsOf, build, clearModels } from "./built-model"

const places = buildPlaces()
const pads = padsFor(places)

describe("where the toys stand (content/toys.ts)", () => {
  it.each(TOYS)("$id has room: no scenery, place or other toy in its circle, and a dry spot to stand", (toy) => {
    const s = scatter(places, pads)
    for (const o of solid(s)) expect(dist(o.position, toy.position)).toBeGreaterThan(toy.clear)
    for (const f of [...s.flowers, ...s.tufts, ...s.stones]) expect(dist([f.p[0], f.p[2]], toy.position)).toBeGreaterThan(toy.footprint)
    for (const p of places) expect(dist(p.position, toy.position)).toBeGreaterThan(FOOTPRINT[p.landmark] + toy.clear)
    const stand = besideToy(toy, toy.stand)
    expect(dist(stand, toy.position)).toBeLessThan(toyReach(toy))
    for (const o of [...footprints(places), ...solid(s)]) expect(dist(stand, o.position)).toBeGreaterThan(o.radius + 0.45)
  })

  it("makes room by taking away what was in the circle, and moves nothing else", () => {
    const [before, after] = [scatter(places, pads, []), scatter(places, pads, [{ id: "x", position: [-9, -8], clear: 3, footprint: 1 }])]
    const kinds = ["trunks", "rocks", "cacti", "flowers", "tufts"] as const
    for (const kind of kinds) {
      const kept = new Set(after[kind].map((i) => i.p.join()))
      for (const i of before[kind]) if (dist([i.p[0], i.p[2]], [-9, -8]) > 5) expect(kept.has(i.p.join()), kind).toBe(true)
      expect(after[kind].length).toBeLessThanOrEqual(before[kind].length)
    }
    expect(solid(before).some((o) => dist(o.position, [-9, -8]) < 3)).toBe(true)
    expect(solid(after).some((o) => dist(o.position, [-9, -8]) < 3)).toBe(false)
  })

  it("draws nothing new in the landing view: every toy after the cart loads only once the explorer is nearer to it than the landing spot is", () => {
    for (const t of TOYS as readonly ToySpot[]) if (t.id !== "soft-serve") expect(t.near, t.id).toBeLessThan(dist(t.position, [0, 0]) - 1)
  })

  it("keeps clear of the landing spot and the first places", () => {
    for (const t of TOYS) for (const p of [[0, 0] as [number, number], ...FIRST_PLACES.map((f) => f.position)]) expect(dist(t.position, p)).toBeGreaterThan(4)
  })
})

describe("the soft-serve cart", () => {
  afterEach(clearModels)

  it("fits the circle the explorer walks round, and stands on the ground all the way round", async () => {
    const toy = TOYS[0]
    const { scene } = await build(createElement(Suspense, { fallback: null }, createElement(SoftServe, { toy, flowers: [], pads })))
    const b = boundsOf(scene.getObjectByName("soft-serve") as THREE.Mesh)
    const ground = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z): [number, number] => [toy.position[0] + x, toy.position[1] + z]))
    const { heightAt } = await import("@/components/world/terrain")
    for (const [x, z] of ground) expect(b.min.y).toBeLessThan(heightAt(x, z, pads))
    expect(b.max.y - b.min.y).toBeLessThan(toy.height + 0.8)
    for (const side of [b.max.x - toy.position[0], toy.position[0] - b.min.x]) expect(side).toBeLessThan(toy.footprint + 0.1)
  })

  it("lets go when the explorer walks off", async () => {
    const toy = TOYS[0]
    const { step } = await build(createElement(Suspense, { fallback: null }, createElement(SoftServe, { toy, flowers: [], pads })))
    world.pos = besideToy(toy, toy.stand)
    step(0.1)
    expect(worldStore.get().nearToy).toBe(toy.id)
    worldStore.useToy(toy.id)
    step(0.5)
    expect(worldStore.get().toy).toBe(toy.id)
    world.held.add("w")
    step(0.1)
    world.held.clear()
    expect(worldStore.get().toy).toBeNull()
    world.pos = [0, 0]
    step(0.1)
    expect(worldStore.get().nearToy).toBeNull()
  })
})
