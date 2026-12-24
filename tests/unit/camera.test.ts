import * as THREE from "three"
import { describe, expect, it } from "vitest"

import {
  cameraPose,
  clampTilt,
  dragGround,
  frameShift,
  grabGround,
  INTRO_SECONDS,
  liftOver,
  openingShot,
  PITCH_MAX,
  PITCH_MIN,
  restingPitch,
  SHOTS,
  type Blocker,
  type PoseInput,
} from "@/lib/camera"
import { viewToGround, WALK_SPEED, ZOOM_MAX, ZOOM_MIN, type Vec2 } from "@/lib/walk"
import { STICK_MAX_SPEED } from "@/lib/joystick"
import { buildPlaces, WALK_RADIUS } from "@/lib/world"
import { landmarkBlockers } from "@/components/world/blockers"

/** Spec 07: the camera is attached to the explorer. */

const DEG = Math.PI / 180
const REST: PoseInput = { pos: [0, 0], yaw: 0, tilt: 0, zoom: 1, lean: 1, intro: 1, shot: "portrait", frame: [0, 0], blockers: [] }
const pose = (over: Partial<PoseInput> = {}) => cameraPose({ ...REST, ...over })
const armOf = (p: ReturnType<typeof pose>, pos: Vec2 = [0, 0]) =>
  Math.hypot(p.position[0] - pos[0], p.position[1], p.position[2] - pos[1])

describe("attached to the explorer", () => {
  it.each([20, 60, 120])("never trails while running, at %i fps", (fps) => {
    const rest = pose()
    const pos: Vec2 = [0, 0]
    for (let i = 0; i < fps; i++) {
      pos[0] += (WALK_SPEED * STICK_MAX_SPEED) / fps
      const p = pose({ pos })
      expect(p.position[0] - pos[0]).toBeCloseTo(rest.position[0], 9)
      expect(p.position[2] - pos[1]).toBeCloseTo(rest.position[2], 9)
      expect(p.aim[0] - pos[0]).toBeCloseTo(rest.aim[0], 9)
    }
  })

  it("rests 15% further back than session 5, at the same angle", () => {
    // Session 5's camera: 15 back and 11.5 up on portrait screens, 13.5 and 8 on wide ones.
    for (const [shot, back, up] of [["portrait", 15, 11.5], ["landscape", 13.5, 8]] as const) {
      const p = pose({ shot })
      expect(armOf(p) / Math.hypot(back, up)).toBeCloseTo(1.15, 2)
      expect(Math.atan2(p.position[1], p.position[2]) / DEG).toBeCloseTo(Math.atan2(up, back) / DEG, 0)
    }
  })

  it("looks along -z from behind when nobody has turned it, as it always has", () => {
    const p = pose({ pos: [3, 4] })
    expect(p.position[0]).toBeCloseTo(3)
    expect(p.position[2]).toBeGreaterThan(4)
    expect(p.aim[0]).toBeCloseTo(3)
    expect(p.aim[2]).toBeLessThan(4)
  })

  it("keeps the explorer centred across and at one height in the lower-middle of the screen, at every angle and zoom", () => {
    const cam = new THREE.PerspectiveCamera()
    const chest = new THREE.Vector3()
    for (const [shot, aspect] of [["portrait", 390 / 844], ["landscape", 844 / 390], ["landscape", 1440 / 900]] as const) {
      const heights: number[] = []
      for (const yaw of [0, 1, 2.5, -2, Math.PI])
        for (const pitch of [PITCH_MIN, restingPitch(shot), PITCH_MAX])
          for (const zoom of [ZOOM_MIN, 1, ZOOM_MAX]) {
            const p = pose({ pos: [5, -7], shot, yaw, tilt: pitch - restingPitch(shot), zoom })
            cam.fov = p.fov
            cam.aspect = aspect
            cam.updateProjectionMatrix()
            cam.position.set(...p.position)
            cam.lookAt(...p.aim)
            cam.updateMatrixWorld()
            chest.set(5, 1, -7).project(cam)
            expect(Math.abs(chest.x)).toBeLessThan(1e-6)
            expect(chest.y).toBeLessThan(0)
            // The Open button's top edge sits at about -0.65 on a phone; stay well above it.
            expect(chest.y).toBeGreaterThan(-0.5)
            heights.push(chest.y)
          }
      // The whole range is within a tenth of the screen's height.
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.2)
    }
  })
})

