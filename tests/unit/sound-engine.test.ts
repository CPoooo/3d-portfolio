import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ceilingCurve, createSoundEngine } from "@/components/world/sound-engine"
import { CEILING_DB, DUCKED, gainOf, leverHz, MIN_APART_MS, say, SOUNDS, WAVES_DB } from "@/lib/sound"

/** Just enough of WebAudio to write down what the engine asks of it. */
function fakeContext(state: AudioContextState = "running") {
  const param = (value: number) => ({ value, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() })
  const node = <T extends object>(more: T) => ({ connect: vi.fn(), disconnect: vi.fn(), ...more })
  const made = { gains: [] as ReturnType<typeof gain>[], sources: [] as ReturnType<typeof source>[] }
  const gain = () => node({ gain: param(1) })
  const source = () => node({ buffer: null as unknown, loop: false, playbackRate: param(1), start: vi.fn(), onended: null })
  const ctx = {
    state,
    currentTime: 1,
    destination: {},
    createGain: () => (made.gains.push(gain()), made.gains.at(-1)),
    createBufferSource: () => (made.sources.push(source()), made.sources.at(-1)),
    createWaveShaper: () => node({ curve: null }),
    createBuffer: (channels: number, length: number) => ({ channels, length, copyToChannel: vi.fn() }),
    suspend: vi.fn(async () => void (ctx.state = "suspended")),
    resume: vi.fn(async () => void (ctx.state = "running")),
    close: vi.fn(async () => void (ctx.state = "closed")),
  }
  return { ctx, made }
}

function fakePage() {
  const on = new Map<string, () => void>()
  return {
    hidden: false,
    addEventListener: vi.fn((name: string, f: () => void) => void on.set(name, f)),
    removeEventListener: vi.fn((name: string) => void on.delete(name)),
    fire: (name: string) => on.get(name)?.(),
    count: () => on.size,
  }
}

const start = (state?: AudioContextState) => {
  const { ctx, made } = fakeContext(state)
  const page = fakePage()
  const engine = createSoundEngine(ctx as unknown as AudioContext, { random: () => 0.5, page: page as unknown as Document })
  /** One-shots only: the sea is a loop. */
  const shots = () => made.sources.filter((s) => !s.loop)
  return { ctx, made, page, engine, shots }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe("the engine", () => {
  it("starts with the sea, and nothing else", () => {
    const { made, shots, engine } = start()
    expect(made.sources.filter((s) => s.loop)).toHaveLength(1)
    expect(shots()).toHaveLength(0)
    expect(made.gains[2].gain.setTargetAtTime.mock.calls[0][0]).toBeCloseTo(gainOf(WAVES_DB))
    engine.close()
  })
  it("hears what the world says, at the level its rule gives", () => {
    const { made, shots, engine } = start()
    say("beat:printer")
    expect(shots()).toHaveLength(1)
    expect(shots()[0].start).toHaveBeenCalledWith(1)
    expect(made.gains.at(-1)!.gain.value).toBeCloseTo(gainOf(SOUNDS["beat:printer"].db))
    engine.close()
  })
  it("spaces out sounds that arrive together", () => {
    const { shots, engine } = start()
    say("land")
    say("card-open")
    expect(shots()[1].start.mock.calls[0][0] - shots()[0].start.mock.calls[0][0]).toBeCloseTo(MIN_APART_MS / 1000)
    engine.close()
  })
  it("sings a bird now and then by itself", () => {
    const { ctx, shots, engine } = start()
    for (let i = 0; i < 60; i++) {
      ctx.currentTime += 1
      vi.advanceTimersByTime(1000)
    }
    expect(shots().length).toBeGreaterThan(2)
    expect(shots().length).toBeLessThan(11)
    engine.close()
  })
  it("turns the world down behind a card, and not the card's own sounds", () => {
    const { made, engine } = start()
    const [world, ui] = made.gains
    engine.duck(true)
    expect(world.gain.setTargetAtTime.mock.calls.at(-1)![0]).toBe(DUCKED)
    engine.duck(false)
    expect(world.gain.setTargetAtTime.mock.calls.at(-1)![0]).toBe(1)
    expect(ui.gain.setTargetAtTime).not.toHaveBeenCalled()
    engine.close()
  })
  it("follows the lever with one tone, which fades when the slider rests", () => {
    const { made, engine } = start()
    engine.lever(1)
    engine.lever(0.5)
    engine.lever(0)
    const loops = made.sources.filter((s) => s.loop)
    expect(loops).toHaveLength(2)
    const speeds = loops[1].playbackRate.setTargetAtTime.mock.calls.map((c) => c[0])
    expect(speeds[0]).toBeGreaterThan(speeds[1])
    expect(speeds[0] / speeds[2]).toBeCloseTo(leverHz(1) / leverHz(0))
    expect(made.gains.at(-1)!.gain.setTargetAtTime.mock.calls.at(-1)![0]).toBe(0)
    engine.close()
  })
  it("stops in a hidden tab, comes back, and queues nothing meanwhile", async () => {
    const { ctx, page, shots, engine } = start()
    page.hidden = true
    page.fire("visibilitychange")
    expect(ctx.state).toBe("suspended")
    say("beat:house")
    expect(shots()).toHaveLength(0)
    page.hidden = false
    page.fire("visibilitychange")
    expect(ctx.state).toBe("running")
    say("beat:house")
    expect(shots()).toHaveLength(1)
    engine.close()
  })
  it("tries again at the next touch if the browser held it back", () => {
    const { ctx, page, engine } = start()
    ctx.state = "suspended"
    page.fire("pointerup")
    expect(ctx.state).toBe("running")
    engine.close()
  })
  it("leaves nothing running once closed", () => {
    const { ctx, page, shots, engine } = start()
    engine.close()
    engine.close()
    expect(ctx.close).toHaveBeenCalledTimes(1)
    expect(page.count()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
    say("card-open")
    expect(shots()).toHaveLength(0)
  })
})

it("has a last stage whose every entry is under -12 dB", () => {
  for (const y of ceilingCurve()) expect(Math.abs(y)).toBeLessThan(gainOf(CEILING_DB))
})
