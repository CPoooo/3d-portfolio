import { createElement } from "react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import type * as THREE from "three"

import { Character } from "@/components/world/character"
import { arcadeShapes } from "@/components/world/parts/arcade"
import { BigTree } from "@/components/world/parts/big-tree"
import { Clock } from "@/components/world/parts/clock"
import { Lighthouse } from "@/components/world/parts/lighthouse"
import { Mailbox } from "@/components/world/parts/mailbox"
import { Piano, pianoShapes } from "@/components/world/parts/piano"
import { Pole } from "@/components/world/parts/pole"
import { Printer } from "@/components/world/parts/printer"
import { Windmill } from "@/components/world/parts/windmill"
import { padsFor, scatter } from "@/components/world/scatter"
import { world, worldStore } from "@/components/world/store"
import { heightAt } from "@/components/world/terrain"
import { buildPlaces } from "@/lib/world"
import { boundsOf, build, clearModels, fromMiddle, meshes, pointOn } from "./built-model"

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

describe("the explorer", () => {
  // It listens for keys on the window, and only when they are pressed on the page itself.
  const page = new EventTarget()
  const press = (type: "keydown" | "keyup", key: string) => page.dispatchEvent(Object.assign(new Event(type), { key }))
  beforeAll(() => {
    vi.stubGlobal("window", page)
    vi.stubGlobal("document", { body: page })
    return () => vi.unstubAllGlobals()
  })
  // Two explorers would share one world, and one press of the space bar.
  afterEach(clearModels)
  const explorer = () => build(createElement(Character, { places: [], pads: [], reduced: true }))

  it("wears its belt round the waist", async () => {
    const [belt] = meshes((await explorer()).scene, "TorusGeometry")
    expect(liesFlat(belt)).toBe(true)
  })
  it("lifts each boot while it swings forward, and has it down while it goes back", async () => {
    const { scene, step } = await explorer()
    const boot = meshes(scene, "SphereGeometry").filter((m) => m.scale.z > 1.3)[0].parent!
    press("keydown", "w")
    step(1)
    let [up, down] = [0, 0]
    for (let i = 0, was = boot.position.z; i < 120; i++) {
      step(1 / 60)
      if (Math.abs(boot.position.z - was) > 0.005) {
        if (boot.position.z > was) up += Number(boot.position.y > 0)
        else down += Number(boot.position.y > 0.03)
      }
      was = boot.position.z
    }
    press("keyup", "w")
    expect(up).toBeGreaterThan(30)
    expect(down).toBeLessThanOrEqual(2)
  })
  it("jumps on the space bar, once for each press, and carries on walking", async () => {
    const { step } = await explorer()
    step(0.5)
    expect(world.height).toBe(0)
    press("keydown", " ")
    step(0.3)
    expect(world.height).toBeGreaterThan(1.2)
    step(0.5)
    expect(world.height).toBe(0)
    step(0.5)
    expect(world.height).toBe(0)
  })
})

it("the arcade's doormat lies on its step, and not over the edge", () => {
  const at = arcadeShapes(accent).body.attributes.position
  // The step's front edge is as far forward as anything near the ground may reach.
  const front = Math.max(...Array.from({ length: at.count }, (_, i) => (at.getY(i) < 0.4 ? at.getZ(i) : -9)))
  expect(front).toBeCloseTo(1.95, 2)
})

describe("the piano", () => {
  const spots = (g: THREE.BufferGeometry) => Array.from({ length: g.attributes.position.count }, (_, i) => [0, 1, 2].map((k) => g.attributes.position.array[i * 3 + k]))

  it("feeds its paper up through the lid and over the back, with no gap however far it climbs", async () => {
    const { paper } = pianoShapes(accent)
    const at = spots(paper)
    const [low, high] = [Math.min(...at.map((p) => p[1])), Math.max(...at.map((p) => p[1]))]
    // The slot is at 0. What hangs below it stays inside the case, which starts 3 lower.
    expect(low).toBeLessThan(-1)
    expect(low).toBeGreaterThan(-2)
    expect(high).toBeGreaterThan(1.5)
    expect(high).toBeLessThan(2.3)
    // Straight where it leaves, and curling away from whoever plays.
    for (const [, y, z] of at) if (y < 0) expect(Math.abs(z)).toBeLessThan(0.1)
    expect(Math.min(...at.map((p) => p[2]))).toBeLessThan(-0.8)
    expect(Math.max(...at.map((p) => p[2]))).toBeLessThan(0.1)
  })
  it("has its white keys side by side, under the black ones, and presses them when you come near", async () => {
    const { scene, step } = await build(createElement(Piano, { id: "x", accent }))
    let keys!: THREE.InstancedMesh
    scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) keys = o as THREE.InstancedMesh })
    const tops = () => Array.from({ length: keys.count }, (_, i) => keys.instanceMatrix.array[i * 16 + 13])
    expect(new Set(tops()).size).toBe(1)
    const across = Array.from({ length: keys.count }, (_, i) => keys.instanceMatrix.array[i * 16 + 12])
    expect(across[0]).toBeCloseTo(-across[14], 5)
    worldStore.setNear("x")
    let pressed = 0
    for (let i = 0; i < 40; i++) {
      step(0.05)
      pressed = Math.max(pressed, Math.max(...tops()) - Math.min(...tops()))
    }
    worldStore.setNear(null)
    expect(pressed).toBeGreaterThan(0.07)
  })
})

it("the printer's paper comes out of its dark slot", async () => {
  const { scene } = await build(createElement(Printer, { id: "x", accent }))
  const slot = boundsOf(meshes(scene, "ExtrudeGeometry").find((m) => boundsOf(m).min.z < -0.3 && boundsOf(m).min.y > 1.4)!)
  const paper = meshes(scene, "PlaneGeometry")[0]
  // Where the sheet passes the top of the slot, on its way up from inside.
  const [foot, top] = [pointOn(paper, 0, -0.31, 0), pointOn(paper, 0, 0.31, 0)]
  const { z } = foot.clone().lerp(top, (slot.max.y - foot.y) / (top.y - foot.y))
  expect(z).toBeGreaterThan(slot.min.z)
  expect(z).toBeLessThan(slot.max.z)
})

it("the square clock's paper lies close on its wheel, seen from the side", async () => {
  const { scene } = await build(createElement(Clock, { pads: [] }))
  const face = scene.getObjectByName("clock-face")!
  face.parent!.updateMatrixWorld(true)
  const depths: number[] = []
  face.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry.computeBoundingBox()
    depths.push(mesh.geometry.boundingBox!.max.z)
  })
  expect(depths).toHaveLength(3)
  // The wheel is 0.16 thick; all the paper on it together is about as much again.
  expect(Math.max(...depths)).toBeLessThan(0.36)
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
