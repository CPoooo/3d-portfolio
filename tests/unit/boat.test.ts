import * as THREE from "three"
import { describe, expect, it } from "vitest"

import {
  ASTERN_SPEED,
  floatOn,
  landingSpot,
  moorAt,
  readHelm,
  sail,
  TOP_SPEED,
  TURN_MAX,
  type Boat,
  type Helm,
} from "@/components/world/boat/boat"
import { hullGeometry, sailGeometry } from "@/components/world/boat/card"
import { along, BOW, BUMPERS, DECK, DRAFT, HALF_BEAM, halfWidth, sheer, STERN } from "@/components/world/boat/hull"
import {
  behindBoat,
  clampSeaTilt,
  followBoat,
  LOOK_HOLD,
  lookTo,
  SEA_PITCH, SEA_PITCH_MIN,
  seaPose,
  SHOW_TURN,
  takeOver,
} from "@/components/world/boat/sea-camera"
import { coastOf, exposureAt, shoreAt, SWELL_GLSL, SWELL_MAX, waterAt, WAVES, type Water } from "@/components/world/boat/sea"
import { FOAM_COUNT, foamRadius, newWake, stepWake } from "@/components/world/boat/wake"
import {
  board,
  canBoard,
  launch,
  MOORING_ANGLE,
  offerStore,
  refreshOffer,
  sea,
  stepAshore,
  viewPos,
} from "@/components/world/boat/sail-store"
import { world } from "@/components/world/store"
import { heightAt, SEA_LEVEL, shoreRadius, type Pad } from "@/components/world/terrain"
import { cameraPose, PITCH_MAX, restingPitch } from "@/lib/camera"
import { readStick } from "@/lib/joystick"
import { angleDelta, FOOTPRINT, WALK_SPEED, ZOOM_MAX, ZOOM_MIN, type Vec2 } from "@/lib/walk"
import { buildPlaces, WALK_RADIUS } from "@/lib/world"

const DEG = Math.PI / 180
const pads: Pad[] = buildPlaces().map((p) => ({ x: p.position[0], z: p.position[1], r: (FOOTPRINT[p.landmark] ?? 1) + 1.2 }))
const island = coastOf(0, 0, (a) => shoreRadius(a, pads))
const EDGE = 90
const at = (t = 0, over: Partial<Water> = {}): Water => ({ coasts: [island], edge: EDGE, t, swell: 1, ...over })
const boatAt = (x: number, z: number, heading = Math.PI, speed = 0): Boat => ({ x, z, heading, speed, turn: 0 })
const AHEAD: Helm = { dir: [0, -1], throttle: 1 }
const RIGHT: Helm = { dir: [1, 0], throttle: 1 }
const NONE: Helm = { dir: [0, 0], throttle: 0 }

/** Sail with the camera doing its job, the way the scene runs it. */
function voyage(boat: Boat, helm: Helm | ((t: number) => Helm), seconds: number, fps = 60, each?: (yaw: number, t: number) => void) {
  const view = takeOver(boat, behindBoat(boat))
  let yaw = behindBoat(boat)
  for (let i = 0; i < seconds * fps; i++) {
    const h = typeof helm === "function" ? helm(i / fps) : helm
    sail(boat, h, yaw, at(i / fps), 1 / fps)
    yaw = followBoat(view, boat, h.throttle > 0, 1 / fps)
    each?.(yaw, (i + 1) / fps)
  }
  return { boat, view, yaw }
}