describe("dragging the island", () => {
  const PHONE = { width: 390, height: 844 }
  const SIDEWAYS = { width: 844, height: 390 }
  const start = { yaw: 0.7, tilt: 0 }
  const at: Vec2 = [5, -7]
  type Size = typeof PHONE

  /** three.js's own camera for a view, so these don't check the maths with itself. */
  function lens(view: { yaw: number; tilt: number }, size: Size, zoom = 1) {
    const shot = size.width < size.height ? "portrait" : "landscape"
    const p = pose({ pos: at, shot, zoom, ...view })
    const cam = new THREE.PerspectiveCamera(p.fov, size.width / size.height)
    cam.position.set(...p.position)
    cam.lookAt(...p.aim)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()
    return { cam, lens: p.lens }
  }
  /** The ground under a screen point. */
  function ground(view: typeof start, size: Size, x: number, y: number, zoom = 1) {
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), lens(view, size, zoom).cam)
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0)), new THREE.Vector3())
  }
  /** Where a world point is on screen. */
  function onScreen(view: typeof start, size: Size, spot: THREE.Vector3, zoom = 1): Vec2 {
    const p = spot.clone().project(lens(view, size, zoom).cam)
    return [((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height]
  }
  /** Drag in small steps, as a finger does. */
  function drag(size: Size, from: Vec2, to: Vec2, view = start, zoom = 1) {
    let grab = grabGround(...from, view, lens(view, size, zoom).lens, size)
    const views = [view]
    for (let i = 1; i <= 40; i++) {
      grab = dragGround(grab, from[0] + ((to[0] - from[0]) * i) / 40, from[1] + ((to[1] - from[1]) * i) / 40)
      views.push(grab.view)
    }
    return { views, end: views[40] }
  }
  const row = (size: Size) => onScreen(start, size, new THREE.Vector3(at[0], 0, at[1]))[1]

  it.each([
    ["far, on a phone", PHONE, -190, 1],
    ["near, on a phone", PHONE, 130, 1],
    ["far, zoomed out", PHONE, -150, 1.4],
    ["near, zoomed in", PHONE, 170, 0.7],
    ["far, held sideways", SIDEWAYS, -90, 1],
    ["near, held sideways", SIDEWAYS, 70, 1],
  ] as const)("the ground under the finger goes across with it: %s", (_, size, below, zoom) => {
    const y = row(size) + below
    const mid = size.width / 2
    for (const [x0, x1] of [[mid - 45, mid + 65], [mid + 65, mid - 45], [mid, mid + 45]]) {
      const spot = ground(start, size, x0, y, zoom)!
      const { end } = drag(size, [x0, y], [x1, y], start, zoom)
      expect(Math.abs(onScreen(end, size, spot, zoom)[0] - x1)).toBeLessThan(2)
      expect(end.tilt).toBe(0)
    }
  })

  it.each([["far", -190], ["near", 130]] as const)("the ground under the finger goes up and down with it: %s", (_, below) => {
    const y = row(PHONE) + below
    for (const dy of [-30, 30]) {
      const spot = ground(start, PHONE, 230, y)!
      const { end } = drag(PHONE, [230, y], [230, y + dy])
      const [x1, y1] = onScreen(end, PHONE, spot)
      expect(Math.abs(y1 - (y + dy))).toBeLessThan(2)
      expect(Math.abs(x1 - 230)).toBeLessThan(6)
      expect(end.yaw).toBe(start.yaw)
    }
  })

  it("so the two halves turn opposite ways for the same swipe", () => {
    const far = drag(PHONE, [150, row(PHONE) - 190], [250, row(PHONE) - 190]).end.yaw - start.yaw
    const near = drag(PHONE, [150, row(PHONE) + 130], [250, row(PHONE) + 130]).end.yaw - start.yaw
    expect(far).toBeGreaterThan(0)
    expect(near).toBeLessThan(0)
  })

  it("anywhere on screen, one sweep never changes direction, spins or stalls", () => {
    for (const size of [PHONE, SIDEWAYS])
      for (let y = 5; y < size.height; y += 15)
        for (const [x0, x1] of [[10, size.width - 10], [size.width - 10, 10], [size.width / 2, 20]]) {
          const { views, end } = drag(size, [x0, y], [x1, y])
          const steps = views.slice(1).map((v, i) => v.yaw - views[i].yaw)
          expect(new Set(steps.map(Math.sign)).size, `y ${y}`).toBe(1)
          const perPx = Math.abs(end.yaw - start.yaw) / DEG / Math.abs(x1 - x0)
          expect(perPx).toBeGreaterThan(0.119)
          expect(perPx).toBeLessThan(0.601)
        }
  })

  it("keeps its direction when the finger crosses the explorer's row", () => {
    const { views } = drag(PHONE, [100, row(PHONE) - 120], [300, row(PHONE) + 120])
    for (let i = 1; i < views.length; i++) expect(views[i].yaw).toBeGreaterThan(views[i - 1].yaw)
  })

  it("a finger on the sky drags the far side", () => {
    const low = { yaw: 0, tilt: clampTilt(-Infinity, "landscape") }
    expect(ground(low, SIDEWAYS, 400, 2)).toBeNull()
    const { end } = drag(SIDEWAYS, [400, 2], [500, 2], low)
    expect(end.yaw).toBeGreaterThan(0)
  })

  it("stops at the pitch limits and answers at once when you drag back", () => {
    for (const [size, shot] of [[PHONE, "portrait"], [SIDEWAYS, "landscape"]] as const) {
      const [x, y] = [size.width / 2, row(size) - size.height * 0.2]
      const grab = grabGround(x, y, start, lens(start, size).lens, size)
      const low = dragGround(grab, x, y + 2000)
      expect(restingPitch(shot) + low.view.tilt).toBeCloseTo(PITCH_MIN)
      expect(dragGround(low, x, y + 1990).view.tilt).toBeGreaterThan(low.view.tilt + 0.9 * DEG)
      expect(restingPitch(shot) + dragGround(grab, x, y - 2000).view.tilt).toBeCloseTo(PITCH_MAX)
    }
  })

  it("re-clamps when a phone rotates to a shot with a different resting pitch", () => {
    const low = clampTilt(-Infinity, "portrait")
    expect(restingPitch("landscape") + clampTilt(low, "landscape")).toBeCloseTo(PITCH_MIN)
  })
})

