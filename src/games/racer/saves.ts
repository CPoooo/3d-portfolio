import { type Ghost, readGhost } from "./ghost"
import type { Medal, Track } from "./tracks"

/**
 * What the game remembers on this device: the best lap on each track, with its
 * ghost, and which camera you picked. With storage blocked it still remembers
 * until the game is closed.
 */
export type CameraChoice = "follow" | "whole"

export function openSaves(prefix: string) {
  const memory = new Map<string, string>()
  const get = (key: string) => {
    try {
      return memory.get(key) ?? localStorage.getItem(prefix + key)
    } catch {
      return null
    }
  }
  const set = (key: string, value: string) => {
    memory.set(key, value)
    try {
      localStorage.setItem(prefix + key, value)
    } catch {
      // Private window or full storage: the copy in memory is enough.
    }
  }
  return {
    best: (track: Track) => readGhost(get(`lap:${track.id}`), track),
    setBest: (track: Track, ghost: Ghost) => set(`lap:${track.id}`, JSON.stringify(ghost)),
    camera: () => (["follow", "whole"] as const).find((c) => c === get("camera")) ?? null,
    setCamera: (c: CameraChoice) => set("camera", c),
    lastTrack: () => get("track"),
    setLastTrack: (id: string) => set("track", id),
  }
}
export type Saves = ReturnType<typeof openSaves>

/** A time as it is shown, so 11.405 counts as the 11.40 you can see. */
const hundredths = (s: number) => Math.floor(s * 100 + 1e-6) / 100

export function medalFor(track: Track, lap: number): Medal | null {
  return (["gold", "silver", "bronze"] as const).find((m) => hundredths(lap) <= track.medals[m]) ?? null
}

/** The next medal to aim for, or null once you have gold. */
export function nextMedal(track: Track, lap: number): Medal | null {
  return (["bronze", "silver", "gold"] as const).find((m) => hundredths(lap) > track.medals[m]) ?? null
}

export const clock = (s: number) => {
  const c = Math.round(hundredths(s) * 100)
  const m = Math.floor(c / 6000)
  const rest = `${Math.floor((c % 6000) / 100)}`.padStart(m ? 2 : 1, "0") + "." + `${c % 100}`.padStart(2, "0")
  return m ? `${m}:${rest}` : rest
}
