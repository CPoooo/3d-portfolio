import { beforeEach, describe, expect, it } from "vitest"

import { cameraPose } from "@/lib/camera"
import { angleDelta, type Vec2 } from "@/lib/walk"
import { coastOf, shoreAt } from "@/components/world/boat/sea"
import { moorAt, sail } from "@/components/world/boat/boat"
import { hullShape } from "@/components/world/boat/hull"
import { MOORING_ANGLE, sea } from "@/components/world/boat/sail-store"
import { baseOf, CHART_BOUNDS, fitChart, onChart, PAPER, paperMatrix, riseAt } from "@/components/world/chart/chart-view"
import { busy, chart, closeChart, goHome, goNow, growth, mooringAt, openChart, sailTo, secondsTo, stepChart, stepCourse, warp, zoomBy, type Dest } from "@/components/world/chart/chart-store"
import { CHART_EDGE, ISLES } from "@/components/world/chart/isles"
import { measure, planRoute, progress } from "@/components/world/chart/route"
import { setClock, world } from "@/components/world/store"
import { CUT, FLIGHT_SECONDS, folding, momentAt, PLAIN, PLANE, SHEET, SKIP_TO } from "@/components/world/travel/flight"
import { fly, flyHome, skip, stepTrip, travel } from "@/components/world/travel/travel-store"

const home = coastOf(0, 0, () => 23)
/** Sundial Island's size and place, from its plan. */
const sundial = coastOf(0, -58, (a) => 78 + 3.5 * Math.sin(3 * a + 0.6) + 2.2 * Math.sin(5 * a + 2))
const others = ISLES.map((i) => coastOf(i.x, i.z, i.shore))
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1])

let clock = 0
beforeEach(() => {
  clock = 0
  setClock(() => clock)
  travel.trip = null
  Object.assign(chart, { pull: 0, goal: 0, fingers: 0, picked: null, course: null, track: [], seen: new Set<Dest>(["home"]) })
  Object.assign(world, { pos: [0, 3], heading: 0, zoom: 1, height: 0, target: null, goal: null })
  world.view = { yaw: 0.7, tilt: 0 }
  sea.water.coasts = [home, ...others]
  Object.assign(sea, { aboard: false, blend: 0 })
  Object.assign(sea.boat, moorAt(home, MOORING_ANGLE))
})

const flyThrough = (dt = 1 / 60) => {
  for (let i = 0; travel.trip && i < 1000; i++) stepTrip(dt)
}

describe("the islands", () => {
  it("stand clear of each other, of Sundial Island and of the edge of the sea", () => {
    const all = [sundial, ...others]
    all.forEach((a, i) => {
      expect(Math.hypot(a.x, a.z) + a.reach).toBeLessThan(CHART_EDGE - 20)
      all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z) - a.reach - b.reach).toBeGreaterThan(40))
    })
  })

  it("fit on the chart whole, at the size they are drawn", () => {
    for (const c of others) {
      const r = c.reach * growth(c.reach)
      expect(c.x - r).toBeGreaterThan(CHART_BOUNDS.x0)
      expect(c.x + r).toBeLessThan(CHART_BOUNDS.x1)
      expect(c.z - r).toBeGreaterThan(CHART_BOUNDS.z0)
      expect(c.z + r).toBeLessThan(CHART_BOUNDS.z1)
    }
  })
})

