"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Footprints, Sailboat } from "lucide-react"

import { worldStore } from "../store"
import { board, offerStore, stepAshore } from "./sail-store"

const OFFERS = {
  board: { label: "Get in the boat", Icon: Sailboat, act: board },
  ashore: { label: "Step ashore", Icon: Footprints, act: stepAshore },
} as const

/** The one button the boat needs, in the same spot and style as "Open …" (which also hands it `className`, to stay clear of the joystick). E or Enter presses it too. */
export function BoatPrompt({ className = "" }: { className?: string }) {
  const offer = useSyncExternalStore(offerStore.subscribe, offerStore.get, () => null)

  useEffect(() => {
    if (!offer) return
    const onKey = (e: KeyboardEvent) => {
      // A place in reach gets the key first; its own handler opens it.
      if (e.target !== document.body || worldStore.get().open || worldStore.get().near) return
      // Holding the key down must not hop straight back out.
      if (e.repeat) return
      if (e.key !== "Enter" && e.key.toLowerCase() !== "e") return
      e.preventDefault()
      OFFERS[offer].act()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [offer])

  if (!offer) return null
  const { label, Icon, act } = OFFERS[offer]
  return (
    <button
      // A new button for each offer, so the pressed one lets go of the focus and the arrow keys sail.
      key={offer}
      type="button"
      onClick={act}
      className={`pointer-events-auto mx-3 flex min-h-14 animate-in items-center gap-3 rounded-full bg-white py-2 pr-6 pl-2 text-left text-base font-semibold shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 duration-200 zoom-in-95 fade-in-0 active:scale-95 ${className}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[oklch(0.62_0.17_250)] text-white">
        <Icon className="size-5" />
      </span>
      {label}
      <kbd className="ml-1 hidden rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] font-medium text-black/50 sm:inline">E</kbd>
    </button>
  )
}
