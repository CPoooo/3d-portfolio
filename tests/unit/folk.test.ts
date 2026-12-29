import { createElement } from "react"
import { afterEach, describe, expect, it } from "vitest"
import * as THREE from "three"

import { FOLK_IDS, type FolkId, type Noticed } from "@/content/folk"
import { Folk } from "@/components/world/folk"
import { magsPuppet, ottoPuppet, pimPuppet } from "@/components/world/folk/models"
import { poseMags, poseOtto, posePim } from "@/components/world/folk/poses"
import { makeWay } from "@/components/world/folk/screen"
import { forget, news, talkStore, talkTo } from "@/components/world/folk/talk-store"
import { FOLK_VOICES } from "@/components/world/folk/voices"
import { footprints } from "@/components/world/blockers"
import { labelEls } from "@/components/world/labels"
import { padsFor, scatter, solid } from "@/components/world/scatter"
import { lengthOf, peakOf, render } from "@/components/world/sound-scores"
import { setClock, world, worldStore } from "@/components/world/store"
import { heightAt } from "@/components/world/terrain"
import { BALL_RADIUS } from "@/lib/ball"
import {
  ballHit,
  FOLK_RADIUS,
  newBother,
  newMags,
  newOtto,
  newPim,
  newStare,
  newVisitor,
  newWatch,
  ottoStairs,
  ottoToday,
  OTTO_STARE,
  ranPast,
  stare,
  STARE,
  STARE_AGAIN,
  STILL_FOR,
  stepMags,
  stepOtto,
  stepPim,
  watch,
  WATCHED,
  type PimSees,
  type Scene,
} from "@/lib/folk"
import { seeded } from "@/lib/random"
import { STAIRS } from "@/lib/talk"
import { dist, resolveCollisions, RUN, WALK_SPEED, type Vec2 } from "@/lib/walk"
import { buildPlaces } from "@/lib/world"
import { build, clearModels } from "./built-model"

const DT = 1 / 60
const places = buildPlaces()
const pads = padsFor(places)
const obstacles = [...footprints(places), ...solid(scatter(places, pads))]
const SPOTS = { pim: [3, 6] as Vec2, mags: [-6, 12] as Vec2, otto: [6, -4] as Vec2 }

/** Run something for this many seconds. */
const run = (seconds: number, step: (t: number) => void) => {
  for (let t = 0; t < seconds; t += DT) step(t)
}
const sees = (over: Partial<PimSees> = {}): PimSees => ({
  visitor: { ...newVisitor(), pos: [30, 30] },
  shade: [3, 6],
  shadow: null,
  hit: false,
  talking: false,
  obstacles: [],
  ...over,
})

