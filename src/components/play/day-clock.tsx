"use client"

import { useState, useSyncExternalStore } from "react"
import { ArrowUpFromLine, XIcon } from "lucide-react"

import { POINTER, RIM, SEA, svgPath, TURNING_SKY, type Sheet } from "@/lib/clock-face"
import { phaseAt, wrapTurn, type Phase } from "@/lib/sky-time"
import type { StickSide } from "@/lib/stick-side"
import { timeOfDay } from "@/lib/time-of-day"
import { cn } from "@/lib/utils"
import { talkStore } from "@/components/world/folk/talk-store"
import { askToJump } from "@/components/world/store"
import { useDial } from "./use-dial"

/**
 * The corner clock: turn it and the island's day turns with it. On a computer it
 * is always there. On a touch screen a small button that shows the hour opens and
 * closes it, on the side the joystick isn't.
 *
 * It is the same clock as the one in the square (components/world/parts/clock.tsx):
 * the same face, and the same time of day.
 *
 * On a touch screen the jump button stands beside it, under the hand that isn't on the joystick.
 */
export function DayClock({ touch, side, hidden, raised, welcoming }: {
  touch: boolean
  side: StickSide
  hidden: boolean
  raised: boolean
  welcoming: boolean
}) {
  const [open, setOpen] = useState(false)
  const turn = useTurn()
  const talk = useSyncExternalStore(talkStore.subscribe, talkStore.get, talkStore.get)
  if (hidden) return null

  if (!touch)
    return (
      <div
        className={cn(
          "absolute bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] left-6 z-30 size-40 animate-in duration-500 fade-in-0 zoom-in-90",
          // A low window has no room for it under the first visit's welcome. It comes with "Got it".
          welcoming && "[@media(max-height:50rem)]:hidden"
        )}
      >
        <Dial turn={turn} />
      </div>
    )

  const left = side === "right"
  const row = left ? "flex-row" : "flex-row-reverse"
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-30 flex flex-col gap-2 transition-[bottom] duration-200 short:flex-row short:items-end",
        left ? "left-[max(0.75rem,env(safe-area-inset-left))] items-start" : "right-[max(0.75rem,env(safe-area-inset-right))] items-end short:flex-row-reverse",
        // Held sideways, the first visit's welcome needs this corner until "Got it".
        welcoming && "short:hidden",
        // The Open button of a place, or the Talk button of an islander, appears low on this side: make room for it.
        raised || (talk.near && !talk.who)
          ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+8.75rem)]"
          : "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)]"
      )}
    >
      {open && (
        <div className={cn("pointer-events-auto size-40 animate-in duration-200 fade-in-0 zoom-in-75 short:size-32", left ? "origin-bottom-left" : "origin-bottom-right")}>
          <Dial turn={turn} />
        </div>
      )}
      <div className={cn("flex items-end gap-2", row)}>
      <button
        type="button"
        data-testid="sun-button"
        aria-expanded={open}
        aria-label={open ? "Close the clock" : `Open the clock. It is ${hourName(turn)}`}
        onClick={() => setOpen(!open)}
        className="pointer-events-auto grid size-12 place-items-center rounded-full bg-card shadow-[0_8px_22px_-10px_rgb(20_40_80/0.6)] ring-1 ring-black/5 active:scale-95"
      >
        {open ? <XIcon className="size-5" /> : <Hour phase={phaseAt(turn)} />}
      </button>
      <JumpButton />
      </div>
    </div>
  )
}

/** Jumps as the finger lands, not as it lifts, and leaves the joystick's own finger alone. */
function JumpButton() {
  return (
    <button
      type="button"
      data-testid="jump-button"
      aria-label="Jump"
      onPointerDown={askToJump}
      // From a keyboard or a screen reader there is no finger, only the click.
      onClick={(e) => e.detail === 0 && askToJump()}
      className="pointer-events-auto grid size-14 touch-none place-items-center rounded-full bg-[oklch(0.2_0.03_250/0.5)] text-white ring-2 ring-white/30 backdrop-blur-md select-none [-webkit-touch-callout:none] active:scale-90 active:bg-[oklch(0.2_0.03_250/0.75)]"
    >
      <ArrowUpFromLine className="size-6" strokeWidth={2.5} />
    </button>
  )
}