describe("the water", () => {
  it("stays between the flat sea and its highest crest, everywhere and always", () => {
    let low = Infinity
    let high = 0
    for (let t = 0; t < 60; t += 1.7)
      for (let x = -80; x <= 80; x += 7)
        for (let z = -80; z <= 80; z += 7) {
          const h = waterAt(x, z, at(t))
          low = Math.min(low, h)
          high = Math.max(high, h)
        }
    expect(low).toBeGreaterThanOrEqual(0)
    expect(high).toBeLessThanOrEqual(SWELL_MAX)
    // And it really is a swell, not a flat sheet.
    expect(high).toBeGreaterThan(SWELL_MAX * 0.8)
  })

  it("is flat along the whole beach, so the surf and the waterline stay as they are", () => {
    for (let a = 0; a < 6.28; a += 0.05) {
      const r = shoreAt(island, a) + 2.5
      expect(waterAt(Math.sin(a) * r, -Math.cos(a) * r, at(3))).toBe(0)
    }
  })

  it("is flat while nobody is sailing", () => {
    expect(waterAt(50, 50, at(3, { swell: 0 }))).toBe(0)
  })

  it("measures the beach where the island really has it", () => {
    for (let a = 0; a < 6.28; a += 0.037) expect(Math.abs(shoreAt(island, a) - shoreRadius(a, pads))).toBeLessThan(0.05)
  })

  it("is drawn from the same numbers the hull floats on", () => {
    // Run the shader's own text as JavaScript and compare it with waterAt at open sea.
    const body = SWELL_GLSL.slice(SWELL_GLSL.indexOf("{") + 1, SWELL_GLSL.indexOf("return s;"))
      .replace("vec3 s = vec3(", "let s = [")
      .replace(/, 0\.0, 0\.0\);/, ", 0, 0];")
      .replace("float a;", "let a;")
      .replace(/s \+= vec3\((.*?sin\(a\)), (.*?cos\(a\)), (.*?cos\(a\))\);/g, "s[0] += $1; s[1] += $2; s[2] += $3;")
      .replace(/\b(sin|cos)\(/g, "Math.$1(")
    const run = new Function("p", "t", `${body} return s`) as (p: { x: number; y: number }, t: number) => number[]
    for (const [x, z, t] of [[60, 10, 0], [-55, 33, 4.2], [12, -70, 91]]) {
      const [h, dx, dz] = run({ x, y: z }, t)
      expect(exposureAt(x, z, [island])).toBe(1)
      expect(h).toBeCloseTo(waterAt(x, z, at(t)), 4)
      const e = 1e-3
      expect(dx).toBeCloseTo((waterAt(x + e, z, at(t)) - waterAt(x - e, z, at(t))) / (2 * e), 3)
      expect(dz).toBeCloseTo((waterAt(x, z + e, at(t)) - waterAt(x, z - e, at(t))) / (2 * e), 3)
    }
    expect(WAVES).toHaveLength(3)
  })
})

