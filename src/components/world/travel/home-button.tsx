"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import { House } from "lucide-react"

import { skyUniforms } from "../sky/live"
import { flyHome, skip, travel, travelStore } from "./travel-store"

const useFlying = () => useSyncExternalStore(travelStore.subscribe, travelStore.get, () => false)

/** Home, one tap, from anywhere. H does it too. `go` lets the boat hand over its own shape to fold. */
export function HomeButton({ className = "", go = () => flyHome(), tight = false }: { className?: string; go?: () => unknown; tight?: boolean }) {
  const away = useFlying()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.toLowerCase() === "h") go()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [go])
  return (
    <button
      type="button"
      onClick={(e) => {
        go()
        // The arrow keys belong to the world again.
        e.currentTarget.blur()
      }}
      disabled={away}
      aria-label="Home"
      className={`pointer-events-auto flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-[oklch(0.25_0.04_250)] px-3 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgb(20_40_80/0.6)] ring-1 ring-white/25 transition-transform active:scale-95 ${className}`}
    >
      <House className="size-5" />
      <span className={`pr-1 max-[374px]:hidden ${tight ? "max-sm:hidden" : ""}`}>Home</span>
    </button>
  )
}

/** The cloud the plane flies through. It sits over everything and only exists during a trip. Any tap or key skips to the landing. */
export function CloudWipe() {
  const away = useFlying()
  return away ? <Wipe /> : null
}

/** The bumps along the cloud's edge: how far down the screen, how far out, and their size, all in hundredths of the longer side. */
const PUFFS = [[-2, 2, 21], [11, 6, 17], [22, 1, 23], [36, 7, 19], [48, 2, 24], [62, 7, 18], [73, 1, 22], [86, 6, 19], [99, 1, 23]] as const

function Wipe() {
  const sky = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0
    const draw = () => {
      const { cloud } = travel.moment
      const plain = !!travel.trip?.plain
      sky.current?.querySelectorAll<HTMLElement>("[data-bank]").forEach((el, i) => {
        el.style.setProperty("--puff", `#${skyUniforms.cloudTop.value.getHexString()}`)
        el.style.setProperty("--puff-back", `#${skyUniforms.cloudBelly.value.getHexString()}`)
        el.style.opacity = plain ? `${cloud}` : "1"
        el.style.transform = plain ? "" : `translate3d(${(i ? 1 : -1) * (1 - cloud) * 150}%,0,0)`
      })
      frame = requestAnimationFrame(draw)
    }
    draw()
    const onKey = (e: KeyboardEvent) => void (!e.repeat && skip())
    window.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("keydown", onKey)
    }
  }, [])
  return (
    <div ref={sky} data-testid="cloud-wipe" className="fixed inset-0 z-50 touch-none overflow-hidden" onPointerDown={skip}>
      <p className="sr-only" role="status">
        Flying
      </p>
      {[0, 1].map((i) => (
        <div key={i} data-bank aria-hidden className={`absolute inset-y-0 w-[60%] will-change-transform ${i ? "right-0" : "left-0"}`} style={{ transform: `translate3d(${i ? 150 : -150}%,0,0)` }}>
          <div className={`absolute inset-0 ${i ? "-scale-x-100" : ""}`}>
            {/* Two sheets of card: the back one peeks out, a shade darker. */}
            {["--puff-back", "--puff"].map((sheet, k) => (
              <div key={sheet} className="absolute inset-0" style={{ transform: k ? undefined : "translate(3vmax, 1.5vmax)" }}>
                <div className="absolute inset-y-[-10%] right-0 left-[-20%]" style={{ background: `var(${sheet}, #fff)` }} />
                {PUFFS.map(([down, out, size]) => (
                  <div
                    key={down}
                    className="absolute left-full rounded-full"
                    style={{ top: `${down}%`, width: `${size}vmax`, height: `${size}vmax`, transform: `translate(calc(-50% + ${out - 5}vmax), -50%)`, background: `var(${sheet}, #fff)` }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
