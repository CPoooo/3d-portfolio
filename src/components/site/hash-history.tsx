"use client"

import { useEffect } from "react"

/**
 * Following a plain `#section` link gives the browser a history entry that Next knows nothing about. Going back to
 * such an entry from another page changes the address and leaves the other page on screen. So each one gets the state
 * of the page it belongs to. Plain links stay plain: they work without script, and the browser scrolls and moves focus.
 */
export function HashHistory() {
  useEffect(() => {
    let state: unknown = history.state
    const remember = () => {
      state = history.state ?? state
    }
    const repair = () => {
      if (history.state === null && state) history.replaceState(state, "")
    }
    document.addEventListener("click", remember, true)
    window.addEventListener("hashchange", repair)
    return () => {
      document.removeEventListener("click", remember, true)
      window.removeEventListener("hashchange", repair)
    }
  }, [])
  return null
}