describe("Pim", () => {
  it("walks to the shade at their own pace, and is late when it spins", () => {
    const pim = newPim([3, 6])
    const s = sees({ shade: [-3, 6] })
    let top = 0
    run(1, () => {
      stepPim(pim, s, DT)
      top = Math.max(top, pim.speed)
    })
    expect(dist(pim.pos, s.shade)).toBeGreaterThan(2)
    run(12, () => {
      stepPim(pim, s, DT)
      top = Math.max(top, pim.speed)
    })
    expect(dist(pim.pos, s.shade)).toBeLessThan(0.3)
    expect(top).toBeLessThan(WALK_SPEED)
  })

  it("goes indoors when somebody runs at them or the ball hits, has a look, and comes out", () => {
    for (const how of ["run", "ball"] as const) {
      const pim = newPim([3, 6])
      const s = sees({ visitor: { pos: [3, 8], speed: how === "run" ? WALK_SPEED * RUN : 0, height: 0 }, hit: how === "ball" })
      stepPim(pim, s, DT)
      s.visitor = { ...s.visitor, pos: [20, 20], speed: 0 }
      s.hit = false
      run(0.6, () => stepPim(pim, s, DT))
      expect(pim.duck).toBeGreaterThan(0.95)
      expect(pim.peek).toBeLessThan(0.05)
      run(2, () => stepPim(pim, s, DT))
      expect(pim.peek).toBeGreaterThan(0.9)
      run(2.5, () => stepPim(pim, s, DT))
      expect(pim.duck).toBeLessThan(0.05)
    }
  })

  it("doesn't mind a walk", () => {
    const pim = newPim([3, 6])
    const s = sees({ visitor: { pos: [3, 7.4], speed: WALK_SPEED, height: 0 } })
    run(2, () => stepPim(pim, s, DT))
    expect(pim.duck).toBe(0)
  })

  it("borrows the shadow of whoever stands still, and never at night", () => {
    const at: Vec2 = [5.5, 6]
    const day = newPim([3, 6])
    const s = sees({ visitor: { pos: at, speed: 0, height: 0 }, shadow: [0, 1] })
    run(9, () => stepPim(day, s, DT))
    expect(day.borrowing).toBe(true)
    expect(dist(day.pos, [5.5, 7.35])).toBeLessThan(0.45)
    // Only for so long.
    run(20, () => stepPim(day, s, DT))
    expect(day.borrowing).toBe(false)
    const night = newPim([3, 6])
    run(9, () => stepPim(night, sees({ visitor: s.visitor }), DT))
    expect(dist(night.pos, [3, 6])).toBeLessThan(0.01)
  })

  it("never walks through a place, a tree or the visitor, however the shade goes", () => {
    const random = seeded(7)
    let tightest = Infinity
    const pim = newPim(SPOTS.pim)
    const s = sees({ obstacles, visitor: { pos: [0, 2], speed: 0, height: 0 }, shadow: [0.6, 0.8] })
    run(400, (t) => {
      // Round and round, wider and wider, straight over the houses.
      const a = t * 0.35
      const r = 4 + (t / 400) * 14
      s.shade = [Math.sin(a) * r, -Math.cos(a) * r]
      if (random() < 0.01) s.visitor.pos = [random() * 20 - 10, random() * 20 - 10]
      stepPim(pim, s, DT)
      for (const o of obstacles) tightest = Math.min(tightest, dist(pim.pos, o.position) - o.radius)
    })
    expect(tightest).toBeGreaterThan(FOLK_RADIUS.pim * 0.55)
    expect(Number.isFinite(pim.heading)).toBe(true)
  })

  it("gets to the shade wherever it stops", () => {
    const random = seeded(11)
    const pim = newPim(SPOTS.pim)
    const s = sees({ obstacles })
    const missed: string[] = []
    for (let i = 0; i < 40; i++) {
      const [a, r] = [random() * Math.PI * 2, 3 + random() * 14]
      s.shade = [Math.sin(a) * r, Math.cos(a) * r]
      const free = resolveCollisions(s.shade, obstacles, FOLK_RADIUS.pim + 0.05)
      run(25, () => stepPim(pim, s, DT))
      if (dist(pim.pos, free) > 1) missed.push(`${s.shade.map((n) => n.toFixed(1))} from ${pim.pos.map((n) => n.toFixed(1))}`)
    }
    expect(missed).toEqual([])
  })

  it("has room to stand, like the others", () => {
    for (const id of FOLK_IDS) for (const o of obstacles) expect(dist(SPOTS[id], o.position), id).toBeGreaterThan(o.radius + 0.4)
  })
})

describe("Mags", () => {
  const at: Vec2 = [-6, 12]
  const looks = (away: number) => ({ visitor: { pos: [at[0], at[1] + away] as Vec2, speed: 0, height: 0 }, at, talking: false, finished: false })

  it("practises when nobody is about, and never gets far", () => {
    const m = newMags()
    let [top, flap] = [0, 0]
    run(20, () => {
      stepMags(m, looks(WATCHED + 6), DT)
      top = Math.max(top, m.hop)
      flap = Math.max(flap, m.wings)
    })
    expect(flap).toBeGreaterThan(0.8)
    expect(top).toBeGreaterThan(0.2)
    expect(top).toBeLessThan(0.5)
  })

  it("was not flapping, if you ask", () => {
    const m = newMags()
    run(6, () => stepMags(m, looks(WATCHED + 6), DT))
    // Caught with both wings in the air.
    run(0.4, () => stepMags(m, looks(5), DT))
    expect(m.wings).toBeGreaterThan(0.8)
    expect(m.hop).toBeLessThan(0.05)
    // And now there's a cloud.
    run(2, () => stepMags(m, looks(5), DT))
    expect(m.wings).toBeLessThan(0.1)
    expect(m.pitch).toBeLessThan(-0.35)
    // Never while somebody is watching.
    run(30, () => {
      stepMags(m, looks(5), DT)
      expect(m.wings).toBeLessThan(0.1)
    })
  })

  it("watches somebody go up", () => {
    const m = newMags(0)
    run(4, () => stepMags(m, looks(4), DT))
    const level = m.pitch
    run(1, () => stepMags(m, { ...looks(4), visitor: { pos: [at[0], at[1] + 4], speed: 0, height: 4 } }, DT))
    expect(m.pitch).toBeLessThan(level - 0.4)
  })
})

