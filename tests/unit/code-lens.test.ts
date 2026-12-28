import { act, createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import type * as THREE from "three"

import { LENS_NUMBERS, LENS_PARTS } from "@/content/lens"
import { cutCode, inWords, lensFrame, MILL_SIZE, numberIn, partAtHeight, withNumbers } from "@/lib/code-lens"
import { Windmill } from "@/components/world/parts/windmill"
import source from "@/components/world/parts/windmill.tsx?raw"
import { tapAllowed, walkTo, walkToPoint, world, worldStore } from "@/components/world/store"
import { boundsOf, build, fromMiddle, meshes, pointOn } from "./built-model"

/** The code lens (spec 40): the code shown must be the code that draws the piece. */

const file = source.split("\n")
const pieces = LENS_PARTS.filter((p) => p.id !== "speed")

afterEach(() => worldStore.setLens(false))

describe("the code it shows", () => {
  it.each(LENS_PARTS)("is a few real lines of the file, in order: $name", (part) => {
    const lines = cutCode(source, part)
    expect(lines.length).toBeGreaterThan(0)
    expect(lines.length).toBeLessThanOrEqual(8)
    for (const { n, text } of lines) expect(file[n - 1]).toBe(text)
    expect(lines.map((l) => l.n)).toEqual([...new Set(lines.map((l) => l.n))].sort((a, b) => a - b))
  })
  it("names the very piece it is shown for, and no other", async () => {
    const { scene } = await build(createElement(Windmill, { id: "x", accent: "#fff" }))
    const named = new Set<string>()
    scene.traverse((o) => void ((o as THREE.Mesh).isMesh && named.add(o.name)))
    expect([...named].sort()).toEqual(pieces.map((p) => p.id).sort())
    for (const part of pieces) {
      const names = cutCode(source, part).flatMap((l) => /name="(\w+)"/.exec(l.text)?.[1] ?? [])
      expect(new Set(names)).toEqual(new Set([part.id]))
    }
  })
  it("stops the build when a line it names is gone", () => {
    expect(() => cutCode("nothing here", LENS_PARTS[0])).toThrow(/no longer in the file/)
  })
  it("says one short line about each part", () => {
    for (const { say } of LENS_PARTS) expect(say.split(" ").length).toBeLessThanOrEqual(9)
  })
  it("colours a line without losing a letter", () => {
    for (const line of file) expect(inWords(line).map((w) => w.text).join("")).toBe(line)
  })
})

describe("the numbers in it", () => {
  const shown = LENS_PARTS.flatMap((p) => cutCode(source, p)).map((l) => numberIn(l.text)).filter((n) => !!n)
  it("are all there, once each, and start inside their range", () => {
    expect(shown.map((n) => n.name).sort()).toEqual(Object.keys(LENS_NUMBERS).sort())
    for (const n of shown) {
      const { min, max } = LENS_NUMBERS[n.name]
      expect(n.value).toBeGreaterThan(min)
      expect(n.value).toBeLessThan(max)
    }
  })
  it("read as the visitor set them", () => {
    expect(withNumbers("  blades: 8,", { blades: 3 })).toBe("  blades: 3,")
    expect(withNumbers("  lean: 0.17,", { lean: -0.1 * 3 })).toBe("  lean: -0.3,")
    expect(withNumbers("  blades: 8,", {})).toBe("  blades: 8,")
  })
  it("change the real windmill, and closing the lens changes it back", async () => {
    const { scene, step } = await build(createElement(Windmill, { id: "x", accent: "#fff" }))
    const blades = () => meshes(scene, "ExtrudeGeometry").filter((m) => m.name === "blades")
    const leg = () => meshes(scene, "CylinderGeometry").find((m) => m.name === "legs")!
    const leansIn = () => fromMiddle(pointOn(leg(), 0, -2.6, 0)) > fromMiddle(pointOn(leg(), 0, 2.6, 0))
    expect(blades()).toHaveLength(8)
    expect(leansIn()).toBe(true)
    await act(async () => {
      worldStore.openPart("blades")
      worldStore.tune("blades", 3)
      worldStore.tune("lean", -0.17)
    })
    step(0.1)
    expect(blades()).toHaveLength(3)
    expect(leansIn()).toBe(false)
    await act(async () => worldStore.setLens(false))
    step(0.1)
    expect(blades()).toHaveLength(8)
    expect(leansIn()).toBe(true)
  })
})

describe("the picture", () => {
  it("knows how big the windmill is", async () => {
    const { scene } = await build(createElement(Windmill, { id: "x", accent: "#fff" }))
    const { min, max } = boundsOf(scene)
    expect(max.y).toBeLessThan(MILL_SIZE.height)
    expect(max.y).toBeGreaterThan(MILL_SIZE.height - 0.4)
    expect(Math.max(max.x, -min.x)).toBeLessThanOrEqual(MILL_SIZE.half)
  })
  /** Where the page's header ends. */
  const HEADER = 60
  const phones = [[390, 844], [320, 568], [402, 874], [412, 915]]
  it.each(phones)("keeps the whole windmill over the panel on a %i by %i phone, for every part", (width, height) => {
    const free = { top: 68, right: 0, bottom: 256 }
    for (const part of LENS_PARTS) {
      const { look, distance, slide } = lensFrame({ width, height, fov: 52 }, free, part)
      expect(look[1]).toBeCloseTo(MILL_SIZE.height / 2)
      // How many pixels a unit takes at the front of the windmill, which is the nearest it gets.
      const scale = height / 2 / Math.tan((52 * Math.PI) / 360) / (distance - 1)
      const middle = height / 2 - slide[1]
      const longest = 5.3 + 0.95 + LENS_NUMBERS.bladeLength.max / 2
      expect(middle - (longest - MILL_SIZE.height / 2) * scale).toBeGreaterThanOrEqual(HEADER)
      const tall = MILL_SIZE.height * scale
      expect(middle - tall / 2).toBeGreaterThanOrEqual(free.top - 1)
      expect(middle + tall / 2).toBeLessThanOrEqual(height - free.bottom + 1)
      expect(MILL_SIZE.half * 2 * scale).toBeLessThanOrEqual(width)
      // And big: it takes at least two thirds of the room it has, one way or the other.
      expect(Math.max(tall / (height - free.top - free.bottom), (MILL_SIZE.half * 2 * scale) / width)).toBeGreaterThan(0.66)
    }
  })
  it("moves in on the part beside the panel on a wide screen", () => {
    const hub = LENS_PARTS.find((p) => p.id === "hub")!
    const wide = lensFrame({ width: 1440, height: 900, fov: 42 }, { top: 68, right: 450, bottom: 0 }, hub)
    expect(wide.look).toEqual(hub.look)
    expect(wide.slide[0]).toBe(225)
  })
  it("gives a tap between two legs to the legs", () => {
    expect([0.1, 2.5, 5.5].map(partAtHeight)).toEqual(["base", "legs", "blades"])
  })
})

describe("closing it", () => {
  it("takes one tap anywhere else, which does nothing more", () => {
    for (const tap of [() => walkToPoint([3, 3]), () => walkTo("resume", [1, 1])]) {
      world.target = world.goal = null
      worldStore.openPart("hub")
      worldStore.tune("blades", 3)
      tap()
      expect(worldStore.get()).toMatchObject({ lens: false, part: null, tuned: {} })
      expect([world.target, world.goal]).toEqual([null, null])
      // The click that follows the lifted finger is still that tap.
      expect(tapAllowed()).toBe(false)
      world.dragAt = -Infinity
    }
  })
  it("leaves walking alone while nothing is open yet", () => {
    worldStore.setLens(true)
    walkToPoint([3, 3])
    expect(world.target).toEqual([3, 3])
    expect(worldStore.get().lens).toBe(true)
  })
  it("cancels a walk to a place, so no card opens over the code", () => {
    walkTo("resume", [1, 1])
    worldStore.openPart("base")
    expect([world.target, world.goal, world.pendingOpen]).toEqual([null, null, null])
  })
})