describe("viewToGround", () => {
  it("leaves directions alone when the view hasn't turned", () => {
    expect(viewToGround([0, -1], 0)[1]).toBe(-1)
    expect(viewToGround([1, 0], 0)[0]).toBe(1)
  })

  it("up is away from the camera and right is the camera's right, at every yaw", () => {
    for (let yaw = -4; yaw < 4; yaw += 0.37) {
      const p = pose({ yaw })
      const away = new THREE.Vector2(p.aim[0] - p.position[0], p.aim[2] - p.position[2]).normalize()
      const up = viewToGround([0, -1], yaw)
      expect(up[0]).toBeCloseTo(away.x, 6)
      expect(up[1]).toBeCloseTo(away.y, 6)
      const right = viewToGround([1, 0], yaw)
      // Right is a quarter turn clockwise from away, seen from above.
      expect(right[0]).toBeCloseTo(-away.y, 6)
      expect(right[1]).toBeCloseTo(away.x, 6)
      expect(Math.hypot(...right)).toBeCloseTo(1, 9)
    }
  })
})

describe("zoom", () => {
  it("scales the arm and reaches more than twice as far as session 5 did", () => {
    expect(armOf(pose({ zoom: ZOOM_MAX })) / armOf(pose())).toBeCloseTo(ZOOM_MAX)
    expect(armOf(pose({ zoom: ZOOM_MAX })) / (1.45 * Math.hypot(15, 11.5))).toBeGreaterThan(2)
    // Still at least as close in as before.
    expect(armOf(pose({ zoom: ZOOM_MIN })) / (0.7 * Math.hypot(15, 11.5))).toBeLessThan(1)
  })
})

