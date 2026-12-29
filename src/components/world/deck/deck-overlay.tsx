"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Anchor, Armchair, Binoculars, Check, ChevronLeft, ChevronRight, Fish, Footprints, Map as MapIcon, Music, Navigation, Palette, Sailboat, VolumeX } from "lucide-react"

import { PromptButton } from "../boat/prompt-button"
import { worldStore } from "../store"
import { stationNear, type StationId } from "./deck"
import { deck } from "./deck-state"
import { carryOn, deckStore, kit, openShop, operate, setCourse, setSail, sight, swingTo } from "./deck-store"
import { FISH } from "./fishing"
import { glassShare } from "./spyglass"
import { Workshop } from "./workshop"

const useDeck = () => useSyncExternalStore(deckStore.subscribe, deckStore.get, () => 0)

/* ------------------------------------------------------------------ button */

const USE: Record<StationId, { label: string; Icon: typeof Anchor }> = {
  spyglass: { label: "Use the spyglass", Icon: Binoculars },
  table: { label: "Look at the map", Icon: MapIcon },
  rod: { label: "Cast a line", Icon: Fish },
  music: { label: "Play a tune", Icon: Music },
  chair: { label: "Sit back", Icon: Armchair },
}

type Choice = { label: string; Icon: typeof Anchor; act: () => void; urgent?: boolean; free?: boolean } | null

function choice(): Choice {
  if (!deck.down || deck.open <= 0.92) return null
  if (deck.doing === "spyglass") return { label: "Put it down", Icon: Check, act: carryOn }
  if (deck.doing === "chair") return { label: "Stand up", Icon: Footprints, act: carryOn }
  if (deck.doing === "rod") {
    const { phase } = kit.fishing
    if (phase === "reel") return null
    if (phase === "bite") return { label: "Pull!", Icon: Fish, act: carryOn, urgent: true }
    return { label: phase === "cast" || phase === "wait" ? "Wait for it" : "Cast again", Icon: Fish, act: carryOn }
  }
  const near = stationNear(deck.pos)?.id
  if (near === "music" && deck.music) return { label: "Stop the music", Icon: VolumeX, act: () => operate("music") }
  if (near) return { ...USE[near], act: () => operate(near) }
  return { label: "Set sail", Icon: Sailboat, act: setSail, free: true }
}

