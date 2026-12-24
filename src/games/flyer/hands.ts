/**
 * What is holding the wings folded: fingers, a mouse button or keys.
 *
 * Losing focus matters only to keys. iPhones take focus off a button every
 * time a finger lifts, so for touch it means nothing at all.
 */
export type Hands = {
  down(by: "key" | "pointer", id: string | number): void
  /** False if it wasn't being held. */
  up(by: "key" | "pointer", id: string | number): boolean
  held(): boolean
  dropAll(): void
  /** Focus has gone. Keys can't be heard any more, so they are let go. True if the player was relying on them. */
  loseFocus(): boolean
}

export function makeHands(): Hands {
  const holding = new Set<string>()
  let playingBy: "key" | "pointer" | null = null
  return {
    down(by, id) {
      playingBy = by
      holding.add(`${by}:${id}`)
    },
    up: (by, id) => holding.delete(`${by}:${id}`),
    held: () => holding.size > 0,
    dropAll: () => holding.clear(),
    loseFocus() {
      for (const id of holding) if (id.startsWith("key:")) holding.delete(id)
      return playingBy === "key"
    },
  }
}
