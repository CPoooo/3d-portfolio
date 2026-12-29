import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { arrive, now, openIfDue, setClock, skipBeat, tapAllowed, walkTo, walkToPoint, world, worldStore } from "@/components/world/store"

/** Spec 08: a place's beat plays, then its card opens; a tap skips the wait. */

beforeEach(() => {
  worldStore.open(null)
  world.beat = null
  world.pendingOpen = null
  world.goal = null
  world.target = null
})

describe("arriving at a place", () => {
  it("plays the beat and opens the card only when it is due", () => {
    arrive("resume", 1000, 5000)
    expect(world.beat).toEqual({ id: "resume", at: 5000 })
    expect(worldStore.get().open).toBeNull()
    openIfDue(5500)
    expect(worldStore.get().open).toBeNull()
    openIfDue(6000)
    expect(worldStore.get().open).toBe("resume")
    expect(world.pendingOpen).toBeNull()
  })
  it("opens at once with no delay, and still starts the beat", () => {
    arrive("about", 0, 100)
    expect(worldStore.get().open).toBe("about")
    expect(world.beat?.id).toBe("about")
  })
  it("skips to the card when asked again during the beat", () => {
    arrive("contact", 800, 0)
    arrive("contact", 0, 10)
    expect(worldStore.get().open).toBe("contact")
    expect(world.beat?.at).toBe(0)
  })
})

describe("taps during a beat", () => {
  it("a ground tap opens the waiting card instead of walking away", () => {
    arrive("resume", 1000, 0)
    walkToPoint([3, 3])
    expect(worldStore.get().open).toBe("resume")
    expect(world.target).toBeNull()
  })
  it("picking the same place skips; picking another cancels the wait and walks there", () => {
    arrive("resume", 1000, 0)
    walkTo("resume", [1, 1])
    expect(worldStore.get().open).toBe("resume")

    worldStore.open(null)
    arrive("resume", 1000, 0)
    walkTo("about", [2, 2])
    expect(worldStore.get().open).toBeNull()
    expect(world.pendingOpen).toBeNull()
    expect(world.goal).toBe("about")
  })
  it("skipBeat does nothing when no card is waiting", () => {
    expect(skipBeat()).toBe(false)
  })
})

describe("map open flag", () => {
  it("is off by default and notifies when it changes", () => {
    let calls = 0
    const off = worldStore.subscribe(() => calls++)
    expect(worldStore.get().covered).toBe(false)
    worldStore.setCovered(true)
    worldStore.setCovered(true)
    expect(worldStore.get().covered).toBe(true)
    worldStore.setCovered(false)
    expect(calls).toBe(2)
    off()
  })
})

describe("an open game", () => {
  it("asks for what it needs of the world, and leaves nothing behind", () => {
    worldStore.setGame({ covered: true, hushed: true })
    expect(worldStore.get()).toMatchObject({ covered: true, hushed: true, bare: false })
    worldStore.setGame({ hushed: true, bare: true })
    expect(worldStore.get()).toMatchObject({ covered: false, hushed: true, bare: true })
    worldStore.setGame()
    expect(worldStore.get()).toMatchObject({ covered: false, hushed: false, bare: false })
  })
})

describe("the world's clock (spec 25)", () => {
  let t = 0
  beforeEach(() => {
    t = 50_000
    setClock(() => t)
  })
  afterEach(() => setClock())

  it("times beats, cards and taps off one replaceable clock", () => {
    world.dragAt = now()
    expect(tapAllowed()).toBe(false)
    arrive("resume", 1000)
    expect(world.beat).toEqual({ id: "resume", at: 50_000 })
    t += 999
    openIfDue()
    expect(worldStore.get().open).toBeNull()
    t += 1
    openIfDue()
    expect(worldStore.get().open).toBe("resume")
    expect(tapAllowed()).toBe(true)
  })
  it("goes back to real time", () => {
    setClock()
    expect(Math.abs(now() - performance.now())).toBeLessThan(100)
  })
})