describe("the way there", () => {
  for (const [name, main] of [["today's island", home], ["Sundial Island", sundial]] as const)
    it(`goes round every beach, with ${name} at home`, () => {
      const coasts = [main, ...others]
      const docks = [moorAt(main, MOORING_ANGLE), ...others.map((c, i) => moorAt(c, ISLES[i].moor))]
      for (const a of docks)
        for (const b of docks) {
          if (a === b) continue
          const route = planRoute([a.x, a.z], [b.x, b.z], coasts, CHART_EDGE)
          expect(dist(route.points[0], [a.x, a.z])).toBeLessThan(0.01)
          expect(dist(route.points.at(-1)!, [b.x, b.z])).toBeLessThan(0.01)
          // A detour, not a tour.
          expect(route.length).toBeLessThan(dist([a.x, a.z], [b.x, b.z]) * 1.9 + 40)
          for (const [x, z] of route.points) {
            expect(Math.hypot(x, z)).toBeLessThan(CHART_EDGE)
            for (const c of coasts) expect(Math.hypot(x - c.x, z - c.z) - shoreAt(c, Math.atan2(x - c.x, -(z - c.z)))).toBeGreaterThan(1.4)
          }
        }
    })

  it("is quick enough to work out between two frames", () => {
    const start = performance.now()
    for (let i = 0; i < 10; i++) planRoute([20, 20], [-180, -160], [sundial, ...others], CHART_EDGE)
    expect((performance.now() - start) / 10).toBeLessThan(40)
  })

  it("knows how far along you are, even off to the side", () => {
    const route = measure([[0, 0], [0, 60], [60, 60]])
    expect(route.length).toBeCloseTo(120)
    const p = progress(route, [5, 30], 24)
    expect(p.along).toBeCloseTo(30, 0)
    expect(p.off).toBeCloseTo(5, 0)
  })

  it("can be sailed: following the ribbon ends at the island, and the ribbon goes away", () => {
    sea.aboard = true
    sailTo("commits")
    let t = 0
    for (; chart.course && t < 60; t += 1 / 60) {
      const { route, made } = chart.course
      const [tx, tz] = route.points[Math.min(route.points.length - 1, Math.round(made / 1.5) + 6)]
      // Up on the stick, with the camera behind where you want to go.
      sail(sea.boat, { dir: [0, -1], throttle: 1 }, Math.atan2(tx - sea.boat.x, tz - sea.boat.z) + Math.PI, sea.water, 1 / 60)
      stepCourse()
    }
    expect(chart.course).toBeNull()
    expect(dist([sea.boat.x, sea.boat.z], [mooringAt("commits").x, mooringAt("commits").z])).toBeLessThan(12)
    expect(chart.seen.has("commits")).toBe(true)
    // What it promised is what it took.
    Object.assign(sea.boat, moorAt(home, MOORING_ANGLE))
    expect(Math.abs(secondsTo("commits") - t)).toBeLessThan(4)
  })

  it("turns you to face it, so pushing up follows it", () => {
    sea.aboard = true
    sailTo("arcade")
    const [x, z] = chart.course!.route.points[10]
    expect(angleDelta(world.view.yaw + Math.PI, Math.atan2(x - sea.boat.x, z - sea.boat.z))).toBeCloseTo(0, 5)
  })

  it("is laid again when you wander off", () => {
    sea.aboard = true
    sailTo("arcade")
    const { route } = chart.course!
    Object.assign(sea.boat, { x: 120, z: 60 })
    stepCourse()
    expect(chart.course!.route).not.toBe(route)
    expect(dist(chart.course!.route.points[0], [120, 60])).toBeLessThan(0.01)
  })
})

