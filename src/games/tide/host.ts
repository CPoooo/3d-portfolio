/**
 * The arcade contract, version 1 (docs/specs/21-arcade.md). Kept here so the
 * game builds on its own. The arcade's own types have the same shape, so the
 * game fits them without a cast.
 */
export type ArcadeHost = {
  sound: boolean
  reducedMotion: boolean
  storagePrefix: string
  seed?: number
  exit(): void
}

export type ArcadeHandle = {
  setPaused(paused: boolean): void
  setSound(on: boolean): void
  destroy(): void
}