const HOURS = ["noon", "afternoon", "sunset", "evening", "midnight", "the small hours", "sunrise", "morning"]
const hourName = (turn: number) => HOURS[Math.round(wrapTurn(turn) * 8) % 8]

/** Steps too small to see, so the page draws only when the hand has moved. */
const STEP = 1 / 1440
/** How often the clock looks at the time while nobody turns it. */
const CHECK_MS = 20_000

const readTurn = () => Math.round(timeOfDay.get() / STEP) * STEP
const noon = () => 0

function useTurn() {
  return useSyncExternalStore(follow, readTurn, noon)
}
function follow(tell: () => void) {
  const id = setInterval(tell, CHECK_MS)
  const leave = timeOfDay.subscribe(tell)
  return () => {
    clearInterval(id)
    leave()
  }
}

/** The big face. Hold it anywhere and turn. */
function Dial({ turn }: { turn: number }) {
  const dial = useDial<HTMLDivElement>()
  return (
    <div
      {...dial}
      role="slider"
      tabIndex={0}
      aria-label="Time of day"
      aria-valuemin={0}
      aria-valuemax={24}
      aria-valuenow={Math.round(((wrapTurn(turn) * 24 + 12) % 24) * 10) / 10}
      aria-valuetext={hourName(turn)}
      data-testid="day-clock"
      data-turn={turn.toFixed(4)}
      className="size-full cursor-grab touch-none rounded-full select-none [-webkit-touch-callout:none] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white active:cursor-grabbing"
    >
      {/* The pointer stands above the rim, outside the box you hold. */}
      <svg viewBox="-104 -104 208 208" className="size-full overflow-visible drop-shadow-[3px_5px_0_rgb(31_51_80/0.28)]" aria-hidden>
        <g transform={`rotate(${(turn * 360).toFixed(2)})`} dangerouslySetInnerHTML={TURNING} />
        <g dangerouslySetInnerHTML={STILL} />
      </svg>
    </div>
  )
}

/** Drawn once: turning the clock only turns the group they are in. */
const paths = (sheets: readonly Sheet[]) => sheets.map((s) => `<path d="${svgPath(s.points)}" fill="${s.color}"/>`).join("")
const TURNING = { __html: paths([...RIM, ...TURNING_SKY]) }
const STILL = { __html: paths([...SEA, ...POINTER]) }

const SKY_FILL: Record<Phase, string> = { day: "#79c3fb", dusk: "#ff9a5c", night: "#1a2f63", dawn: "#f0a9c4" }

/** The hour as one small picture: high sun, half a sun on the sea, or a moon. */
function Hour({ phase }: { phase: Phase }) {
  return (
    <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
      <clipPath id="hour">
        <circle cx="20" cy="20" r="18.5" />
      </clipPath>
      <g clipPath="url(#hour)">
        <rect width="40" height="40" fill={SKY_FILL[phase]} />
        {phase === "night" ? (
          <>
            <path d="M24 7a9 9 0 1 0 5 13.5A7.5 7.5 0 0 1 24 7Z" fill="#fff3c4" />
            <circle cx="10" cy="11" r="1.3" fill="#fff3c4" />
            <circle cx="33" cy="17" r="1" fill="#fff3c4" />
          </>
        ) : (
          <circle cx="20" cy={phase === "day" ? 15.5 : 25} r="7.5" fill="#ffd34d" stroke="#fff" strokeWidth="1.6" />
        )}
        <rect y="26" width="40" height="16" fill="#1683d8" />
        <rect y="25" width="40" height="1.6" fill="#fff" />
      </g>
      <circle cx="20" cy="20" r="18.5" fill="none" stroke="#ffd873" strokeWidth="2.4" />
    </svg>
  )
}