describe("the rising view", () => {
  const screens = [[390, 844], [430, 932], [844, 390], [1440, 900]] as const
  const pose = cameraPose({ pos: [30, 40], yaw: 2.2, tilt: 0, zoom: 1, lean: 1, intro: 1, shot: "portrait", frame: [0, 0], blockers: [] })
  const base = baseOf(pose.position, pose.aim, pose.fov)

  it("starts exactly where the camera was", () => {
    const r = riseAt(0, base, fitChart(390, 844), 844, -0.35)
    r.position.forEach((v, i) => expect(v).toBeCloseTo(pose.position[i], 4))
    r.aim.forEach((v, i) => expect(v).toBeCloseTo(pose.aim[i], 4))
  })

  it("moves without a jump, and only ever climbs", () => {
    const fit = fitChart(390, 844)
    let last = riseAt(0, base, fit, 844, -0.35)
    for (let i = 1; i <= 400; i++) {
      const r = riseAt(i / 400, base, fit, 844, -0.35)
      const step = Math.hypot(...r.position.map((v, k) => v - last.position[k]))
      expect(step).toBeLessThan(Math.max(1, last.position[1] * 0.05))
      expect(r.position[1]).toBeGreaterThanOrEqual(last.position[1] - 1e-6)
      last = r
    }
  })

  it("lays the paper exactly on the sea the camera sees", () => {
    for (const [w, h] of screens)
      for (const pull of [PAPER.from, 0.65, 0.75]) {
        const fit = fitChart(w, h)
        const { position, aim, up, paper } = riseAt(pull, base, fit, h, -0.35)
        // Looking straight down by now, so the camera is a plain scale and turn.
        expect(Math.hypot(position[0] - aim[0], position[2] - aim[2])).toBeLessThan(1e-6)
        const [a, b, c, d, e, f] = paperMatrix(paper, fit)
        const k = h / (2 * Math.tan((base.fov * Math.PI) / 360) * (position[1] - aim[1]))
        for (const spot of [[0, 0], [23, 0], [60, -50], [-120, 90]] as Vec2[]) {
          const [dx, dz] = [spot[0] - aim[0], spot[1] - aim[2]]
          // Screen down is away from `up`; screen right is a quarter turn from it.
          const seen: Vec2 = [w / 2 + k * (dx * -up[2] + dz * up[0]), h / 2 - k * (dx * up[0] + dz * up[2])]
          const [x, y] = onChart(spot, fit, w, h)
          const [px, py] = [x - w / 2, y - h / 2]
          expect(a * px + c * py + e + w / 2).toBeCloseTo(seen[0], 1)
          expect(b * px + d * py + f + h / 2).toBeCloseTo(seen[1], 1)
        }
      }
  })

  it("ends north up, with the whole chart on screen", () => {
    for (const [w, h] of screens) {
      const fit = fitChart(w, h)
      const { paper } = riseAt(1, base, fit, h, -0.35)
      expect(paper.scale).toBeCloseTo(1, 5)
      expect(angleDelta(paper.turn, 0)).toBeCloseTo(0, 5)
      expect(paper.share).toBe(1)
      for (const p of [[CHART_BOUNDS.x0, CHART_BOUNDS.z0], [CHART_BOUNDS.x1, CHART_BOUNDS.z1]] as Vec2[]) {
        const [x, y] = onChart(p, fit, w, h)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(w)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(h)
      }
    }
  })
})

describe("opening the chart", () => {
  const settle = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      clock += 1000 / 60
      stepChart(1 / 60)
    }
  }

  it("is only zoom until you've zoomed right out", () => {
    zoomBy(1.4)
    expect(world.zoom).toBeCloseTo(1.4)
    expect(chart.pull).toBe(0)
  })

  it("opens when you let go far enough up, and falls back when you don't", () => {
    zoomBy(2)
    zoomBy(1.1)
    expect(chart.pull).toBeGreaterThan(0)
    settle(1.5)
    expect(chart.pull).toBe(0)
    zoomBy(2.6)
    zoomBy(1.2)
    settle(2)
    expect(chart.pull).toBe(1)
  })

  it("waits for as long as two fingers hold it", () => {
    chart.fingers = 2
    zoomBy(2.6)
    const { pull } = chart
    settle(3)
    expect(chart.pull).toBe(pull)
    chart.fingers = 0
    settle(2)
    expect(chart.pull).toBe(1)
  })

  it("comes back down with the opposite pinch", () => {
    openChart()
    settle(2)
    expect(chart.pull).toBe(1)
    for (let i = 0; i < 12; i++) zoomBy(0.88)
    settle(2)
    expect(chart.pull).toBe(0)
    expect(world.zoom).toBeLessThan(2)
  })

  it("closes on a small pinch down, and stays open on a twitch", () => {
    openChart()
    settle(2)
    zoomBy(0.97)
    settle(1)
    expect(chart.pull).toBe(1)
    zoomBy(0.8)
    expect(chart.pull).toBeGreaterThan(0.5)
    settle(2)
    expect(chart.pull).toBe(0)
  })

  it("keeps you still while it's open", () => {
    openChart()
    settle(1)
    expect(busy()).toBe(true)
    closeChart()
    settle(2)
    expect(busy()).toBe(false)
  })

  it("keeps a boat at the beach of an island drawn bigger than life", () => {
    for (const id of ["home", "arcade", "phone", "commits"] as Dest[]) {
      const m = mooringAt(id)
      const c = sea.water.coasts[["home", "phone", "arcade", "commits"].indexOf(id)]
      const [x, z] = warp([m.x, m.z])
      expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThan(shoreAt(c, Math.atan2(m.x - c.x, -(m.z - c.z))) * growth(c.reach))
    }
    // Moving out from an island never folds back on itself.
    let last = 0
    for (let r = 0; r < 120; r += 0.5) {
      const d = Math.hypot(...warp([r, 0]))
      expect(d).toBeGreaterThanOrEqual(last)
      last = d
    }
  })
})

