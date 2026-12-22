import { describe, expect, it } from "vitest"

import {
  approachSpeed,
  arrivalSpeed,
  clampZoom,
  frameAim,
  idlePose,
  IDLE_AFTER,
  WALK_ACCEL,
  WALK_SPEED,
  ZOOM_MAX,
  ZOOM_MIN,
} from "@/lib/walk"

/** Spec 07: the curves behind how the explorer and camera feel. */

describe("approachSpeed", () => {
  it("speeds up no faster than the acceleration allows", () => {
    const v = approachSpeed(0, WALK_SPEED, 1 / 60)
    expect(v).toBeGreaterThan(0)
    expect(v).toBeLessThanOrEqual(WALK_ACCEL / 60 + 1e-9)
  })
  it("reaches full speed in a quarter second or so, then holds it", () => {
    let v = 0
    for (let i = 0; i < 20; i++) v = approachSpeed(v, WALK_SPEED, 1 / 60)
    expect(v).toBeCloseTo(WALK_SPEED, 5)
    expect(approachSpeed(WALK_SPEED, WALK_SPEED, 1 / 60)).toBe(WALK_SPEED)
  })
  it("stops a little quicker than it starts, and never goes negative", () => {
    let up = 0
    let n = 0
    while (up < WALK_SPEED) {
      up = approachSpeed(up, WALK_SPEED, 1 / 120)
      n++
    }
    let down = WALK_SPEED
    let m = 0
    while (down > 0) {
      down = approachSpeed(down, 0, 1 / 120)
      m++
    }
    expect(m).toBeLessThan(n)
    expect(down).toBe(0)
  })
})

describe("arrivalSpeed", () => {
  it("is full speed while the target is far away", () => {
    expect(arrivalSpeed(20)).toBe(WALK_SPEED)
  })
  it("eases off over the last stretch", () => {
    expect(arrivalSpeed(0.4)).toBeLessThan(WALK_SPEED * 0.6)
    expect(arrivalSpeed(0.2)).toBeLessThan(arrivalSpeed(0.6))
  })
  it("keeps a floor so the explorer always gets there", () => {
    expect(arrivalSpeed(0)).toBeGreaterThan(1)
  })
})

describe("frameAim", () => {
  it("looks a little ahead of the explorer when nothing is near", () => {
    const [x, z] = frameAim([2, 3], null, 5)
    expect(x).toBeCloseTo(2)
    expect(z).toBeCloseTo(3 - 5)
  })
  it("eases the framing toward a place being approached", () => {
    const plain = frameAim([0, 0], null, 5)
    const framed = frameAim([0, 0], [6, 0], 5)
    expect(framed[0]).toBeGreaterThan(plain[0])
    // Never swings more than halfway to the place, so the explorer stays in shot.
    expect(framed[0]).toBeLessThanOrEqual(3 + 1e-9)
  })
  it("ignores places that are far away", () => {
    expect(frameAim([0, 0], [40, 0], 5)).toEqual(frameAim([0, 0], null, 5))
  })
})

describe("clampZoom", () => {
  it("keeps pinch and wheel zoom in a sensible range", () => {
    expect(clampZoom(0.1)).toBe(ZOOM_MIN)
    expect(clampZoom(9)).toBe(ZOOM_MAX)
    expect(clampZoom(1)).toBe(1)
    expect(clampZoom(Number.NaN)).toBe(1)
  })
})

describe("idlePose", () => {
  it("does nothing until the explorer has stood still a while", () => {
    expect(idlePose(IDLE_AFTER - 0.1)).toEqual({ look: 0, hop: 0 })
  })
  it("looks around gently and hops now and then", () => {
    let maxLook = 0
    let hops = 0
    for (let t = IDLE_AFTER; t < IDLE_AFTER + 20; t += 1 / 30) {
      const p = idlePose(t)
      maxLook = Math.max(maxLook, Math.abs(p.look))
      expect(p.hop).toBeGreaterThanOrEqual(0)
      expect(p.hop).toBeLessThan(0.4)
      if (p.hop > 0.05) hops++
    }
    expect(maxLook).toBeGreaterThan(0.3)
    expect(maxLook).toBeLessThan(0.8)
    expect(hops).toBeGreaterThan(0)
  })
})
