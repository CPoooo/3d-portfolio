import * as THREE from "three"
import { describe, expect, it } from "vitest"

import {
  cameraPose,
  clampTilt,
  frameShift,
  INTRO_SECONDS,
  liftOver,
  LOOK,
  LOOK_UP,
  openingPose,
  openingShot,
  PITCH_MAX,
  PITCH_MIN,
  restingPitch,
  SHOTS,
  turnView,
  type Blocker,
  type PoseInput,
} from "@/lib/camera"
import { NEEDLE } from "@/components/world/land"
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

describe("turning the view", () => {
  it("a 150 px swipe turns 54 degrees, and swiping right looks left", () => {
    const v = turnView({ yaw: 0, tilt: 0 }, 150, 0, "portrait")
    expect(Math.abs(v.yaw) / DEG).toBeCloseTo(54, 5)
    const p = pose({ yaw: v.yaw })
    expect(p.aim[0]).toBeLessThan(0) // the camera now looks toward -x, the left
  })

  it("swiping down looks up: the camera drops lower", () => {
    const v = turnView({ yaw: 0, tilt: 0 }, 0, 40, "portrait")
    expect(pose({ tilt: v.tilt }).position[1]).toBeLessThan(pose().position[1])
  })

  it("stops at the limits and answers at once when you swipe back", () => {
    for (const shot of ["portrait", "landscape"] as const) {
      const low = turnView({ yaw: 0, tilt: 0 }, 0, 5000, shot)
      expect(restingPitch(shot) + low.tilt).toBeCloseTo(PITCH_MIN - LOOK_UP)
      const back = turnView(low, 0, -10, shot)
      expect(back.tilt - low.tilt).toBeCloseTo(10 * Math.abs(LOOK.pitchPerPx))
      expect(restingPitch(shot) + turnView({ yaw: 0, tilt: 0 }, 0, -5000, shot).tilt).toBeCloseTo(PITCH_MAX)
    }
  })

  it("re-clamps when a phone rotates to a shot with a different resting pitch", () => {
    const low = clampTilt(-Infinity, "portrait")
    expect(restingPitch("landscape") + clampTilt(low, "landscape")).toBeCloseTo(PITCH_MIN - LOOK_UP)
  })
})

describe("looking up", () => {
  /** Degrees above level at the top of the screen, and how low the explorer's chest is on it (-1 is the bottom edge). */
  const seen = (shot: "portrait" | "landscape", tilt: number) => {
    const p = pose({ shot, tilt })
    const cam = new THREE.PerspectiveCamera(p.fov, shot === "portrait" ? 390 / 844 : 1.6)
    cam.position.set(...p.position)
    cam.lookAt(...p.aim)
    cam.updateMatrixWorld()
    const top = new THREE.Vector3(0, 1, 0.5).unproject(cam).sub(cam.position)
    return { sky: Math.atan2(top.y, Math.hypot(top.x, top.z)) / DEG, chest: new THREE.Vector3(0, 1, 0).project(cam).y }
  }

  it("shows twice as much sky as it used to, with the explorer still above the buttons", () => {
    // Before D41 the top of the screen was at most 16 degrees above level on a phone, and 11 on a computer.
    const [phone, computer] = [seen("portrait", clampTilt(-9, "portrait")), seen("landscape", clampTilt(-9, "landscape"))]
    expect(phone.sky).toBeGreaterThan(32)
    expect(computer.sky).toBeGreaterThan(26)
    expect(phone.chest).toBeGreaterThan(-0.65)
    expect(computer.chest).toBeGreaterThan(-0.8)
  })

  it("rises evenly all the way, with no jump where the camera stops going down", () => {
    for (const shot of ["portrait", "landscape"] as const) {
      let last = seen(shot, clampTilt(9, shot)).sky
      for (let tilt = clampTilt(9, shot); tilt > clampTilt(-9, shot); tilt -= 0.25 * DEG) {
        const { sky } = seen(shot, tilt)
        expect(sky).toBeGreaterThanOrEqual(last - 1e-6)
        expect(sky - last).toBeLessThan(0.6)
        last = sky
      }
    }
  })

  it("leaves every view there was before exactly as it was", () => {
    // Taken from the camera as it stood before D41.
    expect(pose({ shot: "portrait" }).aim[1]).toBeCloseTo(1.5, 9)
    expect(pose({ shot: "landscape", tilt: -10 * DEG }).aim[1]).toBeCloseTo(1.5, 9)
  })

  it("stands on the ground the explorer stands on", () => {
    const [low, high] = [pose(), pose({ base: 7 })]
    expect(high.position[1] - low.position[1]).toBeCloseTo(7)
    expect(high.aim[1] - low.aim[1]).toBeCloseTo(7)
    expect(high.position[2]).toBe(low.position[2])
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
  it("begins with the whole Needle and the explorer in the picture, and hands over to the resting pose exactly", () => {
    for (const shot of Object.keys(SHOTS) as (keyof typeof SHOTS)[]) {
      const rest = pose({ shot })
      expect(openingPose(rest, 1)).toEqual(rest)
      const { position: [, y, z], aim, fov } = openingPose(rest, 0)
      const level = Math.atan2(aim[1] - y, z - aim[2])
      const off = (up: number, far: number) => (Math.atan2(up - y, z - far) - level) / (((fov / 2) * Math.PI) / 180)
      expect(off(NEEDLE.top + 4, NEEDLE.at[1])).toBeLessThan(0.75)
      expect(off(NEEDLE.foot, NEEDLE.at[1])).toBeGreaterThan(-0.75)
      expect(off(3, 0)).toBeGreaterThan(-1)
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