describe("the flight", () => {
  it("has no jump except behind the cloud", () => {
    let last = momentAt(0)
    for (let t = 1 / 240; t < FLIGHT_SECONDS; t += 1 / 240) {
      const m = momentAt(t)
      if (t - 1 / 240 < CUT && t >= CUT) {
        expect(m.cloud).toBeGreaterThan(0.99)
        expect(last.cloud).toBeGreaterThan(0.99)
      } else {
        expect(Math.abs(m.lift - last.lift)).toBeLessThan(0.35)
        expect(Math.abs(m.fold - last.fold)).toBeLessThan(0.03)
        expect(Math.abs(m.pitch - last.pitch)).toBeLessThan(0.03)
      }
      last = m
    }
    expect(last).toMatchObject({ along: 0, pitch: 0 })
    expect(last.lift).toBeLessThan(0.01)
    expect(FLIGHT_SECONDS).toBeLessThanOrEqual(2.1)
  })

  it("folds from the sheet it started as into the plane, and nothing tears", () => {
    for (const from of [SHEET, hullShape])
      for (const u of [0, 0.5, 1])
        for (const v of [0, 0.3, 1]) {
          expect(folding(from, 0)(u, v)).toEqual(from(u, v))
          expect(folding(from, 1)(u, v)).toEqual(PLANE(u, v))
          // Both halves share the keel.
          expect(folding(from, 0.4)(u, 0)[0]).toBeCloseTo(0, 5)
        }
  })

  it("takes you home from anywhere, on foot", () => {
    world.pos = [15, -9]
    flyHome()
    expect(busy()).toBe(true)
    flyThrough()
    expect(travel.trip).toBeNull()
    expect(world.pos).toEqual([0, 3.4])
    expect(sea.aboard).toBe(false)
  })

  it("takes you home from the sea, and brings the boat", () => {
    goNow("arcade")
    flyThrough()
    expect(sea.aboard).toBe(true)
    expect(dist([sea.boat.x, sea.boat.z], [mooringAt("arcade").x, mooringAt("arcade").z])).toBeLessThan(0.01)
    expect(world.pos).toEqual([sea.boat.x, sea.boat.z])
    goHome()
    flyThrough()
    expect(sea.aboard).toBe(false)
    expect(sea.blend).toBe(0)
    expect(world.pos).toEqual([0, 3.4])
    expect(dist([sea.boat.x, sea.boat.z], [mooringAt("home").x, mooringAt("home").z])).toBeLessThan(0.01)
  })

  it("gets there on the slowest phone, and always shows the landing", () => {
    flyHome()
    let landed = 0
    for (let i = 0; travel.trip; i++) {
      stepTrip(0.1)
      if (travel.trip?.cut) landed++
      expect(i).toBeLessThan(60)
    }
    expect(landed).toBeGreaterThan(4)
  })

  it("can be skipped, once, straight to the landing", () => {
    flyHome()
    stepTrip(0.2)
    skip()
    stepTrip(1 / 60)
    expect(travel.trip!.cut).toBe(true)
    expect(travel.trip!.t).toBeGreaterThanOrEqual(SKIP_TO - 0.01)
    flyThrough()
    expect(world.pos).toEqual([0, 3.4])
  })

  it("is a plain fade for people who turn motion off", () => {
    fly({ to: { pos: [5, 5], heading: 1 } }, true)
    for (let t = 0; travel.trip; t += 1 / 60) {
      stepTrip(1 / 60)
      expect(travel.moment).toMatchObject({ fold: 0, lift: 0, along: 0 })
      expect(t).toBeLessThan(PLAIN.seconds + 0.1)
    }
    expect(world.pos).toEqual([5, 5])
  })

  it("won't start a second trip in the air", () => {
    expect(flyHome()).toBe(true)
    expect(flyHome()).toBe(false)
  })

  it("lands facing the way it says, with the camera behind", () => {
    goNow("phone")
    flyThrough()
    expect(angleDelta(world.view.yaw, sea.boat.heading + Math.PI)).toBeCloseTo(0, 5)
  })
})
