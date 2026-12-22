"use client"

import { useRef } from "react"

import { pitchLabel, type AtBat } from "@/lib/lineup"

/**
 * The batting order as a paper lineup card. Every row is a real button, so the
 * whole portfolio is reachable without playing anything.
 * Arrow keys (and W/S) move between rows.
 */
export function LineupCard({ lineup, onPick }: { lineup: AtBat[]; onPick: (a: AtBat) => void }) {
  const list = useRef<HTMLOListElement>(null)

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1, s: 1, w: -1, j: 1, k: -1 }[e.key]
    if (!step) return
    const buttons = Array.from(list.current?.querySelectorAll("button") ?? [])
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = buttons[(i + step + buttons.length) % buttons.length]
    if (next) {
      e.preventDefault()
      next.focus()
    }
  }

  return (
    <section
      aria-labelledby="lineup-title"
      className="lineup-paper relative overflow-hidden rounded-[1.5rem] text-[oklch(0.24_0.02_60)] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_255_255/0.06)]"
    >
      <header className="flex items-baseline justify-between border-b-2 border-[oklch(0.24_0.02_60/0.85)] px-5 pt-5 pb-3 sm:px-7">
        <h2 id="lineup-title" className="font-mono text-[11px] font-semibold tracking-[0.22em] uppercase">
          Lineup card
        </h2>
        <span className="font-serif text-xl italic">Night game</span>
      </header>

      <ol ref={list} onKeyDown={onKeyDown} className="divide-y divide-[oklch(0.24_0.02_60/0.14)]">
        {lineup.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onPick(a)}
              className="group flex min-h-14 w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-[oklch(0.24_0.02_60/0.06)] focus-visible:bg-[oklch(0.24_0.02_60/0.08)] focus-visible:outline-offset-[-3px] active:bg-[oklch(0.24_0.02_60/0.1)] sm:px-7"
            >
              <span className="w-7 shrink-0 font-serif text-[1.9rem] leading-none text-[oklch(0.55_0.17_40)] italic">
                {a.order}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] leading-tight font-semibold tracking-[-0.01em]">
                  {a.title}
                </span>
                <span className="mt-0.5 block truncate text-[13px] leading-tight text-[oklch(0.24_0.02_60/0.62)]">
                  {a.eyebrow}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-[oklch(0.24_0.02_60/0.7)] uppercase">
                <span className="size-2 rounded-full ring-1 ring-black/15" style={{ background: a.accent }} aria-hidden />
                <span className="hidden min-[380px]:inline">{pitchLabel(a.pitch).replace(" fastball", "")}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