describe("the hull", () => {
  it("has a square stern, a full middle and a closed bow", () => {
    expect(halfWidth(1)).toBe(0)
    expect(halfWidth(0)).toBeGreaterThan(0.5)
    expect(halfWidth(0.42)).toBeGreaterThan(halfWidth(0))
    for (let u = 0; u <= 1; u += 0.05) expect(sheer(u)).toBeGreaterThan(DECK + 0.3)
  })

  it("never shows water inside, on any wave, at any speed or lean", () => {
    let driest = Infinity
    for (let t = 0; t < 40; t += 0.45)
      for (let heading = 0; heading < 6.28; heading += 0.7)
        for (const turn of [-TURN_MAX, 0, TURN_MAX]) {
          const b = { ...boatAt(55, 20, heading, TOP_SPEED), turn }
          const f = floatOn(b, at(t))
          for (let u = 0.05; u <= 0.9; u += 0.17)
            for (const side of [-1, 0, 1]) {
              const fore = along(u)
              const port = halfWidth(u) * 0.85 * side
              const x = b.x + Math.sin(heading) * fore + Math.cos(heading) * port
              const z = b.z + Math.cos(heading) * fore - Math.sin(heading) * port
              const deck = f.y + DECK + fore * Math.sin(f.pitch) + port * Math.sin(f.roll)
              driest = Math.min(driest, deck - waterAt(x, z, at(t)))
            }
        }
    expect(driest).toBeGreaterThan(0)
  })

  it("moves smoothly on the swell: no jump between frames", () => {
    const b = boatAt(50, 0, 1, TOP_SPEED)
    let last = floatOn(b, at(0))
    for (let i = 1; i < 1200; i++) {
      b.x += (Math.sin(1) * TOP_SPEED) / 60
      b.z += (Math.cos(1) * TOP_SPEED) / 60
      if (Math.hypot(b.x, b.z) > 85) b.x = -30
      const f = floatOn(b, at(i / 60))
      if (b.x !== -30) {
        expect(Math.abs(f.y - last.y)).toBeLessThan(0.04)
        expect(Math.abs(f.pitch - last.pitch)).toBeLessThan(0.02)
        expect(Math.abs(f.roll - last.roll)).toBeLessThan(0.02)
      }
      last = f
    }
  })

  it("sits level enough to stand in", () => {
    for (let t = 0; t < 60; t += 0.3) {
      const f = floatOn(boatAt(60, 0, t), at(t))
      expect(Math.abs(f.pitch)).toBeLessThan(10 * DEG)
      expect(Math.abs(f.roll)).toBeLessThan(10 * DEG)
    }
  })

  it("leans into the turn", () => {
    const calm = at(0, { swell: 0 })
    const straight = floatOn(boatAt(60, 0, 0, TOP_SPEED), calm).roll
    const left = floatOn({ ...boatAt(60, 0, 0, TOP_SPEED), turn: TURN_MAX }, calm).roll
    // Port side up is a lean to starboard, so a left turn lowers it.
    expect(left - straight).toBeLessThan(-0.1)
  })
})

describe("the picture of it", () => {
  it("shows card from every side you can see it from, never the see-through back of a sheet", () => {
    const boat = new THREE.Mesh(hullGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    const ray = new THREE.Raycaster()
    let hits = 0
    const look = (from: THREE.Vector3, dir: THREE.Vector3) => {
      ray.set(from, dir)
      const [first] = ray.intersectObject(boat)
      if (!first) return
      hits++
      expect(first.face!.normal.dot(dir)).toBeLessThan(1e-3)
    }
    for (let z = STERN + 0.13; z < BOW - 0.3; z += 0.21) {
      for (const side of [1, -1])
        for (let y = 0.03; y < 1; y += 0.17) look(new THREE.Vector3(side * 5, y, z), new THREE.Vector3(-side, 0, 0))
      for (let x = -1; x <= 1; x += 0.23) look(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0))
    }
    for (let x = -0.6; x <= 0.6; x += 0.17) look(new THREE.Vector3(x, 0.3, -9), new THREE.Vector3(0, 0, 1))
    expect(hits).toBeGreaterThan(300)
  })

  it("matches the hull the water knows, and stays cheap", () => {
    const g = hullGeometry()
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    expect(min.y).toBeCloseTo(-DRAFT)
    expect(max.x).toBeCloseTo(-min.x, 5)
    expect(max.x).toBeGreaterThan(HALF_BEAM)
    expect(max.x).toBeLessThan(HALF_BEAM + 0.2)
    expect(Math.abs(min.z - STERN)).toBeLessThan(0.15)
    expect(Math.abs(max.z - BOW)).toBeLessThan(0.15)
    expect(g.index!.count / 3 + sailGeometry().index!.count / 3).toBeLessThan(5000)
  })
})

