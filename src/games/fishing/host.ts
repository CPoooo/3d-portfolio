/**
 * The arcade's contract, as this game sees it. The frame in src/arcade owns the
 * real types; these match them by shape, so the game can be built and tested alone.
 */
export type ArcadeHost = {
  /** False unless the visitor turned sound on. */
  sound: boolean
  /** Cut motion that isn't needed to play. */
  reducedMotion: boolean
  /** Goes in front of every localStorage key. */
  storagePrefix: string
  /** Tests only: makes every random choice repeatable. */
  seed?: number
  exit(): void
}

export type ArcadeHandle = {
  setPaused(paused: boolean): void
  setSound(on: boolean): void
  destroy(): void
}
