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
  /**
   * For a game that can shrink to a panel: true asks the frame to drop everything but its two buttons,
   * so what is behind shows round the panel. The game has the whole screen then, and draws on glass.
   */
  float?(on: boolean): void
}

export type ArcadeHandle = {
  /** Stop every timer, frame and sound. Unpausing carries on from the same place. */
  setPaused(paused: boolean): void
  setSound(on: boolean): void
  /** For a game that still has loading to do after it is mounted: when it can be played. */
  ready?: Promise<void>
  /** Remove every listener, timer, worker and node. The element can be mounted again afterwards. */
  destroy(): void
}

export type ArcadeModule = {
  contract: number
  meta: { id: string; title: string; controls: string }
  mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle
}

/** A game in the arcade. Nothing of it is downloaded before `load` is called. */
export type Cabinet = {
  id: string
  title: string
  line: string
  /** Something a player should know before starting. */
  note?: string
  /** The project this game belongs to, whose card then offers to play it. */
  project?: string
  load: () => Promise<ArcadeModule>
  /** The game's own page, or its project's: where to send a visitor when it won't start. Many games have none. */
  page?: string
  /** The page holds more than the cabinet does, so the frame links to it all the time. */
  fullGame?: boolean
  /** It makes no sound, or none the frame could switch, so the frame shows no sound button. */
  silent?: boolean
  /** It is an instrument: pressing Play on it is asking to hear it, whatever the visitor chose for the island. */
  aloud?: boolean
}