describe("Otto", () => {
  it("climbs one stair for each day, whatever the time, and stops at the top", () => {
    const on = (y: number, m: number, d: number, h = 12) => ottoStairs(new Date(y, m - 1, d, h))
    expect(on(2026, 12, 28, 23)).toBe(0)
    expect(on(2026, 12, 29, 0)).toBe(1)
    expect(on(2027, 1, 28)).toBe(31)
    // Over the night the clocks change.
    expect(on(2027, 3, 15, 0)).toBe(77)
    expect(on(2027, 6, 16)).toBe(STAIRS)
    expect(on(2030, 1, 1)).toBe(STAIRS)
    expect(on(2026, 1, 1)).toBe(0)
  })

  it("gets across today's stair by midnight, and rests at the top", () => {
    expect(ottoToday(new Date(2027, 0, 5, 0))).toBe(0)
    expect(ottoToday(new Date(2027, 0, 5, 18))).toBe(0.75)
    expect(ottoToday(new Date(2028, 0, 5, 18))).toBe(0)
  })

  it("takes over a minute to hide, and turns the eyes too late", () => {
    const o = newOtto()
    const s = { visitor: { pos: [4, 0] as Vec2, speed: 0, height: 0 }, at: [0, 0] as Vec2, heading: 0, hit: true }
    run(1, () => stepOtto(o, s, DT))
    expect(o.hidden).toBeGreaterThan(0)
    expect(o.hidden).toBeLessThan(0.02)
    expect(o.yaw).toBeLessThan(0.5)
    run(4, () => stepOtto(o, s, DT))
    expect(o.yaw).toBeCloseTo(Math.PI / 2, 1)
  })
})

describe("what they notice", () => {
  /** Play a scene and collect what was seen. */
  const seen = (seconds: number, play: (t: number, s: Scene) => void) => {
    const w = newWatch()
    const s: Scene = { visitor: newVisitor(), wet: 0, squash: 0, turn: 0, byHand: false }
    const saw: Noticed[] = []
    run(seconds, (t) => {
      play(t, s)
      const what = watch(w, s, DT)
      if (what) saw.push(what)
    })
    return saw
  }
  const jump = (t: number) => Math.max(0, 9 * t - 15 * t * t)

  it("a jump into the sea, and not one onto the grass", () => {
    expect(seen(2, (t, s) => ((s.visitor.height = jump(t)), (s.wet = 0.8)))).toEqual(["landed-in-sea"])
    expect(seen(2, (t, s) => void (s.visitor.height = jump(t)))).toEqual([])
  })

  it("a bounce on the ball, once", () => {
    expect(seen(2, (t, s) => void (s.squash = t < 1 ? 0 : Math.max(0, 1 - (t - 1) * 4)))).toEqual(["bounced"])
  })

  it("a swim, once they are out and dripping, and not a paddle", () => {
    expect(seen(8, (t, s) => void (s.wet = t < 4 ? 1 : 0))).toEqual(["swam"])
    expect(seen(8, (t, s) => void (s.wet = t < 1 ? 1 : 0))).toEqual([])
    expect(seen(8, (t, s) => void (s.wet = t < 6 ? 0.5 : 0))).toEqual([])
  })

  it("a spin of the clock, and neither a small turn nor noon", () => {
    expect(seen(1, (t, s) => ((s.byHand = true), (s.turn = t)))).toEqual(["clock-spun"])
    expect(seen(3, (t, s) => ((s.byHand = true), (s.turn = Math.min(0.3, t * 0.2))))).toEqual([])
    expect(seen(3, (t, s) => void (s.turn = (0.999 + t * 0.001) % 1))).toEqual([])
  })

  it("somebody running past, once each time, and a ball that means it", () => {
    const b = newBother()
    const runner = { pos: [1, 1] as Vec2, speed: WALK_SPEED * RUN, height: 0 }
    expect([1, 2, 3].map(() => ranPast(b, [0, 0], runner, DT))).toEqual([true, false, false])
    expect(ranPast(newBother(), [0, 0], { ...runner, speed: WALK_SPEED }, DT)).toBe(false)
    const ball = { pos: [1.4, 0.85, 0], vel: [-6, 0, 0] }
    const hit = (over: Partial<typeof ball>) => ballHit(newBother(), [0, 0], FOLK_RADIUS.pim, { ...ball, ...over }, BALL_RADIUS, 0, DT)
    expect([hit({}), hit({ vel: [-0.5, 0, 0] }), hit({ pos: [4, 0.85, 0] }), hit({ pos: [1.4, 5, 0] })]).toEqual([true, false, false, false])
  })
})

