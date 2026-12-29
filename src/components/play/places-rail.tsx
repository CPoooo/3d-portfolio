"use client"

import { useRef } from "react"
import { Fan, Gamepad2, House, Lighthouse, Mailbox, Piano, Printer, Shrub, StickyNote, TreeDeciduous, type LucideIcon } from "lucide-react"

import { placeName, type Landmark, type Place } from "@/lib/world"
import { cn } from "@/lib/utils"

export const LANDMARK_ICON: Record<Landmark, LucideIcon> = {
  pole: StickyNote,
  printer: Printer,
  mailbox: Mailbox,
  house: House,
  tree: TreeDeciduous,
  cactus: Shrub,
  windmill: Fan,
  lighthouse: Lighthouse,
  arcade: Gamepad2,
  piano: Piano,
}

/**
 * Every place in the world as a real button, always on screen, so nothing needs skill.
 * A horizontal rail at the bottom of the world, or a grid when there's no 3D.
 * Arrow keys move between buttons.
 */
export function PlacesRail({
  places,
  current,
  onPick,
  layout = "rail",
}: {
  places: Place[]
  current: string | null
  onPick: (p: Place) => void
  layout?: "rail" | "grid"
}) {
  const list = useRef<HTMLUListElement>(null)

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.stopPropagation()
    const buttons = Array.from(list.current?.querySelectorAll("button") ?? [])
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = buttons[(i + step + buttons.length) % buttons.length]
    if (next) {
      e.preventDefault()
      next.focus()
      next.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" })
    }
  }

  return (
    <nav aria-label="Places" className={cn("pointer-events-auto w-full", layout === "rail" && "max-w-5xl")}>
      <ul
        ref={list}
        onKeyDown={onKeyDown}
        className={cn(
          layout === "rail"
            ? "no-scrollbar mx-auto flex w-max max-w-full snap-x gap-2 overflow-x-auto overscroll-x-contain px-3 py-1 sm:px-6"
            : "grid grid-cols-2 gap-2"
        )}
      >
        {places.map((p) => {
          const Icon = LANDMARK_ICON[p.landmark]
          const here = current === p.id
          return (
            <li key={p.id} className="snap-center">
              <button
                type="button"
                onClick={() => onPick(p)}
                aria-current={here ? "location" : undefined}
                style={{ "--p": p.accent } as React.CSSProperties}
                className={cn(
                  "flex min-h-12 w-full items-center gap-2 rounded-2xl bg-white/90 py-1.5 pr-4 pl-1.5 text-left text-sm font-semibold whitespace-nowrap shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 backdrop-blur-xl transition-[transform,box-shadow] active:scale-95",
                  here && "ring-2 ring-[var(--p)]",
                  layout === "grid" && "min-h-14 whitespace-normal"
                )}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[color-mix(in_oklch,var(--p)_22%,white)] text-[color-mix(in_oklch,var(--p)_70%,black)]">
                  <Icon className="size-[18px]" strokeWidth={2.25} />
                </span>
                {placeName(p)}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