describe("steering", () => {
  it("reads keys first, then the stick", () => {
    expect(readHelm(["w"], { dir: [1, 0], speed: 1 })).toEqual({ dir: [0, -1], throttle: 1 })
    expect(readHelm([], readStick(0, -52))).toEqual({ dir: [0, -1], throttle: 1 })
    expect(readHelm([], readStick(3, 0)).throttle).toBe(0)
    expect(readHelm([], { dir: [0, 0], speed: 0 }).throttle).toBe(0)
  })

  it("answers within a fifth of a second and reaches full speed in a few", () => {
    const b = boatAt(0, 60)
    sail(b, RIGHT, 0, at(), 0.2)
    expect(Math.abs(b.turn)).toBeGreaterThan(0.3)
    const c = boatAt(-60, 0, Math.PI)
    voyage(c, AHEAD, 3)
    expect(c.speed).toBeGreaterThan(TOP_SPEED * 0.9)
    expect(TOP_SPEED).toBeGreaterThan(WALK_SPEED * 1.35)
  })

  it("sails away from the camera on up, whichever way the camera faces", () => {
    for (const yaw of [0, 1, 2.5, -2]) {
      const b = boatAt(60, 0, yaw + Math.PI + 1)
      // Two seconds, so no course gets as far as the edge or the island.
      for (let i = 0; i < 120; i++) sail(b, AHEAD, yaw, at(), 1 / 60)
      expect(Math.abs(angleDelta(b.heading, yaw + Math.PI))).toBeLessThan(1 * DEG)
    }
  })

  it("turns right when the stick goes right, seen from behind", () => {
    const b = boatAt(0, 60, Math.PI)
    voyage(b, RIGHT, 0.8)
    // Heading -z to begin with, so right is +x.
    expect(Math.sin(b.heading)).toBeGreaterThan(0.4)
    expect(b.x).toBeGreaterThan(0)
  })

  it("holds a course: no wobble after a turn", () => {
    const b = boatAt(60, 0, 0, 8)
    let crossed = 0
    let last = 0
    for (let i = 0; i < 240; i++) {
      sail(b, AHEAD, 0, at(), 1 / 60)
      const off = angleDelta(b.heading, Math.PI)
      if (last && Math.abs(off) > 0.5 * DEG && Math.sign(off) !== Math.sign(last)) crossed++
      if (Math.abs(off) > 0.5 * DEG) last = off
    }
    expect(crossed).toBeLessThanOrEqual(1)
  })

  it("slows, then backs off gently when the stick is pulled back", () => {
    const b = boatAt(60, 0, Math.PI, TOP_SPEED)
    voyage(b, { dir: [0, 1], throttle: 1 }, 4)
    expect(b.speed).toBeLessThan(-ASTERN_SPEED * 0.9)
    expect(b.speed).toBeGreaterThanOrEqual(-ASTERN_SPEED)
    expect(Math.abs(angleDelta(b.heading, Math.PI))).toBeLessThan(1 * DEG)
  })

  it("glides to a full stop when let go", () => {
    const b = boatAt(70, 0, Math.PI, TOP_SPEED)
    voyage(b, NONE, 8)
    expect(b.speed).toBe(0)
  })

  it("sails the same course at 20, 30, 60 and 120 frames a second", () => {
    const course = (t: number): Helm => (t < 2 ? AHEAD : t < 4 ? RIGHT : AHEAD)
    const ends = [20, 30, 60, 120].map((fps) => voyage(boatAt(-50, 45), course, 6, fps).boat)
    for (const e of ends) {
      expect(Math.hypot(e.x - ends[3].x, e.z - ends[3].z)).toBeLessThan(1.2)
      expect(Math.abs(angleDelta(e.heading, ends[3].heading))).toBeLessThan(4 * DEG)
    }
  })
})

