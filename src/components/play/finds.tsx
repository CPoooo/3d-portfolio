"use client"

import { useSyncExternalStore } from "react"
import { RotateCcw, Sparkle, Wind } from "lucide-react"

import { SPARKS } from "@/content/sparks"
import { worldStore } from "@/components/world/store"
import { sparks } from "@/lib/sparks"

/** How many sparks the visitor has found (spec 42), under the map from the first one on. With all of them, a button puts them back. */
export function SparkCount({ hidden }: { hidden: boolean }) {
  const found = useSyncExternalStore(sparks.subscribe, sparks.get, sparks.get).size
  if (!found) return null
  const all = found === SPARKS.length
  return (
    <div
      data-testid="spark-count"
      className={`pointer-events-none absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+9.75rem)] right-3 z-40 flex w-[5.5rem] flex-col items-center gap-2 transition-opacity duration-500 sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+11.25rem)] sm:right-6 sm:w-28 short:top-[calc(max(0.75rem,env(safe-area-inset-top))+7rem)] short:right-[13.5rem] short:w-[5.5rem] ${hidden ? "opacity-0" : "opacity-100"}`}
    >
      <p key={found} role="status" className="flex animate-in items-center gap-1.5 rounded-full bg-white/90 py-1 pr-3 pl-2 text-sm font-semibold tabular-nums text-[oklch(0.3_0.05_250)] shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] duration-300 zoom-in-75">
        <Sparkle className="size-4 fill-[#ffc531] text-[#d98a00]" />
        <span aria-hidden>
          {found}/{SPARKS.length}
        </span>
        <span className="sr-only">{all ? `All ${found} sparks found` : `${found} of ${SPARKS.length} sparks found`}</span>
      </p>
      {all && (
        <button
          type="button"
          inert={hidden}
          aria-label="Put all the sparks back"
          onClick={sparks.scatter}
          className="pointer-events-auto flex min-h-11 items-center gap-1.5 rounded-full bg-white/90 px-3 text-xs font-semibold text-[oklch(0.35_0.05_250)] shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] active:scale-95"
        >
          <RotateCcw className="size-3.5" />
          Again
        </button>
      )}
    </div>
  )
}

/** Shown while someone is high in the air and has never opened the glider: the one thing about it nobody could guess. */
export function GlideHint({ coarse }: { coarse: boolean }) {
  const { aloft, glided } = useSyncExternalStore(worldStore.subscribe, worldStore.get, worldStore.get)
  // Whoever has every spark has been up there before.
  const visible = aloft && !glided && sparks.get().size < SPARKS.length
  return (
    <div
      aria-live="polite"
      data-testid="glide-hint"
      className={`pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+13rem)] z-30 flex justify-center px-4 transition-all duration-200 sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+4.25rem)] ${visible ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"}`}
    >
      {visible && (
        <p className="flex items-center gap-2.5 rounded-3xl bg-white px-4 py-2.5 text-sm font-medium shadow-[0_8px_24px_-12px_rgb(20_40_80/0.5)]">
          <Wind className="size-4 shrink-0 text-[oklch(0.62_0.17_250)]" />
          {coarse ? "Tap jump again to glide" : "Press space again to glide"}
        </p>
      )}
    </div>
  )
}
