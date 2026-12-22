/**
 * What the site and a game agree on (spec 21). The site owns the frame, the game owns
 * everything inside the one element it is given, and neither knows how the other is made.
 */

/** Goes up when a game would have to change its own code to keep working here. */
export const CONTRACT = 1

export type ArcadeHost = {
  /** False unless the visitor turned sound on. */
  sound: boolean
  /** Leave out motion that isn't needed. */
  reducedMotion: boolean
  /** Goes in front of every localStorage key the game uses. */
  storagePrefix: string
  /** Tests only: makes every random choice repeatable. */
  seed?: number
  /** For a game with its own way out. Closing is the frame's job, so using it is optional. */
  exit(): void
}

export type ArcadeHandle = {
  /** Stop every timer, frame and sound. Unpausing carries on from the same place. */
  setPaused(paused: boolean): void
  setSound(on: boolean): void
  /** Remove every listener, timer, worker and node. The element can be mounted again afterwards. */
  destroy(): void
}

export type ArcadeModule = {
  contract: number
  meta: { id: string; title: string; controls: string }
  mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle
}

type CabinetFacts = { id: string; title: string; line: string }

/** A game that plays inside the frame. Nothing of it is downloaded before `load` is called. */
export type ModuleCabinet = CabinetFacts & {
  kind: "module"
  load: () => Promise<ArcadeModule>
  /** Where to send a visitor when the game won't start. */
  page: string
}

/** A game that lives at its own address and opens in its own tab. */
export type PageCabinet = CabinetFacts & { kind: "page"; href: string }

export type Cabinet = ModuleCabinet | PageCabinet
