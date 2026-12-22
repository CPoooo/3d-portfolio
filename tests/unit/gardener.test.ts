import { describe, expect, it } from "vitest"

import {
  GARDENER_RADIUS,
  GARDENER_START,
  gardenDistance,
  gardenerPose,
  NOTICE,
  REST,
  ROUND,
  SHED,
  SPOTS,
  stepGardener,
  type GardenerInput,
  type GardenerState,
} from "@/lib/gardener"
import { angleDelta, CHARACTER_RADIUS, dist, FOOTPRINT, type Vec2 } from "@/lib/walk"
import { biomeAt, buildPlaces } from "@/lib/world"

const FAR: GardenerInput = { visitor: [100, 100], resting: false }
const at = (clock: number, time = 0) => gardenerPose({ time, clock, attention: 0, seen: 0 }, FAR)
const DT = 1 / 60
const round = Array.from({ length: Math.ceil(ROUND * 60) }, (_, i) => i * DT)
/** Its shed's footprint, for the pad scenery.tsx flattens under a place (footprint + 1.2). */
const SHED_PAD = 1 + 1.2

/** Run it for `seconds` from a state. */
function run(s: GardenerState, seconds: number, input: GardenerInput) {
  for (let t = 0; t < seconds; t += DT) s = stepGardener(s, DT, input)
  return s
}

describe("the round", () => {
  it("is the same on every visit, and starts again without a jump", () => {
    for (const t of [0, 3.3, ROUND / 2]) expect(at(t + ROUND).position).toEqual(at(t).position.map((n) => expect.closeTo(n, 6)))
    expect(dist(at(ROUND - 1e-4).position, at(0).position)).toBeLessThan(0.01)
  })
  it("waters every bed once, standing still and facing it", () => {
    const watered = new Set<number>()
    for (const t of round) {
      const p = at(t)
      if (p.pour < 0.01) continue
      const i = SPOTS.findIndex((s) => dist(s.stand, p.position) < 1e-9)
      expect(i).toBeGreaterThanOrEqual(0)
      watered.add(i)
      const { stand, bed } = SPOTS[i]
      expect(Math.abs(angleDelta(p.heading, Math.atan2(bed[0] - stand[0], bed[1] - stand[1])))).toBeLessThan(1e-6)
    }
    expect(watered.size).toBe(SPOTS.length)
  })
  it("moves and turns smoothly, and never faster than a stroll", () => {
    let prev = at(0)
    for (const t of round.slice(1)) {
      const p = at(t)
      expect(dist(p.position, prev.position) / DT).toBeLessThan(2)
      expect(Math.abs(angleDelta(prev.heading, p.heading))).toBeLessThan(0.16)
      for (const k of ["pitch", "roll", "turn", "nod", "tilt", "reach", "hop", "leaves"] as const)
        expect(Math.abs(p[k] - prev[k]), `${k} at ${t.toFixed(2)}`).toBeLessThan(0.12)
      p.flowers.forEach((f, i) => expect(Math.abs(f - prev.flowers[i])).toBeLessThan(0.06))
      prev = p
    }
  })
  it("walks forwards", () => {
    let prev = at(0)
    for (const t of round.slice(1)) {
      const p = at(t)
      const d: Vec2 = [p.position[0] - prev.position[0], p.position[1] - prev.position[1]]
      if (Math.hypot(...d) > 1e-3) expect(d[0] * Math.sin(p.heading) + d[1] * Math.cos(p.heading)).toBeGreaterThan(0)
      prev = p
    }
  })
  it("leaves each bed happier than it found it", () => {
    SPOTS.forEach((_, i) => {
      const heights = round.map((t) => at(t).flowers[i])
      expect(Math.min(...heights)).toBeGreaterThan(0.3)
      expect(Math.max(...heights)).toBeGreaterThan(1)
    })
  })
})

