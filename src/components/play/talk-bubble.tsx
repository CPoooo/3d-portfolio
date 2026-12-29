"use client"

import { useEffect, useSyncExternalStore } from "react"
import { XIcon, ChevronDown } from "lucide-react"

import { FOLK, FOLK_IDS, TALK_WORDS } from "@/content/folk"
import { screen } from "@/components/world/folk/screen"
import { leave, next, talkStore } from "@/components/world/folk/talk-store"
import type { StickSide } from "@/lib/stick-side"

/** Seconds between one word showing and the next. */
const WORD = 0.045

/**
 * What an islander is saying, in a bubble over their head (spec 41, stage 5). A press anywhere on it
 * goes on, and then ends it. Escape ends it too, and so does walking off. Three dots over somebody
 * mean they saw what you just did.
 */
export function TalkBubble({ side, touch }: { side: StickSide; touch: boolean }) {
  const { who, parts, more, crack, count } = useSyncExternalStore(talkStore.subscribe, talkStore.get, talkStore.get)

  useEffect(() => {
    screen.touch = touch
  }, [touch])
  useEffect(() => {
    if (!who) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [who])

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {FOLK_IDS.map((id) => (
        <span
          key={id}
          aria-hidden
          ref={(el) => {
            if (el) screen.dots.set(id, el)
            return () => void screen.dots.delete(id)
          }}
          className="absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform"
        >
          <span className="flex animate-bounce gap-1 rounded-full bg-white px-3 py-2.5 shadow-[0_6px_18px_-8px_rgb(20_40_80/0.6)] [animation-duration:1.6s]">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 rounded-full" style={{ background: FOLK[id].color }} />
            ))}
          </span>
        </span>
      ))}

      {/* Always here, so a screen reader is already listening when the first words arrive. */}
      <div aria-live="polite" className="sr-only">
        {who && parts.map((part, i) => <p key={i}>{i ? part : `${FOLK[who].name}: ${part}`}</p>)}
      </div>

      {who && (
        <div
          ref={(el) => void (screen.bubble = el)}
          data-testid="talk-bubble"
          data-side={side}
          className="absolute top-0 left-0 w-max max-w-[min(19rem,calc(100vw-1.5rem))] will-change-transform sm:max-w-sm"
        >
          <button
            key={count}
            type="button"
            onClick={next}
            aria-label={more ? TALK_WORDS.more : TALK_WORDS.done}
            className="pointer-events-auto relative block min-h-14 min-w-44 animate-in rounded-[1.4rem] bg-white pt-5 pr-11 pb-3 pl-4 text-left text-[15px] leading-snug font-semibold text-pretty text-[oklch(0.25_0.04_250)] shadow-[0_16px_40px_-14px_rgb(20_40_80/0.6)] ring-1 ring-black/5 duration-200 select-none fade-in-0 zoom-in-90 active:scale-[0.98]"
          >
            <span className="absolute -top-3 left-3 rounded-full px-3 py-1 text-[13px] leading-none font-bold text-white" style={{ background: FOLK[who].color }}>
              {/* For a moment you see what is written on the back. */}
              {crack ? <span aria-hidden className="font-mono text-xs">{`folk.${who}`}</span> : FOLK[who].name}
            </span>
            {parts.map((part, i) => (
              <span key={i} className={i ? "mt-1.5 block" : "block"}>
                {part.split(" ").map((word, n) => (
                  <span key={n} className="animate-in duration-150 fill-mode-both fade-in-0" style={{ animationDelay: `${n * WORD}s` }}>
                    {word}{" "}
                  </span>
                ))}
              </span>
            ))}
            <span aria-hidden className="absolute right-3 bottom-3 text-[oklch(0.5_0.04_250)]">
              {more ? <ChevronDown className="size-5 animate-pulse" /> : <XIcon className="size-4" />}
            </span>
          </button>
          <span
            aria-hidden
            className="absolute top-full left-0 -mt-px h-3 w-5 bg-white [clip-path:polygon(0_0,100%_0,42%_100%)]"
            style={{ transform: "translateX(calc(var(--tail, 0px) - 50%))", opacity: "var(--tail-shown, 0)" }}
          />
        </div>
      )}
    </div>
  )
}
