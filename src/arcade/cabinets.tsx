"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Gamepad2 } from "lucide-react"

import { worldStore } from "@/components/world/store"
import { arcade } from "@/content/arcade"
import { readSound } from "@/lib/sound"
import type { Cabinet } from "./contract"
import type { GameFrame } from "./game-frame"
import { cabinetById, cabinetOf, cabinets } from "./registry"

/**
 * Whatever offers a game to play: it is given `play`, and the frame opens over it. Render this inside
 * any dialog the buttons are in, or a tap in the game would count as a tap outside and close it.
 *
 * The frame is fetched when the first cabinet opens, so neither it nor a game is in anyone's first
 * download. Fetched by hand and not with `dynamic`, which would take the whole page down if that failed.
 */
function Playable({ back, island = false, children }: { back: string; /** The 3D island is right behind, and worth seeing round a game that floats. */ island?: boolean; children: (play: (cabinet: Cabinet) => void) => ReactNode }) {
  const [playing, setPlaying] = useState<Cabinet | null>(null)
  const [broken, setBroken] = useState<Cabinet | null>(null)
  const [Frame, setFrame] = useState<typeof GameFrame | null>(null)
  /** Games follow the choice made for the island. An instrument is heard until it is told not to be. */
  const [sound, setSound] = useState(() => ({ games: readSound(), aloud: true }))
  /** What was opened last, which is still in the frame while that fades out. */
  const [aloud, setAloud] = useState(false)
  const [floating, setFloating] = useState(false)
  const kind = aloud ? "aloud" : "games"

  const play = (cabinet: Cabinet) => {
    setAloud(!!cabinet.aloud)
    setSound((s) => ({ ...s, aloud: true }))
    setFloating(false)
    setPlaying(cabinet)
    setBroken(null)
    if (Frame) return
    import("./game-frame").then(
      (m) => setFrame(() => m.GameFrame),
      (error) => {
        console.error("The arcade's frame didn't load", error)
        setPlaying(null)
        setBroken(cabinet)
      }
    )
  }

  // The world waits only while something really covers it, and never stays stopped if this goes away.
  const covering = !!playing && !!Frame
  const bare = floating && island
  useEffect(() => {
    if (!covering) return
    worldStore.setGame({ covered: !bare, hushed: aloud, bare })
    return () => worldStore.setGame()
  }, [covering, bare, aloud])

  return (
    <>
      {children(play)}
      {playing && !Frame && (
        <p role="status" className="mt-3 basis-full text-sm font-medium">
          {arcade.frame.loading}
        </p>
      )}
      {broken && (
        <p role="alert" className="mt-3 basis-full text-sm font-medium">
          {arcade.frame.broken}. {arcade.frame.brokenDetail}{" "}
          {broken.page && (
            <a href={broken.page} target="_blank" rel="noopener" className="underline underline-offset-4">
              {arcade.frame.brokenLink}
            </a>
          )}
        </p>
      )}
      {Frame && <Frame cabinet={playing} back={back} sound={sound[kind]} onSound={(on) => setSound((s) => ({ ...s, [kind]: on }))} floating={floating} onFloat={setFloating} clear={bare} onClose={() => setPlaying(null)} />}
    </>
  )
}

/** What the button is called: two of them on a page must not sound the same. */
const playLabel = (c: Cabinet) => `${arcade.play}: ${c.title}`

/**
 * Every cabinet, as a button that opens it. On the arcade's card, and on the website.
 * The signs are handed in, so the website can draw them on the server and send no script for them.
 */
export function Cabinets({ signs, island }: { signs: Record<string, ReactNode>; island?: boolean }) {
  return (
    <Playable back={arcade.frame.backToGames} island={island}>
      {(play) => (
        <ul className="grid gap-2">
          {cabinets.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => play(c)}
                aria-label={playLabel(c)}
                aria-describedby={`cabinet-${c.id}`}
                className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-background/60 p-2.5 text-left transition-colors hover:bg-muted active:scale-[0.99]"
              >
                {signs[c.id]}
                <span className="min-w-0 flex-1">
                  <span className="block text-base leading-tight font-semibold tracking-[-0.02em]">{c.title}</span>
                  <span id={`cabinet-${c.id}`} className="mt-0.5 block text-sm leading-snug text-pretty">
                    {c.line}
                    {c.note && <span className="mt-1 block text-muted-foreground">{c.note}</span>}
                  </span>
                </span>
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor">
                    <path d="M7 4.5v15l13-7.5z" />
                  </svg>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Playable>
  )
}

/** One game's own button: by its own id, or for the card of the project it belongs to. */
export function PlayButton({ project, game, island, className }: { project?: string; game?: string; island?: boolean; className: string }) {
  const cabinet = game ? cabinetById(game) : project && cabinetOf(project)
  if (!cabinet) return null
  return (
    <Playable back={arcade.frame.back} island={island}>
      {(play) => (
        <button type="button" onClick={() => play(cabinet)} aria-label={playLabel(cabinet)} className={className}>
          <Gamepad2 className="size-4" />
          {arcade.play}
        </button>
      )}
    </Playable>
  )
}