describe("staying out of the way", () => {
  const places = buildPlaces()
  // The landing plaza's flat pad is 3 wide (scenery.tsx padsFor).
  const pads = [
    { position: [0, 0] as Vec2, r: 3 },
    { position: SHED, r: SHED_PAD },
    ...places.map((p) => ({ position: p.position, r: FOOTPRINT[p.landmark] + 1.2 })),
  ]
  it("never crosses a place's pad", () => {
    for (const t of round)
      for (const pad of pads) expect(dist(at(t).position, pad.position), `${pad.position} at ${t}`).toBeGreaterThan(pad.r)
  })
  it("plants no bed on a pad either, and stays in the meadow", () => {
    for (const { bed } of SPOTS) {
      for (const pad of pads) expect(dist(bed, pad.position)).toBeGreaterThan(pad.r)
      expect(biomeAt(...bed)).toBe("meadow")
    }
  })
  it("never treads on its flowers", () => {
    for (const t of round) for (const { bed } of SPOTS) expect(dist(at(t).position, bed)).toBeGreaterThan(0.7)
  })
  it("rests clear of the shed's walls", () => {
    expect(dist(REST.position, SHED)).toBeGreaterThan(1 + GARDENER_RADIUS)
  })
  it("tells scenery where the garden is", () => {
    for (const { stand, bed } of SPOTS) {
      expect(gardenDistance(stand)).toBeCloseTo(0)
      expect(gardenDistance(bed)).toBeCloseTo(0)
    }
    expect(gardenDistance([0, 0])).toBeGreaterThan(5)
  })
})

describe("when you come near", () => {
  it("stops before it reaches you, wherever you stand on its round", () => {
    for (const t of round.filter((_, i) => i % 45 === 0)) {
      const you = at(t).position
      // It comes from half a round away.
      let s: GardenerState = { ...GARDENER_START, clock: t - ROUND / 2 }
      let closest = Infinity
      for (let k = 0; k < (ROUND / 2 + 4) * 60; k++) {
        s = stepGardener(s, DT, { visitor: you, resting: false })
        closest = Math.min(closest, dist(gardenerPose(s, { visitor: you, resting: false }).position, you))
      }
      expect(closest).toBeGreaterThan(GARDENER_RADIUS + CHARACTER_RADIUS)
      expect(closest).toBeLessThan(NOTICE)
    }
  })
  it("turns to you, looks up, pricks up its leaves, waves once and stops pouring", () => {
    const stand = SPOTS[2].stand
    const start = { ...GARDENER_START, clock: round.find((t) => at(t).pour > 0.99 && dist(at(t).position, stand) < 1e-9)! }
    for (const angle of [0, 1.5, 3, 4.5]) {
      const input = { visitor: [stand[0] + Math.sin(angle) * 2, stand[1] + Math.cos(angle) * 2] as Vec2, resting: false }
      const pose = gardenerPose(run(start, 1.5, input), input)
      expect(Math.abs(angleDelta(pose.heading + pose.turn, angle))).toBeLessThan(0.1)
      expect(pose.nod).toBeLessThan(-0.25)
      expect(pose.leaves).toBeGreaterThan(0.9)
      expect(pose.wave).toBeGreaterThan(0.9)
      expect(pose.pour).toBeLessThan(0.05)
      expect(gardenerPose(run(start, 6, input), input).wave).toBeLessThan(0.05)
    }
  })
  it("goes back to work when you leave", () => {
    const near = { visitor: SPOTS[0].bed, resting: false }
    const held = run({ ...GARDENER_START, clock: 2 }, 5, near)
    expect(run(held, 5, near).clock).toBeCloseTo(held.clock, 1)
    const later = run(held, 5, FAR)
    expect(later.clock - held.clock).toBeGreaterThan(3.5)
    expect(later.seen).toBe(0)
  })
  it("a slow frame can't make it jump", () => {
    const s = stepGardener(GARDENER_START, 5, FAR)
    expect(s.clock - GARDENER_START.clock).toBeCloseTo(0.1)
  })
})

describe("when the last upkeep is too old", () => {
  const resting = { visitor: FAR.visitor, resting: true }
  it("sits by its shed with its leaves down, and waters nothing", () => {
    for (const seconds of [0, 20, 60]) {
      const pose = gardenerPose(run(GARDENER_START, seconds, resting), resting)
      expect(pose.position).toEqual(REST.position)
      expect(pose).toMatchObject({ sit: 1, pour: 0, reach: 0, smile: -1, leaves: -1 })
    }
  })
  it("still looks up at you, without getting up", () => {
    const input = { visitor: [REST.position[0] + 1.5, REST.position[1] + 1] as Vec2, resting: true }
    const pose = gardenerPose(run(GARDENER_START, 1.5, input), input)
    expect(pose.sit).toBe(1)
    expect(pose.heading).toBe(REST.heading)
    expect(Math.abs(pose.smile)).toBeLessThan(0.05)
    expect(pose.nod).toBeLessThan(-0.2)
  })
})
