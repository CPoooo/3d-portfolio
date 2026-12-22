/**
 * What the frame around a game or a playable project gives it, and gets back.
 * The same shapes as spec 21's src/arcade/contract.ts, so that frame can hold a
 * playable unchanged. Once that file is on main, delete this one and import from there.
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

export type ArcadeModule = {
  contract: 1
  meta: { id: string; title: string; controls: string }
  mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle
}
