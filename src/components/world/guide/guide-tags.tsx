"use client"

import { useSyncExternalStore } from "react"

import { allMarks, guide, guideStore } from "./guide-store"

/** The names, moved every frame by the ring itself, so React only draws them once. */
export const guideEls = new Map<string, HTMLElement>()

export function GuideTags() {
  useSyncExternalStore(guideStore.subscribe, guideStore.get, () => 0)
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {allMarks().map((m) => (
        <span
          key={m.id}
          ref={(el) => {
            if (!el) return
            guideEls.set(m.id, el)
            return () => void guideEls.delete(m.id)
          }}
          className="absolute top-0 left-0 flex h-7 items-center gap-1.5 rounded-full bg-white/95 pr-3 pl-1.5 text-[13px] font-semibold whitespace-nowrap text-[oklch(0.25_0.04_250)] shadow-[0_4px_14px_-6px_rgb(20_40_80/0.6)] will-change-transform"
          style={{ opacity: 0 }}
        >
          <span className="size-3.5 rounded-full ring-1 ring-black/10" style={{ background: m.color }} />
          <span>{m.name}</span>
          {guide.list?.pace && <span className="font-medium tabular-nums opacity-65" />}
        </span>
      ))}
    </div>
  )
}
