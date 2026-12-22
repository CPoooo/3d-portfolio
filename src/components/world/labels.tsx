"use client"

import { useEffect, useRef } from "react"

import { approachPoint } from "@/lib/walk"
import { placeName, type Place } from "@/lib/world"
import { tapAllowed, walkTo, world } from "./store"

/**
 * Floating place names, as plain DOM over the canvas. The scene moves them each
 * frame (see LabelProjector) by writing straight to these elements, so there are
 * no React renders per frame and no extra React roots.
 */
export const labelEls = new Map<string, HTMLElement>()

export function WorldLabels({ places }: { places: Place[] }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {places.map((p) => (
        <Label key={p.id} place={p} />
      ))}
    </div>
  )
}

function Label({ place }: { place: Place }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    labelEls.set(place.id, el)
    return () => void labelEls.delete(place.id)
  }, [place.id])
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      onClick={() => {
        // A swipe that started on this name turned the camera; it isn't a tap.
        if (tapAllowed()) walkTo(place.id, approachPoint(place.position, place.landmark, world.pos))
      }}
      className="world-label absolute top-0 left-0 rounded-full bg-white/95 px-3 py-1.5 text-[13px] font-semibold text-[oklch(0.25_0.04_250)] opacity-0 shadow-[0_6px_18px_-8px_rgb(20_40_80/0.6)] transition-opacity duration-300"
      style={{ boxShadow: `inset 0 -3px 0 ${place.accent}, 0 6px 18px -8px rgb(20 40 80 / 0.6)` }}
    >
      {placeName(place)}
    </button>
  )
}
