"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import dynamic from "next/dynamic"
import { Code } from "lucide-react"

import { lens } from "@/content/lens"
import { say } from "@/lib/sound"
import { LensBoundary } from "@/components/world/lens/lens-boundary"
import { lensEls } from "@/components/world/lens/lens-els"
import { worldStore } from "@/components/world/store"

const CodePanel = dynamic(() => import("./code-panel").then((m) => m.CodePanel), { ssr: false })

/**
 * The code lens (spec 40): a small button by the map. Until it is pressed, nothing on the island is different and
 * nothing more is downloaded. Then a dotted edge shows what can be opened, and a tap on it opens its code.
 */
export function LensButton() {
  const { lens: on, lensFailed, part } = useSyncExternalStore(worldStore.subscribe, worldStore.get, worldStore.get)
  /** Whether the code was asked for with a key, so the keyboard should land in it. */
  const keyed = useRef(false)

  useEffect(() => {
    if (!on) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") worldStore.setLens(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [on])

  // The same paper sounds as a place's card.
  const reading = !!part
  useEffect(() => {
    if (!reading) return
    say("card-open")
    return () => say("card-close")
  }, [reading])

  if (lensFailed) return null
  return (
    <>
      <button
        ref={(el) => {
          lensEls.button = el
          return () => void (lensEls.button = null)
        }}
        type="button"
        data-testid="lens"
        aria-pressed={on}
        aria-label={on ? lens.close : lens.open}
        onClick={(e) => {
          // After a click, the keys go back to walking: nobody should have to click the island first.
          if (e.detail) e.currentTarget.blur()
          keyed.current = false
          worldStore.setLens(!on)
        }}
        className={`pointer-events-auto absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+3.75rem)] right-[10rem] z-40 grid size-11 animate-in place-items-center rounded-full shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 backdrop-blur-xl duration-500 fade-in-0 active:scale-95 pointer-fine:right-36 pointer-coarse:sm:right-[12.25rem] pointer-coarse:short:sm:right-[10.75rem] pointer-fine:short:right-[7.5rem] ${on ? "bg-[#ffd76b] text-[oklch(0.25_0.04_250)]" : "bg-white/90 text-[oklch(0.35_0.05_250)]"} ${part ? "pointer-events-none opacity-0" : ""}`}
        inert={!!part}
      >
        <Code className="size-5" />
      </button>
      {on && (
        <>
          <div className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${part ? "opacity-0" : ""}`} aria-hidden>
            <Edge />
          </div>
          <LensBoundary>
            <CodePanel keyed={keyed} />
          </LensBoundary>
        </>
      )}
      {on && !part && (
        // Also the way in when the windmill is out of sight, and for a keyboard.
        <button
          type="button"
          data-testid="lens-hint"
          onClick={(e) => {
            keyed.current = !e.detail
            worldStore.openPart("blades")
          }}
          className="pointer-events-auto absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+10.25rem)] left-1/2 z-30 min-h-11 -translate-x-1/2 animate-in rounded-full bg-white px-5 text-sm font-semibold whitespace-nowrap shadow-[0_8px_24px_-12px_rgb(20_40_80/0.5)] duration-300 fade-in-0 active:scale-95 sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+4.25rem)]"
        >
          {lens.hint}
        </button>
      )}
    </>
  )
}

/** The scene moves it onto the windmill every frame. */
function Edge() {
  return (
    <div
      ref={(el) => {
        lensEls.edge = el
        return () => void (lensEls.edge = null)
      }}
      data-testid="lens-edge"
      className="invisible absolute top-0 left-0 rounded-[1.5rem] border-4 border-dotted border-white drop-shadow-[0_1px_2px_rgb(20_40_80/0.6)]"
    />
  )
}