describe("keeping off the beach", () => {
  const keelClear = (b: Boat) =>
    BUMPERS.every(({ at: fore }) => heightAt(b.x + Math.sin(b.heading) * fore, b.z + Math.cos(b.heading) * fore, pads) < SEA_LEVEL - DRAFT)

  it("never touches sand, from any side, however you ram it", () => {
    for (let a = 0; a < 6.28; a += 0.26)
      for (const aim of [0, 0.5, -1]) {
        const b = boatAt(Math.sin(a) * 45, -Math.cos(a) * 45)
        const home = Math.atan2(-b.x, -b.z) + aim
        b.heading = home
        for (let i = 0; i < 60 * 7; i++) {
          sail(b, AHEAD, home - Math.PI, at(i / 60), 1 / 60)
          expect(keelClear(b)).toBe(true)
        }
      }
  })

  it("slides along instead of sticking: a glancing hit keeps moving", () => {
    const b = boatAt(0, 40, Math.PI - 0.9)
    const start = [b.x, b.z]
    for (let i = 0; i < 60 * 6; i++) sail(b, AHEAD, b.heading - Math.PI, at(i / 60), 1 / 60)
    expect(b.speed).toBeGreaterThan(TOP_SPEED * 0.5)
    expect(Math.hypot(b.x - start[0], b.z - start[1])).toBeGreaterThan(20)
  })

  it("can always leave again, even nose to the sand", () => {
    const b = boatAt(0, 40, Math.PI)
    voyage(b, AHEAD, 4)
    const near = Math.hypot(b.x, b.z)
    // One thumb, held right: round it comes and away.
    voyage(b, (t) => (t < 2.6 ? RIGHT : AHEAD), 6)
    expect(Math.hypot(b.x, b.z)).toBeGreaterThan(near + 8)
  })

  it("turns back at the edge of the sea without a wall or a trap", () => {
    for (const heading of [0, 0.7, -2]) {
      const b = boatAt(Math.sin(heading) * 60, Math.cos(heading) * 60, heading)
      let hardest = 0
      let last = 0
      voyage(b, AHEAD, 20, 60, () => {
        hardest = Math.max(hardest, last - b.speed)
        last = b.speed
        expect(Math.hypot(b.x, b.z)).toBeLessThanOrEqual(EDGE + 1e-6)
      })
      expect(hardest).toBeLessThan(0.6)
      expect(Math.hypot(b.x, b.z)).toBeLessThan(EDGE - 5)
    }
  })

  it("moors clear of the sand, side on, within a step of dry land", () => {
    for (let a = 0; a < 6.28; a += 0.2) {
      const b = moorAt(island, a)
      expect(keelClear(b)).toBe(true)
      expect(Math.abs(Math.sin(b.heading) * b.x + Math.cos(b.heading) * b.z)).toBeLessThan(1e-6)
      const spot = landingSpot(b, [island])!
      expect(Math.hypot(...spot)).toBeLessThan(WALK_RADIUS)
      expect(heightAt(spot[0], spot[1], pads)).toBeGreaterThan(SEA_LEVEL)
    }
  })

  it("lets you out only by a beach, and only when slow", () => {
    const b = moorAt(island, 1)
    expect(landingSpot({ ...b, speed: TOP_SPEED }, [island])).toBeNull()
    expect(landingSpot(boatAt(0, 60), [island])).toBeNull()
  })
})