describe("lift", () => {
  const tower: Blocker = { position: [0, 17], radius: 1.5, height: 8 }

  it("does nothing on open ground or for things near the explorer", () => {
    expect(liftOver([0, 0], 0, 0.5, 18, [])).toBe(0.5)
    expect(liftOver([0, 0], 0, 0.5, 18, [{ ...tower, position: [0, 3] }])).toBe(0.5)
    expect(liftOver([0, 0], Math.PI, 0.5, 18, [tower])).toBe(0.5)
  })

  it("rises over a tower standing at the lens", () => {
    const pitch = liftOver([0, 0], 0, PITCH_MIN, 18, [tower])
    expect(18 * Math.sin(pitch)).toBeGreaterThan(tower.height)
  })

  it("comes and goes smoothly as the view turns past it", () => {
    let last = liftOver([0, 0], -1.2, PITCH_MIN, 18, [tower])
    for (let yaw = -1.2; yaw <= 1.2; yaw += 0.005) {
      const now = liftOver([0, 0], yaw, PITCH_MIN, 18, [tower])
      expect(Math.abs(now - last)).toBeLessThan(0.03)
      last = now
    }
  })

  // The scatter's own ranges (scenery.tsx): mesas along the red coast, trees and palms across the rest.
  const scenery: Blocker[] = Array.from({ length: 40 }, (_, i) => {
    const angle = i * 2.4 // the golden angle spreads them evenly
    const mesa = i % 5 === 0
    const r = mesa ? 20 : 6 + (i % 13)
    return { position: [Math.sin(angle) * r, -Math.cos(angle) * r], radius: mesa ? 3.3 : 1.7, height: mesa ? 6 : 4.3 }
  })

  it.each([
    ["landmark", landmarkBlockers(buildPlaces())],
    ["tree or mesa", scenery],
  ])("keeps the lens out of every %s, wherever you stand and look", (_, blockers) => {
    expect(blockers.length).toBeGreaterThan(0)
    const inside: string[] = []
    for (const shot of ["portrait", "landscape"] as const)
      for (const zoom of [ZOOM_MIN, 1, ZOOM_MAX])
        for (const pitch of [PITCH_MIN, restingPitch(shot)])
          for (let a = 0; a < 16; a++)
            for (const r of [0, 6, 12, 18, WALK_RADIUS])
              for (let y = 0; y < 48; y++) {
                const pos: Vec2 = [Math.sin((a / 16) * 2 * Math.PI) * r, Math.cos((a / 16) * 2 * Math.PI) * r]
                const yaw = (y / 48) * 2 * Math.PI
                const [x, h, z] = pose({ pos, yaw, shot, zoom, tilt: pitch - restingPitch(shot), blockers }).position
                for (const b of blockers)
                  if (h < b.height && Math.hypot(x - b.position[0], z - b.position[1]) < b.radius)
                    inside.push(`${shot} zoom ${zoom} pos ${pos.map((v) => v.toFixed(1))} yaw ${yaw.toFixed(2)}`)
              }
    expect(inside).toEqual([])
  })
})

describe("framing a place", () => {
  it("shifts nothing with nowhere to go, and at most halfway toward a place, at any yaw", () => {
    for (const yaw of [0, 1.2, Math.PI]) {
      expect(frameShift([2, 3], null, yaw, "portrait")).toEqual([0, 0])
      const plain = pose({ pos: [2, 3], yaw })
      const shift = frameShift([2, 3], [8, 3], yaw, "portrait")
      const framed = pose({ pos: [2, 3], yaw, frame: shift })
      const toPlace = (p: typeof plain) => Math.hypot(p.aim[0] - 8, p.aim[2] - 3)
      expect(toPlace(framed)).toBeLessThan(toPlace(plain))
      expect(framed.aim[0]).toBeLessThanOrEqual(5 + 1e-9)
      // Only the aim moves: the camera stays attached.
      expect(framed.position).toEqual(plain.position)
    }
  })
})

describe("shots", () => {
  it("opens wide and high, then settles exactly on the resting shot", () => {
    for (const shot of Object.keys(SHOTS) as (keyof typeof SHOTS)[]) {
      const start = pose({ shot, intro: 0 })
      const end = pose({ shot, intro: 1 })
      expect(armOf(start)).toBeGreaterThan(armOf(end) * 1.8)
      expect(start.position[1]).toBeGreaterThan(end.position[1] * 1.8)
    }
  })
  it("only ever settles: it never swings back out, and it stays at rest", () => {
    let last = openingShot(0)
    expect(last).toBe(0)
    for (let t = 0; t <= INTRO_SECONDS * 3; t += 0.05) {
      expect(openingShot(t)).toBeGreaterThanOrEqual(last)
      last = openingShot(t)
    }
    expect(openingShot(INTRO_SECONDS)).toBe(1)
    expect(last).toBe(1)
  })
  it("leans in for a card", () => {
    expect(armOf(pose({ lean: 0.8 }))).toBeCloseTo(armOf(pose()) * 0.8)
  })
})