describe("the stare", () => {
  /** When each stare starts and when it's over, for a visitor who is quiet when `quiet` says so. */
  const play = (seconds: number, quiet: (t: number) => boolean, seen: (t: number) => boolean = () => true) => {
    const s = newStare()
    const [starts, overs]: number[][] = [[], []]
    run(seconds, (t) => {
      const was = s.at
      if (stare(s, quiet(t), seen(t), DT)) overs.push(t)
      if (was < 0 && s.at >= 0) starts.push(t)
    })
    return { starts, overs, s }
  }

  it("comes to somebody who stands about, and not again for minutes", () => {
    const { starts, overs } = play(STILL_FOR + STARE_AGAIN + 30, () => true)
    expect(starts).toHaveLength(2)
    expect(starts[0]).toBeCloseTo(STILL_FOR, 1)
    expect(overs[0] - starts[0]).toBeCloseTo(STARE, 1)
    expect(starts[1] - starts[0]).toBeCloseTo(STARE_AGAIN, 0)
  })

  it("never comes to anybody on the move, and waits until it would be seen", () => {
    expect(play(200, (t) => t % 30 > 1).starts).toEqual([])
    expect(play(100, () => true, (t) => t > 70).starts[0]).toBeCloseTo(70, 1)
  })

  it("breaks off at the first step, once", () => {
    const { overs, s } = play(STILL_FOR + 10, (t) => t < STILL_FOR + 1)
    expect(overs).toHaveLength(1)
    expect(overs[0]).toBeCloseTo(STILL_FOR + 1, 1)
    expect(s.at).toBe(-1)
  })

  it("stops all of them dead with their eyes on the lens, apart from Otto, who is still turning", () => {
    const lens = { yaw: 2.4, up: 0.3 }
    const visitor = { pos: [1, 4] as Vec2, speed: 0, height: 0 }
    const pim = newPim([0, 0])
    const mags = newMags()
    const otto = newOtto()
    const s = sees({ visitor, shade: [-6, 0] })
    run(1, () => stepPim(pim, s, DT))
    const before = { time: pim.time, walked: pim.walked, x: pim.pos[0] }
    run(STARE, () => {
      stepPim(pim, { ...s, lens }, DT)
      stepMags(mags, { visitor, at: [0, 0], talking: false, finished: false, lens }, DT)
      stepOtto(otto, { visitor, at: [0, 0], heading: 0, hit: false, lens }, DT)
    })
    expect({ time: pim.time, walked: pim.walked, x: pim.pos[0] }).toEqual(before)
    for (const who of [pim, mags]) {
      expect(who.gaze).toBeGreaterThan(0.99)
      expect(who.gazeYaw).toBe(lens.yaw)
    }
    expect(otto.yaw).toBeGreaterThan(1)
    expect(otto.yaw).toBeLessThan(lens.yaw - 0.8)
    run(OTTO_STARE - STARE, () => stepOtto(otto, { visitor, at: [0, 0], heading: 0, hit: false, lens }, DT))
    expect(otto.yaw).toBeCloseTo(lens.yaw, 1)
    // And then nothing happened.
    run(1, () => stepPim(pim, s, DT))
    expect(pim.gaze).toBeLessThan(0.01)
    expect(pim.time).toBeGreaterThan(before.time)
  })

  it("points the eyes the right way, whoever they belong to", () => {
    for (const yaw of [-2.4, -0.8, 0, 1.6]) {
      const [up, ahead] = [0.4, new THREE.Vector3()]
      const g = { gaze: 1, gazeYaw: yaw, gazeUp: up }
      const [pim, mags, otto] = [pimPuppet(), magsPuppet(), ottoPuppet()]
      posePim(pim, { ...newPim([0, 0]), ...g }, 0)
      poseMags(mags, { ...newMags(), ...g }, 0)
      poseOtto(otto, { ...newOtto(), ...g, yaw }, 0, 0)
      for (const eyes of [pim.limbs.eyes, mags.limbs.head, otto.limbs.eyes]) {
        eyes.updateWorldMatrix(true, false)
        ahead.set(0, 0, 1).transformDirection(eyes.matrixWorld)
        expect(Math.cos(Math.atan2(ahead.x, ahead.z) - yaw)).toBeGreaterThan(0.97)
        expect(Math.asin(ahead.y)).toBeCloseTo(up, 0)
        expect(ahead.y).toBeGreaterThan(0.2)
      }
    }
  })
})

