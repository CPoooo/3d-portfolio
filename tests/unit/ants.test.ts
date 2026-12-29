import { createElement, Suspense } from "react"
import { afterEach, describe, expect, it } from "vitest"
import type * as THREE from "three"

import { TOYS } from "@/content/toys"
import { padsFor } from "@/components/world/scatter"
import { world } from "@/components/world/store"
import Anthill from "@/components/world/toys/anthill"
import { AROUND, colonyFrame, HURRY, newColony, offLane, outside, SCOUTS, STALE, trailAt, type Colony, type Feet, type Trail } from "@/lib/ants"
import type { Vec2 } from "@/lib/walk"
import { buildPlaces } from "@/lib/world"
import { build, clearModels } from "./built-model"

const DT = 1 / 60
const door: Vec2 = [9.5, 8.5]
const CRUMBS: [number, number, number][] = [
  [6.1, 0, 6.3],
  [6.4, 0, 6.2],
  [5.9, 0, 6.5],
]
const sniff: Vec2 = [6.2, 6.3]

/** A trail whose crumbs keep falling, one every four seconds, the way the cart drops them while a cone stands. */
function fed(): Trail & { tick(seconds: number): void } {
  const crumbs = CRUMBS.map((c) => [...c] as [number, number, number])
  let clock = 0
  return {
    door,
    crumbs,
    sniff,
    tick(seconds) {
      for (clock += seconds; clock >= 4; clock -= 4) {
        const c = crumbs.shift()!
        crumbs.push([c[0] + 0.01, 0, c[2]])
      }
    },
  }
}

const run = (c: Colony, trail: Trail & { tick?(s: number): void }, seconds: number, feet: Feet = null, each?: (c: Colony) => void) => {
  for (let t = 0; t < seconds; t += DT) {
    trail.tick?.(DT)
    colonyFrame(c, trail, feet, DT)
    each?.(c)
  }
  return c
}

/** Where the explorer stands, right on the line halfway along the trail. */
const middle = () => {
  const { at } = trailAt(door, [6.13, 6.33], 0.5)
  return at
}

const nearest = (c: Colony, p: Vec2) => Math.min(...outside(c).map((a) => Math.hypot(a.pos[0] - p[0], a.pos[1] - p[1])))

describe("the ants", () => {
  it("are all out on the line while there are crumbs, and a third of them carry one home", () => {
    const c = run(newColony(), fed(), 60)
    expect(outside(c).length).toBeGreaterThan(50)
    const carrying = outside(c).filter((a) => a.carrying)
    expect(carrying.every((a) => a.dir === -1)).toBe(true)
    expect(carrying.length / outside(c).length).toBeGreaterThan(0.2)
    expect(carrying.length / outside(c).length).toBeLessThan(0.5)
  })

  it("thin out to a few scouts once no crumb has fallen for a while, and come back for new ones", () => {
    const trail: Trail = { door, crumbs: CRUMBS, sniff }
    const c = run(newColony(), trail, STALE + 40)
    expect(outside(c).length).toBeLessThanOrEqual(SCOUTS)
    expect(outside(c).length).toBeGreaterThan(0)
    expect(outside(c).some((a) => a.carrying)).toBe(false)
    run(c, fed(), 30)
    expect(outside(c).length).toBeGreaterThan(SCOUTS * 4)
  })

  it("send only scouts when there are no crumbs at all", () => {
    const c = run(newColony(), { door, crumbs: [], sniff }, 30)
    expect(outside(c).length).toBe(SCOUTS)
  })

  it("never come within 0.55 of the explorer standing on the line, and pass on both sides", () => {
    const feet: Feet = { pos: middle(), speed: 0 }
    const c = run(newColony(), fed(), 20)
    let closest = Infinity
    const sides = new Set<number>()
    run(c, fed(), 40, feet, (c) => {
      closest = Math.min(closest, nearest(c, feet.pos))
      for (const a of outside(c)) if (Math.hypot(a.pos[0] - feet.pos[0], a.pos[1] - feet.pos[1]) < AROUND + 0.15) sides.add(a.side)
    })
    expect(closest).toBeGreaterThan(0.55)
    expect([...sides].sort()).toEqual([-1, 1])
  })

  it("are back on the line within three seconds of the explorer stepping off", () => {
    const feet: Feet = { pos: middle(), speed: 0 }
    const c = run(newColony(), fed(), 20, feet)
    expect(offLane(c)).toBeGreaterThan(0.3)
    run(c, fed(), 3)
    expect(offLane(c)).toBeLessThan(0.01)
  })

  it("scatter for a second when someone runs through, and still keep clear of their feet", () => {
    const c = run(newColony(), fed(), 20)
    const [from, to] = [middle(), middle()].map((p, i): Vec2 => [p[0] + (i ? 1.5 : -1.5), p[1] - (i ? 1.5 : -1.5)])
    const speed = HURRY * 2.5
    const across = Math.hypot(to[0] - from[0], to[1] - from[1]) / speed
    let closest = Infinity
    let scared = 0
    const walk = (t: number): Feet => {
      const k = Math.min(1, t / across)
      return { pos: [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k], speed }
    }
    for (let t = 0; t < across; t += DT) {
      const feet = walk(t)
      colonyFrame(c, { door, crumbs: CRUMBS, sniff }, feet, DT)
      closest = Math.min(closest, nearest(c, feet!.pos))
      scared = Math.max(scared, outside(c).filter((a) => a.scared > 0).length)
    }
    expect(closest).toBeGreaterThan(0.55)
    expect(scared).toBeGreaterThan(2)
    run(c, fed(), 3)
    expect(offLane(c)).toBeLessThan(0.01)
  })
})

describe("the anthill", () => {
  afterEach(clearModels)

  it("draws its whole line of ants, and every crumb they carry, as one instanced mesh of under 30 triangles an ant", async () => {
    const toy = TOYS.find((t) => t.id === "anthill")!
    const pads = padsFor(buildPlaces())
    world.pos = [8, 7.5]
    const { scene, step } = await build(createElement(Suspense, { fallback: null }, createElement(Anthill, { toy, flowers: [], pads })))
    step(2)
    const ants = scene.getObjectByName("ants") as THREE.InstancedMesh
    expect(ants.isInstancedMesh).toBe(true)
    expect(ants.geometry.attributes.position.count / 3).toBeLessThan(30)
    const meshes: THREE.Object3D[] = []
    scene.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o))
    expect(meshes.map((m) => m.name).sort()).toEqual(["anthill", "ants"])
    world.pos = [0, 0]
  })
})
