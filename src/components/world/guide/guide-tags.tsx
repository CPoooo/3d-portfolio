"use client"

import { useSyncExternalStore } from "react"

import { allMarks, guide, guideStore } from "./guide-store"

/** An arrow at the edge of the screen and the name beside it, or the name over the place. `guide-layer.tsx` moves them every frame, so React only draws them once. */
export type Tag = { arrow: HTMLElement; name: HTMLElement; left: HTMLElement | null }
export const guideEls = new Map<string, Tag>()

export function GuideTags() {
  useSyncExternalStore(guideStore.subscribe, guideStore.get, () => 0)
  return (
    <div aria-hidden data-testid="guide-tags" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {allMarks().map((m) => (
        <div
          key={m.id}
          ref={(el) => {
            if (!el) return
            const [arrow, name] = el.children as unknown as HTMLElement[]
            guideEls.set(m.id, { arrow, name, left: name.querySelector("[data-left]") })
            return () => void guideEls.delete(m.id)
          }}
        >
          <svg viewBox="-20 -20 40 40" className="absolute top-0 left-0 size-11 overflow-visible drop-shadow-[0_3px_5px_rgb(20_40_80/0.35)] will-change-transform" style={{ opacity: 0 }}>
            {/* A folded dart: one side in the light, one in the shade. */}
            <path d="M0-17 13 14 0 7-13 14Z" fill={m.color} stroke="#fff" strokeWidth="4.5" strokeLinejoin="round" paintOrder="stroke" />
            <path d="M0-17 13 14 0 7Z" fill="#12305c" opacity="0.16" />
          </svg>
          <span
            className="absolute top-0 left-0 flex h-7 items-center gap-1.5 rounded-full bg-white/95 pr-3 pl-1.5 text-[13px] font-semibold whitespace-nowrap text-[oklch(0.25_0.04_250)] shadow-[0_4px_14px_-6px_rgb(20_40_80/0.6)] will-change-transform"
            style={{ opacity: 0 }}
          >
            <span className="size-3.5 rounded-full ring-1 ring-black/10" style={{ background: m.color }} />
            <span>{m.name}</span>
            {guide.list?.pace && <span data-left className="font-medium tabular-nums opacity-65" />}
          </span>
        </div>
      ))}
    </div>
  )
}