describe("the sea camera", () => {
  const pose = (pos: Vec2, yaw: number, over = {}) =>
    seaPose({ pos, yaw, tilt: 0, zoom: 1, aboard: 1, shot: "portrait", blockers: [], ...over })

  it.each([20, 60, 120])("never trails the boat, at %i fps", (fps) => {
    const rest = pose([0, 0], 0)
    const arm = Math.hypot(rest.position[0], rest.position[2])
    const b = boatAt(0, 60)
    voyage(b, (t) => (t < 2 ? AHEAD : RIGHT), 5, fps, (yaw) => {
      const p = pose([b.x, b.z], yaw)
      expect(Math.hypot(p.position[0] - b.x, p.position[2] - b.z)).toBeCloseTo(arm, 9)
    })
  })

  it("doesn't rock: its height and tilt are the same on every wave", () => {
    const heights = new Set<string>()
    const b = boatAt(60, 0)
    voyage(b, AHEAD, 6, 60, (yaw) => {
      const p = pose([b.x, b.z], yaw)
      heights.add(`${p.position[1].toFixed(9)} ${p.aim[1].toFixed(9)}`)
    })
    expect(heights.size).toBe(1)
  })

  it("stays behind the boat, off by a fixed share of the turn and no more", () => {
    const b = boatAt(0, 60)
    voyage(b, (t) => (t < 1 ? AHEAD : RIGHT), 6, 60, (yaw, t) => {
      if (t < 2.5) return
      expect(Math.abs(angleDelta(yaw, b.heading + Math.PI))).toBeLessThan(TURN_MAX * SHOW_TURN + 1e-6)
    })
  })

  it("stops turning when the boat does: no swing past, no drift after", () => {
    // Out in the open for the whole trip, clear of the island and the edge.
    const b = boatAt(-30, -65)
    let after = 0
    let last = NaN
    voyage(b, (t) => (t < 2 ? RIGHT : AHEAD), 6, 60, (yaw, t) => {
      if (t > 3.2) after += Math.abs(angleDelta(last, yaw))
      last = yaw
    })
    expect(after).toBeLessThan(0.6 * DEG)
  })

  it("holds still in the world while you look around, however the boat turns", () => {
    const b = boatAt(0, 60)
    const { view, yaw } = voyage(b, AHEAD, 2)
    lookTo(view, yaw + 1.2)
    const held = yaw + 1.2
    let now = held
    for (let i = 0; i < 60; i++) {
      sail(b, RIGHT, now, at(), 1 / 60)
      now = followBoat(view, b, true, 1 / 60)
      expect(Math.abs(angleDelta(now, held))).toBeLessThan(1e-9)
    }
  })

  it("sails to where you look when you push up", () => {
    for (const look of [0.6, -0.8, 1.2]) {
      const b = boatAt(0, 60)
      const first = voyage(b, AHEAD, 2)
      const aim = first.yaw + look
      lookTo(first.view, aim)
      let yaw = aim
      for (let i = 0; i < 60 * 5; i++) {
        sail(b, AHEAD, yaw, at(), 1 / 60)
        yaw = followBoat(first.view, b, true, 1 / 60)
      }
      expect(Math.abs(angleDelta(b.heading, aim + Math.PI))).toBeLessThan(12 * DEG)
      expect(Math.abs(angleDelta(yaw, behindBoat(b)))).toBeLessThan(1 * DEG)
    }
  })

  it("stays where you left it when the boat is lying still", () => {
    const b = boatAt(0, 60)
    const view = takeOver(b, behindBoat(b))
    lookTo(view, behindBoat(b) + 2)
    let yaw = 0
    for (let i = 0; i < 600; i++) yaw = followBoat(view, b, false, 1 / 60)
    expect(Math.abs(angleDelta(yaw, behindBoat(b) + 2))).toBeLessThan(1e-9)
  })

  it("is behind the boat by the time you have stepped in, wherever it was on land", () => {
    for (const yaw of [0, 1.5, 3, -2.4]) {
      const b = moorAt(island, 2)
      const view = takeOver(b, yaw)
      let now = yaw
      for (let i = 0; i < 60 * 2.4; i++) now = followBoat(view, b, true, 1 / 60)
      expect(Math.abs(angleDelta(now, behindBoat(b)))).toBeLessThan(7 * DEG)
    }
  })

  it("comes back behind the boat once, without a jerk", () => {
    const b = boatAt(0, 60)
    const { view, yaw } = voyage(b, AHEAD, 2)
    lookTo(view, yaw + 2.4)
    let last = yaw + 2.4
    let speed = 0
    let sharpest = 0
    let turned = 0
    for (let i = 0; i < 60 * 7; i++) {
      // Hold the boat straight, so all the turning seen here is the camera's own.
      sail(b, NONE, last, at(), 1 / 60)
      const now = followBoat(view, b, true, 1 / 60)
      const s = angleDelta(last, now) * 60
      sharpest = Math.max(sharpest, Math.abs(s - speed))
      turned += Math.abs(s) / 60
      if (i / 60 < LOOK_HOLD - 0.05) expect(Math.abs(s)).toBeLessThan(1e-9)
      speed = s
      last = now
    }
    expect(Math.abs(angleDelta(last, behindBoat(b)))).toBeLessThan(0.5 * DEG)
    // 2.4 radians back and not a degree more: it never overshoots.
    expect(turned).toBeLessThan(2.4 + 1 * DEG)
    // Its turning speed changes by under 10 degrees a second between two frames.
    expect(sharpest).toBeLessThan(10 * DEG)
  })

  it("is the land camera exactly before you step in and after you step out", () => {
    for (const shot of ["portrait", "landscape"] as const) {
      const land = cameraPose({ pos: [3, 26], yaw: 0.4, tilt: 0.1, zoom: 1.3, lean: 1, intro: 1, shot, frame: [0, 0], blockers: [] })
      expect(pose([3, 26], 0.4, { aboard: 0, tilt: 0.1, zoom: 1.3, shot })).toEqual(land)
    }
  })

  it("keeps the horizon in the picture and the boat in the lower middle, on every screen and at every zoom", () => {
    const cam = new THREE.PerspectiveCamera()
    const v = new THREE.Vector3()
    for (const [shot, aspect] of [["portrait", 390 / 844], ["landscape", 844 / 390], ["landscape", 1440 / 900]] as const)
      for (const zoom of [ZOOM_MIN, 1, ZOOM_MAX]) {
        const p = pose([5, 60], 0, { shot, zoom })
        cam.fov = p.fov
        cam.aspect = aspect
        cam.updateProjectionMatrix()
        cam.position.set(...p.position)
        cam.lookAt(...p.aim)
        cam.updateMatrixWorld()
        const boat = v.set(5, 0.5, 60).project(cam).clone()
        expect(Math.abs(boat.x)).toBeLessThan(1e-6)
        expect(boat.y).toBeLessThan(0)
        expect(boat.y).toBeGreaterThan(-0.55)
        const horizon = v.set(cam.position.x, cam.position.y, -1e6).project(cam).y
        expect(horizon).toBeGreaterThan(0.45)
        expect(horizon).toBeLessThan(0.95)
      }
  })

  it("tilts as far up as on land, stops above the waves, and answers at once at both ends", () => {
    for (const shot of ["portrait", "landscape"] as const) {
      expect(SEA_PITCH[shot]).toBeLessThan(restingPitch(shot))
      expect(clampSeaTilt(9, shot) + SEA_PITCH[shot]).toBeCloseTo(PITCH_MAX)
      expect(clampSeaTilt(-9, shot) + SEA_PITCH[shot]).toBeCloseTo(SEA_PITCH_MIN)
      // The land clamp inside cameraPose agrees, so no swipe is swallowed.
      const arm = (p: ReturnType<typeof pose>) => Math.atan2(p.position[1], Math.hypot(p.position[0], p.position[2]))
      expect(arm(pose([0, 0], 0, { shot, tilt: clampSeaTilt(9, shot) }))).toBeCloseTo(PITCH_MAX)
      expect(arm(pose([0, 0], 0, { shot, tilt: clampSeaTilt(-9, shot) }))).toBeCloseTo(SEA_PITCH_MIN)
    }
  })

  it("never goes under the highest wave", () => {
    for (const shot of ["portrait", "landscape"] as const)
      expect(pose([0, 60], 0, { shot, zoom: ZOOM_MIN, tilt: clampSeaTilt(-9, shot) }).position[1]).toBeGreaterThan(SEA_LEVEL + SWELL_MAX + 1)
  })
})