describe("the models", () => {
  const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute)
  /** Where a limb's points are. */
  const part = <N extends string>(p: { geometry: THREE.BufferGeometry; limbs: Record<N, THREE.Object3D>; pose(): void }, name: N) => {
    const before = Float32Array.from(p.geometry.attributes.position.array)
    p.limbs[name].position.y += 100
    p.pose()
    const moved = p.geometry.attributes.position.array
    const b = new THREE.Box3()
    for (let i = 0; i < before.length; i += 3) if (moved[i + 1] - before[i + 1] > 50) b.expandByPoint(new THREE.Vector3(before[i], before[i + 1], before[i + 2]))
    p.limbs[name].position.y -= 100
    p.pose()
    return b
  }

  it("stand on the ground, in every mood", () => {
    const pim = pimPuppet()
    for (const over of [{}, { duck: 1 }, { duck: 1, peek: 1 }, { speed: 3, walked: 0.4 }]) {
      posePim(pim, { ...newPim([0, 0]), time: 1, ...over }, 0)
      expect(box(pim.geometry).min.y).toBeGreaterThan(-0.08)
      expect(box(pim.geometry).min.y).toBeLessThan(0.05)
    }
    const mags = magsPuppet()
    poseMags(mags, newMags(), 0)
    expect(Math.abs(box(mags.geometry).min.y)).toBeLessThan(0.05)
    const otto = ottoPuppet()
    poseOtto(otto, newOtto(), 0, 0.5)
    expect(Math.abs(box(otto.geometry).min.y)).toBeLessThan(0.05)
  })

  it("put Pim's eyes over the crab, then under the rim, then over it", () => {
    const pim = pimPuppet()
    const [state, middle] = [{ ...newPim([0, 0]), time: 1 }, new THREE.Vector3()]
    posePim(pim, state, 0)
    expect(part(pim, "eyes").getCenter(middle).z).toBeGreaterThan(part(pim, "cup").getCenter(new THREE.Vector3()).z + 0.6)
    posePim(pim, { ...state, duck: 1 }, 0)
    expect(part(pim, "eyes").max.y).toBeLessThan(part(pim, "tea").max.y)
    // All of the crab is in there.
    const [cup, body] = [part(pim, "cup"), part(pim, "body")]
    expect(cup.clone().expandByScalar(0.02).containsBox(body)).toBe(true)
    posePim(pim, { ...state, duck: 1, peek: 1 }, 0)
    expect(part(pim, "eyes").max.y).toBeGreaterThan(part(pim, "cup").max.y + 0.15)
  })

  it("raise Mags's wings out to the sides, and Mags's own left wing to the brow", () => {
    const mags = magsPuppet()
    poseMags(mags, newMags(), 0)
    const folded = part(mags, "wingR").max.y
    poseMags(mags, { ...newMags(), wings: 1 }, 0)
    expect(part(mags, "wingR").max.y).toBeGreaterThan(folded + 0.1)
    expect(part(mags, "wingR").max.x).toBeGreaterThan(1.1)
    expect(part(mags, "wingL").min.x).toBeLessThan(-1.1)
    poseMags(mags, { ...newMags(), brow: 1 }, 0)
    expect(part(mags, "wingL").max.y).toBeGreaterThan(part(mags, "lids").getCenter(new THREE.Vector3()).y)
  })

  it("pull Otto in behind the shell's edge", () => {
    const otto = ottoPuppet()
    poseOtto(otto, { ...newOtto(), hidden: 1 }, 0, 0.5)
    expect(part(otto, "eyes").max.z).toBeLessThan(part(otto, "shell").max.z)
    expect(part(otto, "eyes").max.y).toBeLessThan(part(otto, "shell").max.y)
  })
})

describe("the words on the page", () => {
  const element = (left: number, top: number, width: number, height: number) =>
    ({ style: { visibility: "" }, getBoundingClientRect: () => ({ left, top, right: left + width, bottom: top + height }) }) as unknown as HTMLElement

  it("have place names step aside, and come back when there is room", () => {
    const [near, far] = [element(100, 100, 80, 28), element(300, 100, 80, 28)]
    labelEls.set("near", near)
    labelEls.set("far", far)
    const hidden = () => [near, far].map((el) => el.style.visibility)
    makeWay([element(150, 90, 200 - 60, 20)])
    expect(hidden()).toEqual(["hidden", ""])
    makeWay([element(340, 90, 60, 20)])
    expect(hidden()).toEqual(["", "hidden"])
    makeWay([])
    expect(hidden()).toEqual(["", ""])
    labelEls.clear()
  })
})

