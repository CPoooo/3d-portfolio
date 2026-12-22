/** Small remembered choices in localStorage. Never throws: with storage blocked, the choice just isn't remembered. */

export type StorageLike = Pick<Storage, "getItem" | "setItem">

export function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/** The stored value if it is one of `allowed`, else null. */
export function readChoice<T extends string>(key: string, allowed: readonly T[], s: StorageLike | null): T | null {
  try {
    const v = s?.getItem(key)
    return allowed.find((a) => a === v) ?? null
  } catch {
    return null
  }
}

export function storeChoice(key: string, value: string, s: StorageLike | null) {
  try {
    s?.setItem(key, value)
  } catch {
    // Private browsing or blocked storage.
  }
}
