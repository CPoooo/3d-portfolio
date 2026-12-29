"use client"

import { lazy, Suspense, useEffect, useSyncExternalStore } from "react"
import { Anchor, Footprints, Sailboat } from "lucide-react"

import { worldStore } from "../store"
import { PromptButton } from "./prompt-button"
import { board, offerStore, stepAshore } from "./sail-store"

// They come with the deck itself, which is only fetched once you're aboard.
const DeckPrompt = lazy(() => import("../deck/deck-overlay").then((m) => ({ default: m.DeckPrompt })))
const Overlay = lazy(() => import("../deck/deck-overlay").then((m) => ({ default: m.DeckOverlay })))

const OFFERS = {
  board: { label: "Get in the boat", Icon: Sailboat, act: board },
  ashore: { label: "Step ashore", Icon: Footprints, act: stepAshore },
  anchor: { label: "Drop anchor", Icon: Anchor, act: () => void import("../deck/deck-store").then((m) => m.dropAnchor()) },
} as const

/** The one button the boat needs, in the same spot and style as "Open …" (which also hands it `className`, to stay clear of the joystick). E or Enter presses it too. */
export function BoatPrompt({ className = "" }: { className?: string }) {
  const offer = useSyncExternalStore(offerStore.subscribe, offerStore.get, () => null)
  const mine = offer === "deck" ? null : offer

  useEffect(() => {
    if (!mine) return
    const onKey = (e: KeyboardEvent) => {
      // A place in reach gets the key first; its own handler opens it.
      if (e.target !== document.body || worldStore.get().open || worldStore.get().near) return
      // Holding the key down must not hop straight back out.
      if (e.repeat) return
      if (e.key !== "Enter" && e.key.toLowerCase() !== "e") return
      e.preventDefault()
      OFFERS[mine].act()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mine])

  if (offer === "deck")
    return (
      <Suspense fallback={null}>
        <DeckPrompt className={className} />
      </Suspense>
    )
  return mine && <PromptButton key={mine} {...OFFERS[mine]} className={className} />
}

/** What the deck lays over the picture. Put it anywhere that fills the screen, under the buttons. */
export function DeckOverlay() {
  const offer = useSyncExternalStore(offerStore.subscribe, offerStore.get, () => null)
  return offer === "deck" ? (
    <Suspense fallback={null}>
      <Overlay />
    </Suspense>
  ) : null
}