describe("on the island", () => {
  const start = { pos: [...world.pos] as Vec2, ball: world.ball }
  afterEach(async () => {
    await clearModels()
    world.pos = start.pos
    world.ball = start.ball
    world.speed = 0
    world.props = []
    worldStore.open(null)
    forget()
  })
  const island = () => createElement(Folk, { ground: (x: number, z: number) => heightAt(x, z, pads), spots: SPOTS, shade: () => SPOTS.pim })
  const meshOf = (scene: THREE.Scene, id: FolkId) => scene.getObjectByName(`folk-${id}`) as THREE.Mesh

  it("cost at most 3 draws and 2,500 triangles each, shadow included", async () => {
    const { scene } = await build(island())
    for (const id of FOLK_IDS) {
      const mesh = meshOf(scene, id)
      const main = mesh.geometry.index!.count / 3
      const shadow = () => mesh.geometry.drawRange.count / 3
      const call = (f: unknown) => (f as () => void)()
      call(mesh.onBeforeShadow)
      expect(shadow()).toBeGreaterThan(300)
      expect(main + shadow()).toBeLessThanOrEqual(2500)
      call(mesh.onAfterShadow)
      expect(shadow()).toBe(Infinity)
      expect(mesh.children).toEqual([])
    }
  })

  it("stand on the ground at their spots, and are left out from far away", async () => {
    const { scene, step } = await build(island())
    step(0.1)
    for (const id of FOLK_IDS) {
      const { x, y, z } = meshOf(scene, id).position
      expect(dist([x, z], SPOTS[id])).toBeLessThan(0.6)
      expect(y).toBeCloseTo(heightAt(x, z, pads), 1)
      expect(meshOf(scene, id).visible).toBe(true)
    }
    const far = await build(createElement(Folk, { ground: () => 0, spots: { ...SPOTS, mags: [0, -90] }, shade: () => SPOTS.pim }))
    expect(meshOf(far.scene, "mags").visible).toBe(false)
  })

  it("stare at whoever stands about, and noticed when the page went away", async () => {
    worldStore.markLanded()
    // In front of the lens, which stands at [0, 5] in here.
    const spots = { ...SPOTS, mags: [0, -5] as Vec2 }
    world.pos = [1.8, -5]
    const { step } = await build(createElement(Folk, { ground: () => 0, spots, shade: () => SPOTS.pim }))
    step(STILL_FOR - 1)
    expect(FOLK_IDS.filter(news)).toEqual([])
    step(1.5 + STARE)
    expect(FOLK_IDS.filter(news)).toEqual(["pim", "mags", "otto"])
    talkTo("mags")
    expect(talkStore.get().parts[0]).toBe("We weren't all looking at something.")
    forget()
    let time = 0
    setClock(() => time)
    step(0.1)
    time += 1000
    step(0.1)
    expect(FOLK_IDS.filter(news)).toEqual([])
    time += 60_000
    step(0.1)
    expect(FOLK_IDS.filter(news)).toEqual(["pim", "mags", "otto"])
    setClock()
  })

  it("say who is near, and answer the ball that hit them", async () => {
    worldStore.markLanded()
    world.pos = [SPOTS.mags[0], SPOTS.mags[1] + 1.8]
    const { step } = await build(island())
    step(0.5)
    expect(talkStore.get().near).toBe("mags")
    world.ball = { pos: [SPOTS.mags[0] + 1.3, 0.85, SPOTS.mags[1]], vel: [-6, 0, 0], squash: 0 }
    step(0.1)
    expect(FOLK_IDS.filter(news)).toEqual(["mags"])
    talkTo("mags")
    expect(talkStore.get().parts[0]).toContain("permit")
    world.pos = [10, 10]
    step(0.1)
    expect(talkStore.get().who).toBeNull()
  })
})

describe("the voices", () => {
  it("are short, never clip, and each has more than one take", () => {
    for (const id of FOLK_IDS) {
      expect(FOLK_VOICES[id].length).toBeGreaterThan(1)
      for (const score of FOLK_VOICES[id]) {
        expect(lengthOf(score)).toBeLessThan(0.9)
        const samples = render(score)
        expect(peakOf(samples)).toBeGreaterThan(0.1)
        expect(samples.every(Number.isFinite)).toBe(true)
      }
    }
  })
})
