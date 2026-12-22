import * as THREE from "three"
import { describe, expect, it } from "vitest"

import { applyPose, buildGardener, buildShed } from "@/components/world/parts/gardener"
import { PALETTE } from "@/components/world/palette"
import { GARDENER_START, gardenerPose, REST, ROUND, SPOTS, stepGardener, type GardenerPose } from "@/lib/gardener"

const input = { visitor: [100, 100] as [number, number], resting: false }
const pose = (clock: number, over: Partial<GardenerPose> = {}) => ({
  ...gardenerPose({ time: clock, clock, attention: 0, seen: 0 }, input),
  ...over,
})
const flat = () => 0
const count = (g: THREE.BufferGeometry) => (g.index ?? g.attributes.position).count / 3

/** Where a skinned mesh's corners really are, on the island. */
function corners(mesh: THREE.SkinnedMesh) {
  mesh.updateMatrixWorld(true)
  mesh.skeleton.update()
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld))
}

describe("the gardener's model", () => {
  const rig = buildGardener()

  it("is thrifty: what a frame draws, shadows included, stays small", () => {
    const drawn = count(rig.robot.geometry) * 2 + count(rig.garden.geometry) + count(buildShed()) * 2
    expect(drawn).toBeLessThan(8500)
  })
  it("takes every colour from the palette", () => {
    const allowed = new Set(Object.values(PALETTE).map((c) => new THREE.Color(c).getHexString()))
    for (const g of [rig.robot.geometry, rig.garden.geometry, buildShed()]) {
      const c = new THREE.Color()
      for (let i = 0; i < g.attributes.color.count; i++) expect(allowed).toContain(c.fromBufferAttribute(g.attributes.color, i).getHexString())
    }
  })
  it("stands on the ground, small, wherever it is in its round", () => {
    for (let t = 0; t < ROUND; t += 1.3) {
      const p = pose(t)
      applyPose(rig, p, flat)
      const at = corners(rig.robot)
      const low = Math.min(...at.map((v) => v.y))
      expect(low, `at ${t}`).toBeGreaterThan(-0.06)
      expect(low - p.hop, `at ${t}`).toBeLessThan(0.03)
      expect(Math.max(...at.map((v) => v.y))).toBeLessThan(2.1)
      for (const v of at) expect(Math.hypot(v.x - p.position[0], v.z - p.position[1])).toBeLessThan(1.3)
    }
  })
  it("pours its water into the bed it's facing", () => {
    let t = 0
    while (pose(t).pour < 0.99) t += 0.05
    const p = pose(t)
    applyPose(rig, p, flat)
    corners(rig.garden)
    const landed = rig.drops.filter((d) => d.position.y < 0.12)
    expect(landed.length).toBeGreaterThan(0)
    for (const d of landed) expect(Math.hypot(d.position.x - SPOTS[0].bed[0], d.position.z - SPOTS[0].bed[1])).toBeLessThan(0.4)
  })
  it("is never culled while any of it could be in view", () => {
    for (let t = 0; t < ROUND; t += 2.7) {
      applyPose(rig, pose(t), flat)
      for (const mesh of [rig.robot, rig.garden])
        for (const v of corners(mesh)) expect(mesh.boundingSphere!.containsPoint(v)).toBe(true)
    }
    applyPose(rig, { ...pose(0), ...REST, sit: 1 }, flat)
    for (const v of corners(rig.robot)) expect(rig.robot.boundingSphere!.containsPoint(v)).toBe(true)
  })
  it("sits on the grass when it rests, not in it", () => {
    const resting = { visitor: input.visitor, resting: true }
    applyPose(rig, gardenerPose(stepGardener(GARDENER_START, 0.1, resting), resting), flat)
    const low = Math.min(...corners(rig.robot).map((v) => v.y))
    expect(low).toBeGreaterThan(-0.08)
    expect(low).toBeLessThan(0.03)
  })
})
