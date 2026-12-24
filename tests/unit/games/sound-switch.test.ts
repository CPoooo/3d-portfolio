import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { newSound as fishing } from "@/games/fishing/sound"
import { makeSound as flyer } from "@/games/flyer/sound"
import { createSound as racer } from "@/games/racer/sound"
import { createSound as sand } from "@/games/sand/sound"
import { createSound as tide } from "@/games/tide/sound"
import { FakeAudio } from "../fake-audio"

/**
 * The five games of this repo, each asked the same questions: when may it be heard, and does it stop?
 * Each names its switches its own way, so each says here which is which.
 */
type Switches = {
  /** A tap or a key in the game. */
  press(): void
  sound(on: boolean): void
  pause(paused: boolean): void
  /** One sound of the game's own. */
  play(): void
  close(): void
}

const games: Record<string, (on: boolean) => Switches> = {
  fishing: (on) => {
    const s = fishing(on)
    return { press: s.wake, sound: s.set, pause: s.pause, play: s.splash, close: s.close }
  },
  flyer: (on) => {
    const s = flyer(on)
    return { press: s.wake, sound: s.setOn, pause: s.setPaused, play: s.fold, close: s.destroy }
  },
  racer: (on) => {
    const s = racer(on)
    return { press: s.wake, sound: s.set, pause: s.hush, play: s.tick, close: s.close }
  },
  sand: (on) => {
    const s = sand()
    s.set(on)
    return { press: s.touch, sound: s.set, pause: (p) => (p ? s.hush() : s.unhush()), play: s.find, close: s.close }
  },
  tide: (on) => {
    const s = tide()
    // It has no press of its own to wait for: a round only starts with one.
    return { press: () => s.set(on), sound: s.set, pause: s.hold, play: () => s.play({ type: "burst", x: 2, y: 50 }), close: s.stop }
  },
}

const settled = () => new Promise((resolve) => setTimeout(resolve))
const unhandled = vi.fn()

beforeEach(() => {
  FakeAudio.reset()
  vi.stubGlobal("AudioContext", FakeAudio)
  unhandled.mockClear()
  process.on("unhandledRejection", unhandled)
})
afterEach(async () => {
  await settled()
  process.off("unhandledRejection", unhandled)
  vi.unstubAllGlobals()
  // A browser prints these in the console, and there is nothing a visitor or a game can do about them.
  expect(unhandled).not.toHaveBeenCalled()
})

describe.each(Object.entries(games))("%s", (_, open) => {
  /** A game with sound on, after its first press. */
  const playing = async () => {
    const game = open(true)
    game.press()
    await settled()
    const audio = FakeAudio.made[0]
    expect(audio.state).toBe("running")
    /** How much a sound asks of the browser. Nothing means silence. */
    const heard = () => {
      audio.log.length = 0
      game.play()
      return audio.log.length > 0
    }
    return { game, audio, heard }
  }

  it("makes nothing at all while sound is off", () => {
    const game = open(false)
    game.press()
    game.play()
    game.pause(true)
    game.pause(false)
    expect(FakeAudio.made).toHaveLength(0)
    game.close()
  })

  it("is heard after a press, and opens one sound, however often you press", async () => {
    const { game, heard } = await playing()
    game.press()
    game.press()
    expect(heard()).toBe(true)
    expect(FakeAudio.made).toHaveLength(1)
    game.close()
  })

  it("plays through one volume, out of the speakers", async () => {
    const { game, audio } = await playing()
    const out = audio.log.filter((line) => line.endsWith("-> speakers"))
    expect(out).toHaveLength(1)
    const [volume] = out[0].split(" ")
    expect(audio.log).toContainEqual(expect.stringMatching(new RegExp(`^${volume}\\.gain\\.value\\(0\\.\\d+\\)$`)))
    game.close()
  })

  it("goes silent when sound is switched off, and comes back", async () => {
    const { game, audio, heard } = await playing()
    game.sound(false)
    await settled()
    expect(audio.state).toBe("suspended")
    expect(heard()).toBe(false)
    game.sound(true)
    await settled()
    expect(audio.state).toBe("running")
    expect(heard()).toBe(true)
    game.close()
  })

  it("goes silent while it is paused, and comes back", async () => {
    const { game, audio } = await playing()
    game.pause(true)
    await settled()
    expect(audio.state).toBe("suspended")
    game.pause(false)
    await settled()
    expect(audio.state).toBe("running")
    game.close()
  })

  it("goes silent even when the pause comes before sound has finished starting", async () => {
    const game = open(true)
    game.press()
    game.pause(true)
    await settled()
    expect(FakeAudio.made[0].state).toBe("suspended")
    game.close()
  })

  it("stays silent when sound is switched on during a pause, until the pause ends", async () => {
    const { game, audio } = await playing()
    game.pause(true)
    game.sound(false)
    game.sound(true)
    await settled()
    expect(audio.state).toBe("suspended")
    game.pause(false)
    await settled()
    expect(audio.state).toBe("running")
    game.close()
  })

  it("stays off when a pause ends with sound switched off", async () => {
    const { game, audio } = await playing()
    game.sound(false)
    game.pause(true)
    game.pause(false)
    await settled()
    expect(audio.state).toBe("suspended")
    game.close()
  })

  it("comes back after a phone call, which an iPhone calls an interruption", async () => {
    const { game, audio, heard } = await playing()
    audio.resumable = false
    audio.become("interrupted")
    await settled()
    audio.resumable = true
    game.press()
    await settled()
    expect(audio.state).toBe("running")
    expect(heard()).toBe(true)
    game.close()
  })

  it("comes back after a call that ended while the game was paused", async () => {
    const { game, audio } = await playing()
    audio.resumable = false
    audio.become("interrupted")
    game.pause(true)
    await settled()
    audio.resumable = true
    game.pause(false)
    await settled()
    expect(audio.state).toBe("running")
    game.close()
  })

  it("plays on in silence when the browser refuses it sound", () => {
    FakeAudio.refuses = true
    const game = open(true)
    expect(() => {
      game.press()
      game.play()
      game.pause(true)
      game.pause(false)
      game.close()
    }).not.toThrow()
  })

  it("lets go of the sound when it closes, and never opens another", async () => {
    const { game, audio } = await playing()
    game.close()
    await settled()
    expect(audio.state).toBe("closed")
    game.press()
    game.play()
    game.pause(true)
    game.pause(false)
    game.close()
    await settled()
    expect(audio.state).toBe("closed")
    expect(FakeAudio.made).toHaveLength(1)
  })
})
