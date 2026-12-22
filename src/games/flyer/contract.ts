/**
 * The arcade contract, version 1 (docs/specs/21-arcade.md, part A).
 *
 * These copy the shapes in src/arcade/contract.ts so this folder has no import
 * from outside itself. TypeScript checks that they match where the game is
 * registered.
 */
export type ArcadeHost = {
  /** Sound state when the game opens. */
  sound: boolean
  /** Cut non-essential motion when true. */
  reducedMotion: boolean
  /** Prefix for every localStorage key, e.g. "cp-arcade:flyer:". */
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
