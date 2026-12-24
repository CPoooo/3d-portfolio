"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"

import { worldStore } from "@/components/world/store"

const CommandMenu = dynamic(() => import("./command-menu"), { ssr: false })

const OPEN_COMMAND_MENU = "open-command-menu"

export function openCommandMenu() {
  window.dispatchEvent(new Event(OPEN_COMMAND_MENU))
}

/** Listens for ⌘K or Ctrl K, and downloads the menu the first time it is wanted. */
export function CommandKey() {
  const [open, setOpen] = useState(false)
  const [wanted, setWanted] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey)) return
      e.preventDefault()
      // A game fills the screen: the menu would open behind it and take the keyboard.
      if (worldStore.get().covered) return
      setWanted(true)
      setOpen((o) => !o)
    }
    const onOpen = () => {
      setWanted(true)
      setOpen(true)
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener(OPEN_COMMAND_MENU, onOpen)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(OPEN_COMMAND_MENU, onOpen)
    }
  }, [])

  return wanted ? <CommandMenu open={open} setOpen={setOpen} /> : null
}
