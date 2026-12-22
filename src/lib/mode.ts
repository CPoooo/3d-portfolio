/**
 * Play (the 3D world) or Lame (website mode, the regular site).
 * Pure rules, plus reading and storing the visitor's choice.
 */
import { browserStorage, readChoice, storeChoice, type StorageLike } from "./storage"

export type Mode = "play" | "lame"

export const MODE_KEY = "cp-mode"

export type ModeEnv = {
  stored: string | null
  reducedMotion: boolean
  webgl: boolean
  saveData?: boolean
  deviceMemory?: number
  hardwareConcurrency?: number
}

/** Can this device run the 3D world well? */
export function canPlay(env: Omit<ModeEnv, "stored">) {
  if (env.reducedMotion || !env.webgl || env.saveData) return false
  if (env.deviceMemory !== undefined && env.deviceMemory <= 2) return false
  if (env.hardwareConcurrency !== undefined && env.hardwareConcurrency <= 2) return false
  return true
}

export function resolveMode(env: ModeEnv): Mode {
  if (!canPlay(env)) return "lame"
  if (env.stored === "play" || env.stored === "lame") return env.stored
  return "play"
}

export function readStoredMode(s: StorageLike | null = browserStorage()): Mode | null {
  return readChoice<Mode>(MODE_KEY, ["play", "lame"], s)
}

export function storeMode(mode: Mode, s: StorageLike | null = browserStorage()) {
  storeChoice(MODE_KEY, mode, s)
}
