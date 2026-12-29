import { describe, expect, it } from "vitest"

import { footprints } from "@/components/world/blockers"
import { along, CANYON, COVE, landAt, LOOP, NEEDLE, onNeedle, PATH, plateau, STREAM, streamAt, walkway, wayUp } from "@/components/world/land"
import { plantWilds, WILD_KINDS } from "@/components/world/land-scatter"
import { padsFor, scatter, solid } from "@/components/world/scatter"
import { shorelines } from "@/components/world/shoreline"
import { heightAt, SEA_LEVEL } from "@/components/world/terrain"
import { SPARKS, SPRINGS } from "@/content/sparks"
import { overGround } from "@/lib/camera"
import { inland } from "@/lib/coast"
import { footing } from "@/lib/footing"
import { GLIDE_SINK, GLIDE_SPEED, glideFrame, glideTurn } from "@/lib/glide"
import { GRAVITY } from "@/lib/jump"
import { dist, RUN, WALK_SPEED, type Vec2 } from "@/lib/walk"
import { feetAt } from "@/lib/water"
import { wayAcross } from "@/lib/wayfinder"
import { buildPlaces } from "@/lib/world"

/** Spec 42: the big land. */

const places = buildPlaces()
const pads = padsFor(places)
const wilds = plantWilds(pads)
const things = [...footprints(places), ...solid(scatter(places, pads)), ...wilds.solid]
const floor = (x: number, z: number) => feetAt(landAt(x, z, pads), SEA_LEVEL)
const rays = Array.from({ length: 180 }, (_, i) => (i / 180) * Math.PI * 2)

describe("the ground", () => {
  it("is the old island to the last bit, all round the plaza", () => {
    for (const a of rays) for (let r = 0; r < 19.9; r += 0.7) {
      const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
      if (inland([x, z]) > 3.2) expect(landAt(x, z, pads)).toBe(heightAt(x, z, pads))
    }
  })
  it("goes on from there with no step to trip over", () => {
    for (const a of rays) for (let r = 18; r < 26; r += 0.1) {
      const h = (d: number) => landAt(Math.sin(a) * d, Math.cos(a) * d, pads)
      expect(Math.abs(h(r + 0.1) - h(r))).toBeLessThan(0.16)
    }
  })
  it("keeps every path dry, and gentle enough to walk", () => {
    for (const line of [PATH, LOOP, CANYON]) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      expect(landAt(...b, pads), `${b}`).toBeGreaterThan(line === CANYON && i > line.length - 4 ? SEA_LEVEL : -0.2)
      expect(Math.abs(landAt(...b, pads) - landAt(...a, pads)) / dist(a, b)).toBeLessThan(0.95)
    }
  })
  it("runs the stream downhill all the way to the sea", () => {
    for (let i = 2; i < STREAM.length; i++) expect(landAt(...STREAM[i], pads)).toBeLessThan(landAt(...STREAM[i - 2], pads) + 0.12)
    expect(landAt(...STREAM.at(-1)!, pads)).toBeLessThan(SEA_LEVEL)
    const [way] = [streamAt(-52, -38)!]
    expect(way[0]).toBeLessThan(-0.8)
    expect(streamAt(0, 0)).toBeNull()
  })
  it("has one long shore with the cove in it, and an islet in the cove", () => {
    const [coast, islet, ...more] = shorelines(pads)
    expect(more).toEqual([])
    expect(coast.length).toBeGreaterThan(300)
    for (const p of islet) expect(dist(p, COVE)).toBeLessThan(6)
    for (const shore of [coast, islet]) shore.forEach((p, i) => expect(dist(p, shore[(i + 1) % shore.length])).toBeLessThan(2.4))
    // Its water side is on the left hand, where the surf is laid.
    for (let i = 0; i < coast.length; i += 5) {
      const [a, b] = [coast[i], coast[(i + 2) % coast.length]]
      // Where the stream comes out, and in the cove's narrow mouth, both sides are water.
      if (dist(a, STREAM.at(-1)!) < 14 || (Math.abs(a[0]) < 8 && a[1] < -128)) continue
      const l = dist(a, b)
      const out: Vec2 = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * 1.6, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * 1.6]
      expect(landAt(...out, pads), `${a}`).toBeLessThan(SEA_LEVEL + 0.05)
    }
  })
})

