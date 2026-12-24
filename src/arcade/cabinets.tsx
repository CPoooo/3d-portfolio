"use client"

import { useEffect, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import { Gamepad2 } from "lucide-react"

import { worldStore } from "@/components/world/store"
import { arcade } from "@/content/arcade"
import type { Cabinet } from "./contract"
import { cabinetOf, cabinets } from "./registry"

/** Fetched when the first cabinet opens, so neither the frame nor a game is in anyone's first download. */
const GameFrame = dynamic(() => import("./game-frame").then((m) => m.GameFrame), { ssr: false })

/**
 * Whatever offers a game to play: it is given `play`, and the frame opens over it. Render this inside
 * any dialog the buttons are in, or a tap in the game would count as a tap outside and close it.
 */
function Playable({ children }: { children: (play: (cabinet: Cabinet) => void) => ReactNode }) {
  const [playing, setPlaying] = useState<Cabinet | null>(null)
  const [everPlayed, setEverPlayed] = useState(false)
  const [sound, setSound] = useState(false)

  const show = (cabinet: Cabinet | null) => {
    setPlaying(cabinet)
    if (cabinet) setEverPlayed(true)
    worldStore.setCovered(!!cabinet)
  }

  // Never leave the world stopped if this goes away in the middle of a game.
  useEffect(() => () => worldStore.setCovered(false), [])

  return (
    <>
      {children(show)}
      {everPlayed && <GameFrame cabinet={playing} sound={sound} onSound={setSound} onClose={() => show(null)} />}
    </>
  )
}

/** Every cabinet, as a button that opens it. On the arcade's card, and on the website. */
export function Cabinets() {
  return (
    <Playable>
      {(play) => (
        <ul className="grid gap-3">
          {cabinets.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => play(c)}
                aria-label={c.title}
                aria-describedby={`cabinet-${c.id}`}
                className="group flex min-h-16 w-full items-center gap-4 rounded-2xl border border-border bg-background/60 p-4 text-left transition-colors hover:bg-muted active:scale-[0.99]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-lg leading-tight font-semibold tracking-[-0.02em]">{c.title}</span>
                  <span id={`cabinet-${c.id}`} className="mt-1 block text-sm leading-snug text-pretty">
                    {c.line}
                    {c.note && <span className="mt-1 block text-muted-foreground">{c.note}</span>}
                  </span>
                </span>
                <span aria-hidden className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                  {arcade.play}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Playable>
  )
}

/** One game's own button, for the card of the project it belongs to. */
export function PlayButton({ project, className }: { project: string; className: string }) {
  const cabinet = cabinetOf(project)
  if (!cabinet) return null
  return (
    <Playable>
      {(play) => (
        <button type="button" onClick={() => play(cabinet)} className={className}>
          <Gamepad2 className="size-4" />
          {arcade.play}
        </button>
      )}
    </Playable>
  )
}
