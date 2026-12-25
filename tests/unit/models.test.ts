import { createElement } from "react"
import { beforeAll, describe, expect, it } from "vitest"
import type * as THREE from "three"

import { Windmill } from "@/components/world/parts/windmill"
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