describe("feet on it", () => {
  const go = (from: Vec2, dir: (at: Vec2) => Vec2, steps: number) => {
    let s = { pos: from, y: 0, walled: false }
    let fell = 0
    for (let i = 0; i < steps; i++) {
      const [dx, dz] = dir(s.pos)
      s = footing(s.pos, [s.pos[0] + dx * 0.1, s.pos[1] + dz * 0.1], 0, floor)
      fell = Math.max(fell, s.y)
    }
    return { ...s, fell }
  }
  it("climb the Needle from its foot to its ring", () => {
    const from: Vec2 = [NEEDLE.at[0] + 1, NEEDLE.at[1] + NEEDLE.wide]
    const up = go(from, (at) => {
      const t = onNeedle(...at)
      if (t === null || t === 1) return [0, 0]
      const next = walkway(Math.min(1, t + 0.012))
      const to: Vec2 = [NEEDLE.at[0] + Math.sin(next.angle) * next.radius, NEEDLE.at[1] + Math.cos(next.angle) * next.radius]
      const l = dist(at, to)
      return [(to[0] - at[0]) / l, (to[1] - at[1]) / l]
    }, 4000)
    expect(floor(...up.pos)).toBeGreaterThan(NEEDLE.top - 1.2)
    expect(up.fell).toBeLessThan(0.05)
  })
  it("cannot walk up a cliff, and slide along it", () => {
    // Into the canyon's wall, a little sideways.
    const from = CANYON[14]
    const { pos } = go(from, () => [0.94, 0.34], 200)
    expect(floor(...pos)).toBeLessThan(4)
    expect(dist(pos, from)).toBeGreaterThan(2)
  })
  it("step off a ledge into the air at the height they had", () => {
    const top: Vec2 = [NEEDLE.at[0], NEEDLE.at[1]]
    let [pos, left]: [Vec2, number] = [top, 0]
    for (let i = 0; i < 200 && !left; i++) {
      const s = footing(pos, [pos[0] + 0.1, pos[1]], 0, floor)
      ;[pos, left] = [s.pos, s.y]
    }
    expect(left + floor(...pos)).toBeCloseTo(NEEDLE.top)
    expect(left).toBeGreaterThan(3)
  })
  it("never end up inside the ground, wherever they run", () => {
    const wrong: string[] = []
    for (let i = 0; i < 60; i++) {
      let s = { pos: [Math.sin(i) * 60, -58 + Math.cos(i * 1.7) * 60] as Vec2, y: 0 }
      for (let k = 0; k < 400; k++) {
        const a = i + Math.sin(k / 40) * 2
        const before = floor(...s.pos) + s.y
        const next = footing(s.pos, [s.pos[0] + Math.sin(a) * 0.14, s.pos[1] + Math.cos(a) * 0.14], s.y, floor)
        if (next.y < 0 || floor(...next.pos) > before + 0.5) wrong.push(`${next.pos}`)
        s = { pos: next.pos, y: Math.max(0, next.y - 0.3) }
      }
    }
    expect(wrong).toEqual([])
  })
})

describe("the glider", () => {
  it("flies from the ring of the Needle back to the plaza", () => {
    const from: Vec2 = NEEDLE.at
    const far = dist(from, [0, 0])
    expect((NEEDLE.top / GLIDE_SINK) * GLIDE_SPEED).toBeGreaterThan(far * 2)
  })
  it("catches a fall softly, and lets a rise run out", () => {
    let s = { y: 30, vy: -25 }
    for (let i = 0; i < 60; i++) s = glideFrame(s, 1 / 60)
    expect(s.vy).toBeCloseTo(-GLIDE_SINK, 0)
    expect(glideFrame({ y: 5, vy: 20 }, 1 / 60).y).toBeGreaterThan(5)
    expect(glideFrame({ y: 0.01, vy: -9 }, 0.1).y).toBe(0)
  })
  it("turns toward the stick, and holds its line without one", () => {
    expect(glideTurn([0, 1], null, 1)).toEqual([0, 1])
    let way: Vec2 = [0, 1]
    for (let i = 0; i < 120; i++) way = glideTurn(way, [1, 0], 1 / 60)
    expect(way[0]).toBeCloseTo(1)
  })
})

