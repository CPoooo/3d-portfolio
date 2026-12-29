/** Which sparks this visitor has found (spec 42). Kept on their own device, and nowhere else. */
import { SPARKS } from "@/content/sparks"
import { browserStorage, storeChoice, type StorageLike } from "./storage"

export const SPARKS_KEY = "cp-sparks"

/** From storage and back: the numbers of the sparks found, with spaces between. Anything odd in there is left out. */
export function readSparks(s: StorageLike | null = browserStorage()): ReadonlySet<number> {
  let kept = ""
  try {
    kept = s?.getItem(SPARKS_KEY) ?? ""
  } catch {}
  return new Set(kept.split(" ").filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < SPARKS.length))
}

const listeners = new Set<() => void>()
let found: ReadonlySet<number> | null = null

export const sparks = {
  get: () => (found ??= readSparks()),
  all: () => sparks.get().size === SPARKS.length,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
  find(spark: number) {
    if (sparks.get().has(spark)) return
    set(new Set([...sparks.get(), spark]))
  },
  /** Put them all back out, to find again. */
  scatter: () => set(new Set()),
}

function set(next: ReadonlySet<number>) {
  found = next
  storeChoice(SPARKS_KEY, [...next].join(" "), browserStorage())
  listeners.forEach((l) => l())
}
