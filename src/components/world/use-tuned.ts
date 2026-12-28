import { useSyncExternalStore } from "react"

import { worldStore } from "./store"

const tuned = () => worldStore.get().tuned

/** A part's own numbers, or the ones a visitor has set with the code lens (spec 40) until they close it. */
export function useTuned<T extends Record<string, number>>(numbers: T): T {
  return { ...numbers, ...useSyncExternalStore(worldStore.subscribe, tuned, tuned) }
}
