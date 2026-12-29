import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { openIslandSound } from "@/components/world/island-sound"
import { worldStore } from "@/components/world/store"
import { timeOfDay } from "@/lib/time-of-day"

const music = vi.hoisted(() => ({ play: vi.fn(), place: vi.fn(), day: vi.fn(), duck: vi.fn(), close: vi.fn() }))
vi.mock("@/components/world/music-engine", () => ({ createMusicEngine: () => music }))
vi.mock("@/components/world/sound-engine", () => ({ createSoundEngine: () => ({ out: {}, duck: vi.fn(), away: vi.fn(), close: vi.fn() }) }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 24, 12, 30))
})
afterEach(() => {
  timeOfDay.followClock()
  vi.useRealTimers()
})

const heard = () => music.day.mock.lastCall![0] as number

it("the music starts at the visitor's hour, turns with the clock wheel, and lets go when it closes", () => {
  const island = openIslandSound({} as AudioContext)
  expect(heard()).toBeCloseTo(0, 6)

  // By hand: at once, on the website too.
  timeOfDay.turnBy(0.5)
  expect(heard()).toBeCloseTo(0.5, 6)
  island.visit("website")
  timeOfDay.turnBy(0.25)
  expect(heard()).toBeCloseTo(0.75, 6)

  // By itself: an evening that comes while someone plays is heard as well.
  timeOfDay.followClock()
  vi.setSystemTime(new Date(2026, 11, 24, 23, 0))
  vi.advanceTimersByTime(400)
  expect(heard()).toBeGreaterThan(0.35)

  island.close()
  const calls = music.day.mock.calls.length
  timeOfDay.turnBy(0.1)
  vi.advanceTimersByTime(1000)
  expect(music.day.mock.calls.length).toBe(calls)
})

it("the music makes way for the piano, and comes back when it closes", () => {
  const island = openIslandSound({} as AudioContext)
  const [covered, hushed] = [0, 1].map((i) => () => music.duck.mock.lastCall![i] as boolean)
  worldStore.setGame({ covered: true, hushed: true })
  expect(hushed()).toBe(true)
  // Floating over the island, which shows again.
  worldStore.setGame({ hushed: true, bare: true })
  expect(hushed()).toBe(true)
  worldStore.setGame()
  expect([covered(), hushed()]).toEqual([false, false])
  island.close()
})
