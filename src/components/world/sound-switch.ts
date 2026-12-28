/**
 * Whether the island makes a sound. It lives outside React, so the music
 * carries on while a visitor crosses between the world and the website.
 * Off until a tap, and then nothing of the engine is downloaded (spec 09).
 */
import { readSound, storeSound } from "@/lib/sound"

import type { IslandSound } from "./island-sound"

type Where = "world" | "website"
type Playing = { ctx: AudioContext; island?: IslandSound }

let where: Where = "world"
/** Set while sound is on. `island` follows once its code has arrived. */
let playing: Playing | null = null

const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

function start() {
  if (playing) return
  // Inside the tap itself: Safari refuses a context made after the import answers.
  const mine: Playing = { ctx: new AudioContext() }
  playing = mine
  // And started here too. Asked again once the code is here, a slow download has used the tap up, and the first tap stays silent.
  mine.ctx.resume().catch(() => {})
  import("./island-sound").then(
    (m) => {
      // Turned off again before it arrived.
      if (playing !== mine) return void mine.ctx.close().catch(() => {})
      mine.island = m.openIslandSound(mine.ctx)
      mine.island.visit(where)
    },
    (error) => {
      console.error("The island's sound didn't load", error)
      mine.ctx.close().catch(() => {})
      if (playing === mine) playing = null
      tell()
    }
  )
}

function stop() {
  playing?.island?.close()
  playing = null
}

export const soundSwitch = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
  /** What the visitor chose, even before their first tap has let it play. */
  chosen: () => !!playing || readSound(),
  /** Making sound now, or about to. */
  running: () => !!playing,
  /** Call from inside a tap. */
  set(on: boolean) {
    storeSound(on)
    if (on) start()
    else stop()
    tell()
  },
  visit(next: Where) {
    where = next
    playing?.island?.visit(next)
  },
}