describe("getting in and out", () => {
  const start = (angle: number) => {
    sea.aboard = false
    sea.blend = 0
    sea.hop = [0, 0]
    world.view = { yaw: 0.3, tilt: 0 }
    launch(moorAt(island, angle), [island])
    world.pos = landingSpot(sea.boat, [island])!
  }
  /** The blend the scene runs each frame. */
  const ease = (to: number, seconds: number, each: () => void) => {
    for (let i = 0; i < seconds * 60; i++) {
      sea.blend += (to - sea.blend) * (1 - Math.exp(-2.6 / 60))
      each()
    }
  }

  it("offers the boat beside it, and nowhere else", () => {
    start(MOORING_ANGLE)
    refreshOffer()
    expect(offerStore.get()).toBe("board")
    world.pos = [0, 0]
    refreshOffer()
    expect(offerStore.get()).toBeNull()
    board()
    expect(sea.aboard).toBe(false)
  })

  it("never cuts the camera: it glides across the step, both ways and halfway through", () => {
    start(MOORING_ANGLE)
    let last = viewPos()
    let jump = 0
    const watch = () => {
      const now = viewPos()
      jump = Math.max(jump, Math.hypot(now[0] - last[0], now[1] - last[1]))
      last = now
    }
    board()
    watch()
    expect(sea.aboard).toBe(true)
    ease(1, 0.4, watch)
    expect(stepAshore()).toBe(true)
    watch()
    ease(0, 3, watch)
    // Under 14 units a second, about as fast as the boat itself.
    expect(jump).toBeLessThan(14 / 60)
    expect(Math.hypot(last[0] - world.pos[0], last[1] - world.pos[1])).toBeLessThan(0.05)
  })

  it("can be boarded again from dry land wherever it was left, on every beach and nose-in", () => {
    for (let a = 0; a < 6.28; a += 0.2) {
      start(a)
      const b = sea.boat
      Object.assign(b, { x: Math.sin(a) * 45, z: -Math.cos(a) * 45, heading: Math.atan2(-Math.sin(a), Math.cos(a)), speed: 0, turn: 0 })
      for (let i = 0; i < 300; i++) sail(b, AHEAD, b.heading - Math.PI, at(i / 60), 1 / 60)
      b.speed = 0
      sea.aboard = true
      sea.blend = 1
      expect(stepAshore()).toBe(true)
      expect(Math.hypot(...world.pos)).toBeLessThan(WALK_RADIUS)
      expect(canBoard()).toBe(true)
    }
  })

  it("won't let you out at sea", () => {
    start(MOORING_ANGLE)
    board()
    Object.assign(sea.boat, { x: 0, z: 60 })
    expect(stepAshore()).toBe(false)
    expect(sea.aboard).toBe(true)
  })
})

describe("the wake", () => {
  it("is even at any frame rate and fits its fixed list", () => {
    for (const fps of [20, 60, 120]) {
      const wake = newWake()
      const b = boatAt(0, 60, Math.PI, TOP_SPEED)
      for (let i = 0; i < fps * 4; i++) {
        b.z -= TOP_SPEED / fps
        stepWake(wake, b, 1 / fps)
      }
      const alive = wake.foam.filter((f) => foamRadius(f) > 0)
      expect(wake.foam).toHaveLength(FOAM_COUNT)
      expect(alive.length).toBeGreaterThan(40)
      const port = alive.filter((f) => f.x > 0).map((f) => f.z).sort((p, q) => p - q)
      const gaps = port.slice(1).map((z, i) => z - port[i])
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.05)
      // Dropped behind the boat, never under it.
      for (const f of alive) expect(f.z - b.z).toBeGreaterThan(-STERN - 0.5)
      expect(BOW).toBeGreaterThan(-STERN)
    }
  })

  it("leaves no mark when drifting", () => {
    const wake = newWake()
    stepWake(wake, boatAt(0, 60, 0, 1), 1)
    expect(wake.foam.every((f) => foamRadius(f) === 0)).toBe(true)
  })
})
