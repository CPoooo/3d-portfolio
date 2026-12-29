"use client"

import { useEffect, useRef, useState } from "react"
import { Check } from "lucide-react"

import { softServe } from "@/content/toys"
import { NOZZLE } from "@/lib/soft-serve"
import { say } from "@/lib/sound"
import { lever, resetLever } from "@/components/world/toys/lever"
import { worldStore } from "@/components/world/store"

/** How far the handle travels from the middle, in px, and how much of that a key press is. */
const TRAVEL = { x: 64, up: 44, down: 52 }
const KEYS: Record<string, [x: number, y: number]> = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }

const within = (v: number) => Math.max(-1, Math.min(1, v))

/**
 * The soft-serve cart's one lever. A finger on it pours: it holds the lever down, slides the cone and sets how high
 * the nozzle is, all at once. With a keyboard, Space holds it and the arrows do the rest.
 */
export function SoftServePanel({ coarse }: { coarse: boolean }) {
  const zone = useRef<HTMLButtonElement>(null)
  const handle = useRef<HTMLSpanElement>(null)
  const stem = useRef<HTMLSpanElement>(null)
  /** Where the lever stands, -1 to 1 both ways, up for higher. */
  const at = useRef<[number, number]>([0, 0])
  const [holding, setHolding] = useState(false)
  const [full, setFull] = useState(false)

  const move = (x: number, y: number) => {
    at.current = [within(x), within(y)]
    const [right, up] = at.current
    lever.x = right
    lever.height = NOZZLE.rest + up * (up > 0 ? NOZZLE.high - NOZZLE.rest : NOZZLE.rest - NOZZLE.low)
    const [px, py] = [right * TRAVEL.x, -up * (up > 0 ? TRAVEL.up : TRAVEL.down)]
    if (handle.current) handle.current.style.transform = `translate(${px}px, ${py}px)`
    if (stem.current) {
      // From the pivot at the foot of the plate to the handle.
      const rise = 74 - py
      stem.current.style.height = `${Math.hypot(px, rise)}px`
      stem.current.style.transform = `rotate(${Math.atan2(px, rise)}rad)`
    }
  }
  const hold = (on: boolean) => {
    lever.held = on
    setHolding(on)
  }

  // The keys go to the lever while it is here, and back to walking after.
  useEffect(() => {
    const plate = zone.current
    resetLever()
    say("card-open")
    plate?.focus({ preventScroll: true })
    const watch = setInterval(() => setFull(lever.full), 100)
    const away = () => {
      lever.held = false
      setHolding(false)
    }
    window.addEventListener("blur", away)
    document.addEventListener("visibilitychange", away)
    return () => {
      clearInterval(watch)
      window.removeEventListener("blur", away)
      document.removeEventListener("visibilitychange", away)
      lever.held = false
      say("card-close")
    }
  }, [])

  const close = () => worldStore.useToy(null)
  const follow = (e: React.PointerEvent) => {
    const r = zone.current!.getBoundingClientRect()
    const [dx, dy] = [e.clientX - (r.left + r.width / 2), r.top + r.height / 2 - e.clientY]
    move(dx / TRAVEL.x, dy / (dy > 0 ? TRAVEL.up : TRAVEL.down))
  }

  return (
    <div
      data-testid="soft-serve"
      onKeyDown={(e) => e.key === "Escape" && close()}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex animate-in flex-col items-center gap-2.5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] duration-300 select-none fade-in-0 short:items-end short:gap-1.5 slide-in-from-bottom-6 [-webkit-touch-callout:none]"
    >
      <p aria-live="polite" className="rounded-3xl bg-white px-4 py-2 text-center text-sm font-semibold text-balance short:max-w-72 short:rounded-2xl short:py-1.5 short:text-xs shadow-[0_8px_24px_-12px_rgb(20_40_80/0.5)]">
        {full ? softServe.full : coarse ? softServe.hint : softServe.keys}
      </p>
      <div className="grid w-full grid-cols-[1fr_auto_1fr] items-end short:w-auto short:grid-cols-[auto_auto]">
        <span className="short:hidden" />
        <button
          ref={zone}
          type="button"
          aria-label={softServe.lever}
          aria-pressed={holding}
          data-testid="lever"
          onPointerDown={(e) => {
            if (e.button) return
            e.currentTarget.setPointerCapture(e.pointerId)
            follow(e)
            hold(true)
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && follow(e)}
          onLostPointerCapture={() => hold(false)}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            const step = KEYS[e.key]
            if (step) move(at.current[0] + step[0], at.current[1] + step[1])
            else if (e.key === " " && !e.repeat) hold(true)
            if (step || e.key === " ") e.preventDefault()
          }}
          onKeyUp={(e) => {
            if (e.key !== " ") return
            e.preventDefault()
            hold(false)
          }}
          onBlur={() => hold(false)}
          className="pointer-events-auto relative grid h-44 w-56 touch-none place-items-center rounded-[2.25rem] bg-[#fff4e4] shadow-[0_16px_40px_-14px_rgb(20_40_80/0.6),inset_0_-6px_0_#f0d9b8] ring-1 ring-black/5 outline-offset-4 short:h-40"
        >
          {/* The slot the lever moves in. */}
          <span aria-hidden className="absolute h-[6.5rem] w-40 rounded-[1.75rem] bg-[#f3dfc1] shadow-[inset_0_3px_8px_rgb(120_80_30/0.25)]" />
          <span aria-hidden ref={stem} className="absolute bottom-[14px] left-1/2 -ml-[7px] w-3.5 origin-bottom rounded-full bg-[#97a3b6]" style={{ height: 74 }} />
          <span aria-hidden ref={handle} className="relative">
            <span
              className={`block size-[4.5rem] rounded-full bg-[radial-gradient(circle_at_34%_28%,#ffc3d7,#f0709a_62%,#d9517f)] shadow-[0_8px_18px_-6px_rgb(160_40_90/0.7)] transition-transform duration-150 ${holding ? "scale-90" : ""}`}
            />
          </span>
        </button>
        <button
          type="button"
          onClick={close}
          className="pointer-events-auto mb-1 ml-3 grid short:order-first short:mr-3 short:ml-0 size-14 place-items-center justify-self-start rounded-full bg-[oklch(0.25_0.04_250)] text-white shadow-[0_10px_28px_-10px_rgb(20_40_80/0.6)] active:scale-95"
          aria-label={softServe.done}
        >
          <Check className="size-6" />
        </button>
      </div>
    </div>
  )
}
