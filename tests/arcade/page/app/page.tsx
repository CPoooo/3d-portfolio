"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { Dialog } from "@base-ui/react/dialog"

import type { ModuleCabinet } from "@/arcade/contract"
import { cabinets } from "@/arcade/registry"

// The frame itself is only fetched when the first cabinet opens.
const GameFrame = dynamic(() => import("@/arcade/game-frame").then((m) => m.GameFrame), { ssr: false })

/**
 * A stand-in for the island, so the frame can be tested before the arcade has a building.
 * It never ships: it is its own small app, outside src/app. The card is a dialog and the frame
 * opens on top of it, which is how the arcade's card on the island will open a game.
 */
export default function ArcadeTestPage() {
  const [playing, setPlaying] = useState<ModuleCabinet | null>(null)
  const [everPlayed, setEverPlayed] = useState(false)
  const [sound, setSound] = useState(false)
  const play = (cabinet: ModuleCabinet) => {
    setEverPlayed(true)
    setPlaying(cabinet)
  }
  return (
    <main className="world-page grid min-h-dvh place-items-center">
      <div aria-hidden className="world-sky fixed inset-0 -z-10" />
      <Dialog.Root>
        <Dialog.Trigger className="min-h-11 rounded-full bg-white px-5 font-semibold text-black">Open the arcade</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="card"
            className="world-light fixed inset-x-4 top-1/2 z-[90] mx-auto max-w-md -translate-y-1/2 rounded-3xl bg-card p-6 text-card-foreground"
          >
            <Dialog.Title className="text-2xl font-semibold">Arcade</Dialog.Title>
            <ul className="mt-4 grid gap-2">
              {cabinets.map((c) => (
                <li key={c.id}>
                  {c.kind === "module" ? (
                    <button type="button" onClick={() => play(c)} className="min-h-11 w-full rounded-xl bg-muted px-4 text-left">
                      {c.title}
                    </button>
                  ) : (
                    <a href={c.href} target="_blank" rel="noopener" className="flex min-h-11 items-center rounded-xl bg-muted px-4">
                      {c.title}
                    </a>
                  )}
                </li>
              ))}
            </ul>
            {everPlayed && <GameFrame cabinet={playing} sound={sound} onSound={setSound} onClose={() => setPlaying(null)} seed={1} />}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  )
}
