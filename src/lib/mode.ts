/**
 * Play (the 3D world) or Lame (website mode, the regular site).
 * Pure rules plus two storage helpers that never throw.
 */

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

type StorageLike = Pick<Storage, "getItem" | "setItem">

function storage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

export function readStoredMode(s: StorageLike | null = storage()): Mode | null {
  try {
    const v = s?.getItem(MODE_KEY)
    return v === "play" || v === "lame" ? v : null
  } catch {
    return null
  }
}

export function storeMode(mode: Mode, s: StorageLike | null = storage()) {
  try {
    s?.setItem(MODE_KEY, mode)
  } catch {
    // Private browsing or blocked storage: the choice just isn't remembered.
  }
}
