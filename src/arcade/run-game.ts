import { CONTRACT, type ArcadeHandle, type ArcadeHost, type Cabinet } from "./contract"

type Options = {
  cabinet: Pick<Cabinet, "id" | "load">
  el: HTMLElement
  host: Pick<ArcadeHost, "reducedMotion" | "exit" | "float">
  onReady: () => void
  onFail: (error: unknown) => void
}

/**
 * Loads a game and keeps it in step with the frame. A visitor can close the frame, mute it or
 * switch tabs while the game is still downloading, so the newest wishes are kept here and the
 * game gets them the moment it starts. Starts silent and running.
 */
export function runGame({ cabinet, el, host, onReady, onFail }: Options): ArcadeHandle {
  let sound = false
  let paused = false
  let ended = false
  let game: ArcadeHandle | null = null

  const start = async () => {
    const found = await cabinet.load()
    if (ended) return
    if (found.contract !== CONTRACT) throw new Error(`${cabinet.id} speaks contract ${found.contract}, not ${CONTRACT}`)
    game = found.mount(el, { ...host, sound, storagePrefix: `cp-arcade:${cabinet.id}:` })
    if (paused) game.setPaused(true)
    await game.ready
    if (!ended) onReady()
  }
  start().catch((error) => {
    game?.destroy()
    game = null
    if (!ended) onFail(error)
  })

  return {
    setPaused(next) {
      if (next === paused) return
      paused = next
      game?.setPaused(next)
    },
    setSound(next) {
      if (next === sound) return
      sound = next
      game?.setSound(next)
    },
    destroy() {
      ended = true
      game?.destroy()
      game = null
    },
  }
}
