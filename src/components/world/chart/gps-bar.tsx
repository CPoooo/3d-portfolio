"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { Map as MapIcon, Navigation, NavigationOff, X } from "lucide-react"

import { guide, guideStore, toggleGuide } from "../guide/guide-store"
import { HomeButton } from "../travel/home-button"
import { chart, chartStore, dropCourse, goHome, NAMES, secondsTo, toggleChart } from "./chart-store"

/** The map, home, and where you're headed while a ribbon is out. M opens the chart too, and G turns the arrows and the compass on and off. */
/** `tight` drops the words on narrow phones, where the row is shared with other buttons. */
export function GpsBar({ className = "", tight = false }: { className?: string; tight?: boolean }) {
  useSyncExternalStore(chartStore.subscribe, chartStore.get, () => 0)
  useSyncExternalStore(guideStore.subscribe, guideStore.get, () => 0)
  const to = chart.course?.to ?? null
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (!to) return
    const read = () => setLeft(chart.course?.to === to ? secondsTo(to) : 0)
    read()
    const id = setInterval(read, 500)
    return () => clearInterval(id)
  }, [to])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof HTMLInputElement) return
      const key = e.key.toLowerCase()
      if (key === "m") toggleChart()
      if (key === "g") toggleGuide()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div data-keep-clear className={`pointer-events-none flex w-fit flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          toggleChart()
          e.currentTarget.blur()
        }}
        aria-label="Map"
        className="pointer-events-auto flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-3 text-sm font-semibold shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 transition-transform active:scale-95"
      >
        <MapIcon className="size-5" />
        <span className={`pr-1 ${tight ? "max-sm:hidden" : ""}`}>Map</span>
      </button>
      <HomeButton go={goHome} tight={tight} />
      <button
        type="button"
        onClick={(e) => {
          toggleGuide()
          e.currentTarget.blur()
        }}
        aria-label="Arrows and compass"
        aria-pressed={guide.on}
        className={`pointer-events-auto grid size-11 shrink-0 place-items-center rounded-full shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 transition-transform active:scale-95 ${guide.on ? "bg-[#ffd35c]" : "bg-white text-[oklch(0.5_0.03_250)]"}`}
      >
        {guide.on ? <Navigation className="size-5 fill-current" /> : <NavigationOff className="size-5" />}
      </button>
      {to && (
        <div className="pointer-events-auto flex h-11 min-w-0 animate-in items-center gap-2 rounded-full bg-[#ffd35c] pl-4 text-sm font-semibold shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] fade-in-0 zoom-in-95">
          <span className="truncate" data-testid="course">
            {NAMES[to]}, <span className="tabular-nums">{left} s</span>
          </span>
          <button type="button" aria-label="Stop the directions" onClick={dropCourse} className="grid size-11 shrink-0 place-items-center">
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
