"use client"

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react"
import { ArrowUpFromLine, ChevronsUp, CircleDot, DoorOpen, Joystick, Keyboard, Maximize2, Mouse, MoveHorizontal, type LucideIcon } from "lucide-react"

import { welcome } from "@/content/welcome"
import { loopArrow, type LoopArrow } from "@/lib/loop-arrow"
import { CutoutArt, explorer } from "@/components/site/paper/cutout"
import { PALETTE } from "@/components/world/palette"
import { worldStore } from "@/components/world/store"

const EXPLORER = explorer()
/** Where the raised hand is in the explorer's drawing, as fractions of its width and height. */
const HAND = { x: 0.96, y: 0.38 }
/** How long the welcome takes to fold away. */
const LEAVE_MS = 200

type Control = { icon: LucideIcon; words: string }
const TOUCH: Control[] = [
  { icon: Joystick, words: "Stick to walk" },
  { icon: MoveHorizontal, words: "Drag to look" },
  { icon: CircleDot, words: "Tap to go there" },
  { icon: Maximize2, words: "Pinch to zoom" },
]
const KEYS: Control[] = [
  { icon: Keyboard, words: "WASD to walk" },
  { icon: ArrowUpFromLine, words: "Space to jump" },
  { icon: ChevronsUp, words: "Shift to run" },
  { icon: CircleDot, words: "Click to go there" },
  { icon: DoorOpen, words: "E to open a place" },
  { icon: Mouse, words: "Scroll to zoom" },
]

/**
 * The first visit's heads up (spec 39): how to get about, and the paper explorer pointing the long way round to
 * website mode. It sits above the middle of the screen, so the island and both thumbs stay free, and the world
 * works underneath it. "Got it", Enter or Escape closes it, and so does opening a place.
 */
export function Welcome({ exit, coarse, onDone }: { exit: RefObject<HTMLElement | null>; coarse: boolean; onDone: () => void }) {
  const figure = useRef<HTMLDivElement>(null)
  const [arrow, setArrow] = useState<LoopArrow | null>(null)
  const [leaving, setLeaving] = useState(false)

  // The arrow runs between two things on the page, so it is measured again whenever the window changes.
  useEffect(() => {
    const watch = new ResizeObserver(() => {
      const [a, b] = [figure.current?.getBoundingClientRect(), exit.current?.getBoundingClientRect()]
      if (!a || !b) return
      const wide = window.innerWidth >= 640
      setArrow(loopArrow([a.left + a.width * HAND.x, a.top + a.height * HAND.y], [b.left + (wide ? 30 : 12), b.bottom + 9], wide ? 42 : 30))
    })
    watch.observe(document.documentElement)
    if (figure.current) watch.observe(figure.current)
    return () => watch.disconnect()
  }, [exit])

  // Before the first paint, so a key pressed the moment the card shows is never missed.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body) return
      // Next to a place, Enter opens it, which closes this too.
      if (e.key === "Escape" || (e.key === "Enter" && !worldStore.get().near)) setLeaving(true)
    }
    window.addEventListener("keydown", onKey)
    const stop = worldStore.subscribe(() => worldStore.get().open && setLeaving(true))
    return () => {
      window.removeEventListener("keydown", onKey)
      stop()
    }
  }, [])

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(onDone, LEAVE_MS)
    return () => clearTimeout(t)
  }, [leaving, onDone])

  return (
    <div data-testid="welcome" className={`transition-opacity duration-200 ${leaving ? "pointer-events-none opacity-0" : ""}`}>
      {arrow && <Arrow {...arrow} />}
      <section
        aria-label="How to get around"
        className="pointer-events-none absolute left-3 z-30 w-[min(21.25rem,calc(100%-1.5rem))] top-[calc(max(0.75rem,env(safe-area-inset-top))+5.75rem)] sm:top-[24vh] sm:left-[6vw] sm:w-[24rem] tight:top-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)] tight:left-[max(0.75rem,env(safe-area-inset-left))]"
      >
        <div ref={figure} className="ml-2 w-[58px] sm:ml-3.5 sm:w-[84px] tight:w-[42px]">
          <div className="origin-bottom duration-300 animate-in fade-in-0 slide-in-from-bottom-6">
            <CutoutArt cutout={EXPLORER} />
          </div>
        </div>
        <div className="pointer-events-auto relative -mt-1 rounded-[14px] bg-card p-4 text-card-foreground shadow-[4px_6px_0_rgb(31_51_80/0.28)] duration-300 animate-in fade-in-0 slide-in-from-bottom-3 tight:py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] leading-[1.3] font-bold max-[359px]:text-[15px]">
                {welcome.line[0]} <span className="min-[360px]:block">{welcome.line[1]}</span>
              </h2>
              <p className="mt-1 text-[13px] leading-[1.25] font-medium text-balance text-muted-foreground">{welcome.aside}</p>
            </div>
            <button
              type="button"
              onClick={() => setLeaving(true)}
              className="mt-0.5 h-12 shrink-0 rounded-[10px] bg-[#ffd873] px-4 text-[15px] font-bold whitespace-nowrap max-[359px]:px-3.5 shadow-[1px_3px_0_rgb(31_51_80/0.34)] hover:bg-[#ffe29a] active:translate-y-0.5 active:shadow-none"
            >
              Got it
            </button>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[13.5px] tight:mt-2.5 tight:gap-y-1.5 max-[359px]:gap-x-2 max-[359px]:text-[13px] leading-tight font-semibold">
            {(coarse ? TOUCH : KEYS).map(({ icon: Icon, words }) => (
              <li key={words} className="flex items-center gap-2">
                <span className="grid size-[30px] shrink-0 place-items-center rounded-lg bg-muted">
                  <Icon aria-hidden className="size-[18px]" />
                </span>
                {words}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}

/** A strip of orange paper with a white edge, drawn on from the explorer's hand to the button. */
function Arrow({ strips, line, head }: LoopArrow) {
  const [tip, a, b] = head
  const strip = Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.4
  const triangle = `M${tip.join(" ")}L${a.join(" ")}L${b.join(" ")}Z`
  const edge = strip + 6
  return (
    <svg aria-hidden data-testid="welcome-arrow" className="pointer-events-none absolute inset-0 z-30 size-full" fill="none" strokeLinejoin="round">
      <mask id="welcome-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <path d={line} pathLength={1} className="welcome-draw" stroke="#fff" strokeWidth={edge + 14} strokeLinecap="square" />
      </mask>
      <g opacity={0.25} transform="translate(3 5)" className="welcome-head" stroke={PALETTE.shade}>
        <path d={line} strokeWidth={edge} />
        <path d={triangle} fill={PALETTE.shade} strokeWidth={6} />
      </g>
      <g mask="url(#welcome-draw)">
        {strips.map((d, i) => (
          <g key={i}>
            <path d={d} className="stroke-card" strokeWidth={edge} />
            <path d={d} stroke={PALETTE.accent} strokeWidth={strip} strokeLinecap="square" />
          </g>
        ))}
      </g>
      <g className="welcome-head">
        <path d={triangle} className="stroke-card" fill={PALETTE.accent} strokeWidth={6} style={{ paintOrder: "stroke" }} />
        {/* The strip runs into the head with no edge between them. */}
        <path d={`M${mid(a, b).join(" ")}L${mid(mid(a, b), tip).join(" ")}`} stroke={PALETTE.accent} strokeWidth={strip} />
      </g>
    </svg>
  )
}

const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