describe("what stands on it", () => {
  it("is always planted the same", () => {
    const again = plantWilds(pads)
    for (const kind of WILD_KINDS) expect(again[kind]).toEqual(wilds[kind])
  })
  it("is plenty, and the woods are the thickest of it", () => {
    expect(wilds.trees.length).toBeGreaterThan(90)
    expect(wilds.palms.length).toBeGreaterThan(20)
    expect(wilds.cacti.length).toBeGreaterThan(12)
    expect(WILD_KINDS.reduce((n, k) => n + wilds[k].length, 0)).toBeLessThan(2600)
  })
  it("leaves the paths, the springs and the plaza alone", () => {
    for (const { position: [x, z], radius } of wilds.solid) {
      expect(Math.hypot(x, z), `${x} ${z}`).toBeGreaterThan(22)
      for (const line of [PATH, LOOP]) expect(along(x, z, line).gap, `${x} ${z}`).toBeGreaterThan(radius + 0.7)
      for (const { at } of SPRINGS) expect(dist(at as Vec2, [x, z])).toBeGreaterThan(radius + 1.4)
    }
  })
})

describe("sparks and springs", () => {
  it("has twenty-four, each over dry land and inside nothing", () => {
    expect(SPARKS.length).toBe(24)
    for (const [x, z] of SPARKS) {
      expect(landAt(x, z, pads), `${x} ${z}`).toBeGreaterThan(-0.2)
      for (const o of things) expect(dist(o.position, [x, z]), `${x} ${z}`).toBeGreaterThan(o.radius + 0.3)
    }
  })
  it("hangs no spark higher than there is a spring under it to reach", () => {
    for (const [x, z, up] of SPARKS) {
      const spring = SPRINGS.find((s) => dist(s.at as Vec2, [x, z]) < 1)
      expect(up, `${x} ${z}`).toBeLessThan(spring ? spring.up ** 2 / (2 * GRAVITY) + 1.5 : 1.7)
    }
  })
  it("puts springs on level ground", () => {
    for (const { at: [x, z] } of SPRINGS) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      expect(Math.abs(landAt(x + dx, z + dz, pads) - landAt(x, z, pads)), `${x} ${z}`).toBeLessThan(0.55)
  })
})

describe("finding the way across", () => {
  const inside = (at: Vec2) => inland(at) > -1.5
  /** Walk a route on real ground and see where it ends. */
  const walk = (from: Vec2, to: Vec2) => {
    let s = { pos: from, y: 0 }
    const step = WALK_SPEED * RUN * (1 / 30)
    for (const corner of [...wayAcross(from, wayUp(from, to)?.[0] ?? to, floor, things, inside), ...(wayUp(from, to) ?? [])]) {
      for (let i = 0; i < 400 && dist(s.pos, corner) > step; i++) {
        const l = dist(s.pos, corner)
        const next = footing(s.pos, [s.pos[0] + ((corner[0] - s.pos[0]) / l) * step, s.pos[1] + ((corner[1] - s.pos[1]) / l) * step], s.y, floor)
        s = { pos: next.pos, y: Math.max(0, next.y - 0.6) }
      }
    }
    return s.pos
  }
  it("comes home to the plaza from every spark", () => {
    for (const [x, z] of SPARKS) if (dist([x, z], [0, 0]) > 26) expect(dist(walk([x, z], [0, 4]), [0, 4]), `from ${x} ${z}`).toBeLessThan(1)
  })
  it("reaches the cove, the canyon's far end and the ring of the Needle", () => {
    for (const to of [[-13, -117], [58, -101], [0, -64]] as Vec2[]) expect(dist(walk([0, 4], to), to), `to ${to}`).toBeLessThan(1.2)
  }, 20_000)
  it("is quick about it", () => {
    const start = performance.now()
    wayAcross([0, 4], [0, -120], floor, things, inside)
    expect(performance.now() - start).toBeLessThan(400)
  })
})

describe("the view", () => {
  it("doesn't change anywhere near the plaza", () => {
    for (const a of rays) for (const r of [0, 6, 12]) for (const pitch of [0.105, 0.53, 1]) {
      const pos: Vec2 = [Math.sin(a) * r, Math.cos(a) * r]
      expect(overGround(pos, a * 3, pitch, 18, landAt(...pos, pads), (x, z) => (Math.hypot(x, z) < 20 ? landAt(x, z, pads) : 0))).toBe(pitch)
    }
  })
  it("rises over the ground behind the explorer", () => {
    const wall = (x: number, z: number) => (z > 6 ? 8 : 0)
    expect(overGround([0, 0], 0, 0.5, 18, 0, wall)).toBeGreaterThan(0.75)
    expect(overGround([0, 0], Math.PI, 0.5, 18, 0, wall)).toBe(0.5)
  })
  it("knows the plateau from the meadow", () => {
    expect(plateau(50, -54)).toBe(1)
    expect(plateau(0, 0)).toBe(0)
  })
})
