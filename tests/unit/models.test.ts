import { createElement } from "react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import type * as THREE from "three"

import { Character } from "@/components/world/character"
import { BigTree } from "@/components/world/parts/big-tree"
import { Lighthouse } from "@/components/world/parts/lighthouse"
import { Mailbox } from "@/components/world/parts/mailbox"
import { Pole } from "@/components/world/parts/pole"
import { Windmill } from "@/components/world/parts/windmill"
import { padsFor, scatter } from "@/components/world/scatter"
import { worldStore } from "@/components/world/store"
import { heightAt } from "@/components/world/terrain"
import { buildPlaces } from "@/lib/world"
import { boundsOf, build, fromMiddle, meshes, pointOn } from "./built-model"

/**
 * Are the models put together the right way round? Each is built as the site builds it, and its
 * pieces are measured where they stand, because a wrong sign or axis passes every other check.
 */

const accent = "#ffffff"

/** Is this ring or disc lying flat, with its hole or face pointing up? */
const liesFlat = (ring: THREE.Object3D) => Math.abs(pointOn(ring, 0, 0, 1).y - pointOn(ring, 0, 0, 0).y) > 0.999

describe("the windmill", () => {
  let legs: THREE.Mesh[]
  let hoops: THREE.Mesh[]
  beforeAll(async () => {
    const { scene } = await build(createElement(Windmill, { id: "x", accent }))
    legs = meshes(scene, "CylinderGeometry").filter((m) => boundsOf(m).max.y > 4)
    hoops = meshes(scene, "TorusGeometry")
  })

  it("stands on legs that are wide apart at the foot and lean in to the top", () => {
    expect(legs).toHaveLength(4)
    for (const leg of legs) {
      const [foot, top] = [pointOn(leg, 0, -2.6, 0), pointOn(leg, 0, 2.6, 0)]
      expect(foot.y).toBeLessThan(0.2)
      expect(fromMiddle(foot)).toBeGreaterThan(fromMiddle(top) + 0.5)
    }
  })

  it("has hoops that lie flat and touch every leg", () => {
    expect(hoops).toHaveLength(3)
    for (const hoop of hoops) {
      expect(liesFlat(hoop)).toBe(true)
      const { radius, tube } = (hoop.geometry as THREE.TorusGeometry).parameters
      for (const leg of legs) {
        const [foot, top] = [pointOn(leg, 0, -2.6, 0), pointOn(leg, 0, 2.6, 0)]
        const there = foot.lerp(top, (hoop.position.y - foot.y) / (top.y - foot.y))
        expect(Math.abs(fromMiddle(there) - radius)).toBeLessThan(tube + 0.07)
      }
    }
  })
})

describe("the note on the pole", () => {
  it("lifts toward the visitor, and never swings back into the pole", async () => {
    const { scene, step } = await build(createElement(Pole, { id: "about" }))
    const paper = meshes(scene, "PlaneGeometry")[0]
    const bottom = () => pointOn(paper, 0, -0.39, 0).z
    for (let i = 0; i < 40; i++) {
      step(0.1)
      expect(bottom()).toBeGreaterThanOrEqual(0.16)
    }
    const resting = bottom()
    worldStore.setNear("about")
    step(2)
    worldStore.setNear(null)
    expect(bottom()).toBeGreaterThan(resting + 0.1)
  })
})

describe("the mailbox", () => {
  it("has a flag that lies along the box, and stands up beside it when you come near", async () => {
    const { scene, step } = await build(createElement(Mailbox, { id: "contact", accent }))
    const flag = meshes(scene, "BoxGeometry").filter((m) => boundsOf(m).min.x > 0.25)
    expect(flag).toHaveLength(2)
    const top = () => Math.max(...flag.map((m) => boundsOf(m).max.y))
    const aside = () => Math.max(...flag.map((m) => boundsOf(m).max.x))
    expect(aside()).toBeLessThan(0.4)
    expect(top()).toBeLessThan(1.6)
    worldStore.setNear("contact")
    step(3)
    worldStore.setNear(null)
    expect(aside()).toBeLessThan(0.4)
    expect(top()).toBeGreaterThan(1.85)
  })
})

it("the lighthouse's beam starts as a point in the lamp and widens on the way out", async () => {
  const { scene } = await build(createElement(Lighthouse, { id: "x", accent }))
  const beam = meshes(scene, "ConeGeometry").find((m) => boundsOf(m).max.y - boundsOf(m).min.y > 1)!
  expect(fromMiddle(pointOn(beam, 0, 4, 0))).toBeCloseTo(0, 5)
  expect(fromMiddle(pointOn(beam, 0, -4, 0))).toBeCloseTo(8, 5)
})

it("the big tree's fruit hangs half out of the leaves", async () => {
  const { scene } = await build(createElement(BigTree, { id: "x", accent }))
  const balls = meshes(scene, "SphereGeometry").map((m) => ({ at: pointOn(m, 0, 0, 0), r: (m.geometry as THREE.SphereGeometry).parameters.radius }))
  const crown = balls.filter((b) => b.r >= 1)
  const fruit = balls.filter((b) => b.r === 0.19)
  expect(fruit).toHaveLength(9)
  for (const f of fruit) expect(Math.min(...crown.map((c) => f.at.distanceTo(c.at) - c.r))).toBeCloseTo(0, 1)
})

it("the explorer's belt goes round the waist", async () => {
  // It listens for keys there.
  vi.stubGlobal("window", new EventTarget())
  const { scene } = await build(createElement(Character, { places: [], pads: [], reduced: true }))
  const [belt] = meshes(scene, "TorusGeometry")
  expect(liesFlat(belt)).toBe(true)
})

describe("the scenery", () => {
  const places = buildPlaces()
  const pads = padsFor(places)
  const { palms, fronds, mesas, flowers } = scatter(places, pads)
  const ground = (x: number, z: number) => heightAt(x, z, pads)

  it("leans each palm from the ground to the middle of its leaves", () => {
    palms.forEach(({ p: [x, y, z], s: [s], r = 0, lean = 0 }, i) => {
      const end = (k: number) => [x + Math.sin(r) * Math.sin(lean) * k * s, y + Math.cos(lean) * k * s, z + Math.cos(r) * Math.sin(lean) * k * s]
      const [foot, top] = [end(-1.3), end(1.3)]
      expect(foot[1]).toBeLessThan(ground(foot[0], foot[2]))
      const leaves = fronds.slice(i * 6, i * 6 + 6)
      const middle = [0, 2].map((axis) => leaves.reduce((sum, f) => sum + f.p[axis], 0) / 6)
      expect(Math.hypot(top[0] - middle[0], top[2] - middle[1])).toBeLessThan(0.15)
    })
  })
  it("leaves no gap under a mesa or a flower", () => {
    for (const { p, s } of mesas)
      for (let a = 0; a < 2 * Math.PI; a += 0.2) expect(p[1] - s[1] / 2).toBeLessThan(ground(p[0] + Math.sin(a) * s[0], p[2] + Math.cos(a) * s[2]))
    for (const { p, s } of flowers) expect(p[1] - s[1]).toBeLessThanOrEqual(ground(p[0], p[2]))
  })
})
