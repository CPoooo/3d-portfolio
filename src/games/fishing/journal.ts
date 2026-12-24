/** What the device remembers: the best size of each fish, how many, and the best day. */
import { FISH } from "./fish"

export type Journal = { size: number[]; count: number[]; bestDay: number; days: number }

export const emptyJournal = (): Journal => ({ size: FISH.map(() => 0), count: FISH.map(() => 0), bestDay: 0, days: 0 })

const number = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 1e6) : 0)

/** Reads a saved journal, and shrugs off anything it doesn't understand. */
export function parseJournal(text: string | null): Journal {
  const j = emptyJournal()
  if (!text) return j
  try {
    const raw = JSON.parse(text) as Partial<Record<keyof Journal, unknown>> | null
    if (!raw || typeof raw !== "object") return j
    const list = (v: unknown, i: number) => (Array.isArray(v) ? number(v[i]) : 0)
    FISH.forEach((fish, i) => {
      j.size[i] = Math.min(list(raw.size, i), fish.size[1])
      j.count[i] = j.size[i] ? Math.max(1, list(raw.count, i)) : 0
    })
    j.bestDay = number(raw.bestDay)
    j.days = number(raw.days)
  } catch {
    // A broken save is an empty journal, not a broken game.
  }
  return j
}

export const found = (j: Journal) => j.size.filter(Boolean).length

type Store = Pick<Storage, "getItem" | "setItem">

/** Storage can be missing or full (private windows do both). The game plays on regardless. */
export function journalStore(prefix: string, open: () => Store) {
  const key = `${prefix}journal`
  return {
    load() {
      try {
        return parseJournal(open().getItem(key))
      } catch {
        return emptyJournal()
      }
    },
    save(j: Journal) {
      try {
        open().setItem(key, JSON.stringify(j))
      } catch {
        // Nothing to do: the journal lasts as long as the game is open.
      }
    },
  }
}
