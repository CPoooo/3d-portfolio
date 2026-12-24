/** Has this visitor closed the first-visit welcome? It shows once, until they say "Got it". */
import { browserStorage, readChoice, storeChoice, type StorageLike } from "./storage"

export const WELCOME_KEY = "cp-welcome"

export function welcomed(s: StorageLike | null = browserStorage()): boolean {
  return readChoice(WELCOME_KEY, ["seen"], s) !== null
}

export function storeWelcomed(s: StorageLike | null = browserStorage()) {
  storeChoice(WELCOME_KEY, "seen", s)
}
