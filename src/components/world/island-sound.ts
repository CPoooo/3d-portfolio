/**
 * Everything the island plays: the effects (spec 09) and the music (spec 33),
 * in one context, following where the explorer is and what is open. Only
 * sound-switch.ts loads this, and only once sound is on.
 */
import { spotOf } from "@/content/map"
import { placeAt, type Place } from "@/lib/music"
import { say } from "@/lib/sound"
import { timeOfDay } from "@/lib/time-of-day"
import { dist } from "@/lib/walk"
import { ARCADE_ID } from "@/lib/world"

import { createMusicEngine } from "./music-engine"
import { createSoundEngine } from "./sound-engine"
import { world, worldStore } from "./store"
import { beachAt, biomeWeights } from "./terrain"

export type IslandSound = {
  /** On the website there is only the music, at its thinnest. */
  visit(where: "world" | "website"): void
  close(): void
}

/** How often to look where the explorer is. Walking somewhere fades over a second, so this needn't be quick. */
const LOOK_MS = 300
/** The music needs this long to fade before its context closes. */
const FADE_MS = 400

export function openIslandSound(ctx: AudioContext): IslandSound {
  const effects = createSoundEngine(ctx)
  const music = createMusicEngine(ctx, effects.out)
  const arcade = spotOf(ARCADE_ID).position
  let place: Place = "beach"
  let onWebsite = false

  /** At once while a hand turns the clock, and with every look for the hours that pass by themselves. */
  const followDay = () => music.day(timeOfDay.get())
  const letDayGo = timeOfDay.subscribe(followDay)

  const look = () => {
    followDay()
    if (onWebsite) return
    const [x, z] = world.pos
    const spot = { biomes: biomeWeights(x, z), beach: beachAt(x, z), toArcade: dist(world.pos, arcade), toMiddle: Math.hypot(x, z) }
    place = placeAt(spot, place)
    music.place(place)
  }
  const watch = setInterval(look, LOOK_MS)

  let { open } = worldStore.get()
  const follow = () => {
    const now = worldStore.get()
    if (now.open !== open) {
      if (now.open) say("card-open")
      else say(open === ARCADE_ID ? "arcade-out" : "card-close")
      open = now.open
    }
    const covered = !!now.open || now.covered
    effects.duck(covered)
    music.duck(covered, now.hushed)
  }
  const unfollow = worldStore.subscribe(follow)

  look()
  follow()
  music.play()

  return {
    visit(where) {
      onWebsite = where === "website"
      effects.away(onWebsite)
      if (onWebsite) music.place("website")
      else look()
    },
    close() {
      clearInterval(watch)
      unfollow()
      letDayGo()
      effects.away(true)
      music.close()
      setTimeout(effects.close, FADE_MS)
    },
  }
}