/** The boat's one button while you're at anchor. E or Enter presses it too. */
export function DeckPrompt({ className = "" }: { className?: string }) {
  useDeck()
  const now = choice()
  const act = useRef(now?.act)
  useEffect(() => {
    act.current = now?.act
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body || worldStore.get().open || e.repeat) return
      if (e.key === "Escape" && deck.doing) return carryOn()
      if (e.key !== "Enter" && e.key.toLowerCase() !== "e") return
      e.preventDefault()
      act.current?.()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  if (!now) return null
  const { free, ...button } = now
  return (
    <div className={`flex flex-wrap-reverse items-center gap-y-2 ${className}`}>
      <PromptButton key={now.label} {...button} />
      {free && (
        <button type="button" onClick={openShop} className="pointer-events-auto mx-3 flex h-12 animate-in items-center gap-2 rounded-full bg-[#ffd35c] pr-4 pl-3 text-sm font-semibold shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 duration-200 zoom-in-95 fade-in-0 active:scale-95">
          <Palette className="size-5" /> Paint
        </button>
      )}
    </div>
  )
}

/* ----------------------------------------------------------------- overlay */

/** What lies over the picture on the deck: the round of the spyglass, and the card for what you caught. */
export function DeckOverlay() {
  useDeck()
  return (
    <>
      <Glass />
      <Catch />
      {deck.doing === "paint" && <Workshop />}
    </>
  )
}

function Glass() {
  const iris = useRef<HTMLDivElement>(null)
  const [up, setUp] = useState(false)
  const [seen, setSeen] = useState<ReturnType<typeof sight> | null>(null)
  const doing = deck.doing === "spyglass"
  const spotted = !!kit.whale.spotted

  // The iris follows the camera's own clock, so the swap always happens while it is shut.
  useEffect(() => {
    let id = 0
    let last = 0
    let was = ""
    const frame = (t: number) => {
      const { look } = deck
      setUp(look > 0)
      if (iris.current) iris.current.style.transform = `scale(${look < 0.5 ? 2.6 * (1 - look * 2) : look * 2 - 1})`
      if (look > 0.5 && t - last > 120) {
        last = t
        const s = sight()
        const key = [s.on?.id, s.left.id, s.right.id].join()
        if (key !== was) {
          was = key
          setSeen(s)
        }
      }
      if (look > 0 || deck.doing === "spyglass") id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [doing])

  if (!up) return null
  const across = `${glassShare(window.innerWidth, window.innerHeight) * 100}vmin`
  const pill = "pointer-events-auto flex h-11 items-center gap-1 rounded-full bg-white/95 text-sm font-semibold text-[oklch(0.25_0.04_250)] active:scale-95"
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div className="absolute inset-0 grid place-items-center">
        <div
          ref={iris}
          style={{ width: across, height: across, boxShadow: "inset 0 0 0 10px #ff8a3d, inset 0 0 0 16px #fff6dc, inset 0 0 44px 14px rgb(13 26 46 / 0.45), 0 0 0 300vmax #14233c" }}
          className="shrink-0 rounded-full"
        />
      </div>
      {doing && seen && (
        <>
          <div className="absolute inset-x-0 top-1/2 flex min-h-11 -translate-y-[calc(44vmin+6.75rem)] animate-in items-center justify-center gap-3 text-center text-base font-semibold text-white fade-in-0 duration-300 landscape:translate-y-[calc(35vmin-6.5rem)] landscape:text-shadow-md" aria-live="polite">
            {spotted ? (
              "You found the paper whale!"
            ) : seen.on ? (
              <>
                <span>{seen.on.name}</span>
                <button type="button" onClick={() => setCourse(seen.on!.id)} className="pointer-events-auto flex h-11 items-center gap-2 rounded-full bg-[#ffd35c] px-4 text-sm text-[oklch(0.25_0.04_250)] active:scale-95">
                  <Navigation className="size-4" /> Set course
                </button>
              </>
            ) : (
              "Swipe to look around"
            )}
          </div>
          {/* Both rows are above the lens on a phone held upright, clear of the stick; either side of it on a wide screen. */}
          <div className="absolute inset-x-0 top-1/2 mx-auto flex w-[min(92vw,34rem)] -translate-y-[calc(44vmin+3.5rem)] animate-in justify-between gap-2 fade-in-0 duration-300 landscape:w-[calc(70vmin+24rem)] landscape:max-w-[96vw] landscape:-translate-y-1/2">
            <button type="button" onClick={() => swingTo(seen.left.id)} className={`${pill} pr-4 pl-2`}>
              <ChevronLeft className="size-5" /> {seen.left.name}
            </button>
            <button type="button" onClick={() => swingTo(seen.right.id)} className={`${pill} pr-2 pl-4`}>
              {seen.right.name} <ChevronRight className="size-5" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function Catch() {
  const { phase, why } = kit.fishing
  const { news } = kit
  const box = "pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+8rem)] z-30 mx-auto w-fit max-w-[min(20rem,calc(100vw-1.5rem))] animate-in rounded-3xl bg-white text-center text-[oklch(0.25_0.04_250)] shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 fade-in-0 zoom-in-95"
  if (deck.doing !== "rod") return null
  if (news && phase === "landed") {
    const kinds = Object.keys(kit.book).length
    return (
      <div key={news.fish.id + news.cm} role="status" className={`${box} px-5 py-3.5`}>
        <p className="text-lg font-bold">
          {news.fish.name}, <span className="tabular-nums">{news.cm} cm</span>
        </p>
        <p className="text-sm">{news.fish.line}</p>
        <p className="mt-1 text-sm font-semibold text-[oklch(0.5_0.16_45)]">
          {news.best ? "Your biggest yet. " : ""}
          {kinds} of {FISH.length} kinds caught
        </p>
      </div>
    )
  }
  if (phase === "lost")
    return (
      <p role="status" className={`${box} px-5 py-2.5 text-sm font-semibold`}>
        {why === "early" ? "Too soon. Wait until the float goes under." : "It got away. Be quicker next time."}
      </p>
    )
  return null
}
