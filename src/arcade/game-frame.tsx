"use client"

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { ArrowLeft, ArrowUpRight, Volume2, VolumeX } from "lucide-react"
import { Dialog } from "@base-ui/react/dialog"

import { PALETTE } from "@/components/world/palette"
import { arcade } from "@/content/arcade"
import { cn } from "@/lib/utils"
import type { ArcadeHandle, Cabinet } from "./contract"
import { runGame } from "./run-game"

const words = arcade.frame

/** The frame's own colours, and the ones it hands to the game. The game keeps its own accent, which is dark enough for text. */
const COLOURS = {
  "--marquee": PALETTE.accent,
  "--bulb": PALETTE.sunDisc,
  "--arcade-bg": PALETTE.skyHorizon,
  "--arcade-panel": PALETTE.white,
  "--arcade-ink": PALETTE.visor,
  "--arcade-font": "var(--font-geist-sans), system-ui, sans-serif",
} as CSSProperties

const ROUND_BUTTON =
  "grid size-11 shrink-0 place-items-center rounded-full bg-white/90 text-[var(--arcade-ink)] shadow-[0_2px_0_rgb(20_40_80/0.25)] transition-transform hover:bg-white active:translate-y-px focus-visible:outline-[var(--arcade-ink)]"

/**
 * The cabinet around anything playable: a title, a way back, and one box of a known size.
 * Fills a phone, and stands in the middle of a bigger screen. Escape closes it unless
 * something inside stops that key first.
 */
export function ArcadeFrame({
  open,
  title,
  about,
  onClose,
  back,
  controls,
  lit = false,
  floating = false,
  clear = false,
  children,
}: {
  open: boolean
  title: string
  /** One line for screen readers, and for sighted visitors where there is room. */
  about: string
  onClose: () => void
  /** What the back arrow is called: it goes to whatever this was opened from. */
  back: string
  /** Buttons at the right end of the sign. */
  controls?: ReactNode
  /** Run the lights along the sign, for example while loading. */
  lit?: boolean
  /** Only the two buttons stay, and the game has the whole screen for its panel. */
  floating?: boolean
  /** What is behind is worth seeing: no shade over it either. */
  clear?: boolean
  children: ReactNode
}) {
  const popup = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Backdrop
          forceRender
          className={cn("fixed inset-0 z-[95] bg-[oklch(0.3_0.06_250/0.45)] backdrop-blur-[3px] duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0", clear && "invisible")}
        />
        <Dialog.Popup
          ref={popup}
          // A game that is quick to load may have taken the keyboard already, and then it keeps it.
          initialFocus={() => (popup.current?.contains(document.activeElement) ? false : popup.current)}
          data-testid="arcade-frame"
          data-lenis-prevent
          style={COLOURS}
          className={cn(
            "world-light fixed inset-0 z-[100] m-auto flex h-dvh w-full flex-col overflow-hidden text-[var(--arcade-ink)] outline-none",
            !floating && "bg-[var(--marquee)]",
            !floating && "sm:h-[min(54rem,calc(100dvh-3rem))] sm:w-[min(75rem,calc(100vw-3rem))] sm:rounded-[1.75rem] sm:shadow-[0_30px_80px_-20px_rgb(20_40_80/0.6)]",
            "short:h-dvh short:w-full short:rounded-none",
            "duration-200 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          )}
        >
          <header className="flex shrink-0 items-center gap-2 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] short:pt-1 short:pb-1">
            <Dialog.Close aria-label={back} className={ROUND_BUTTON}>
              <ArrowLeft className="size-6" strokeWidth={2.5} />
            </Dialog.Close>
            <div className={cn("min-w-0 flex-1 pl-1", floating && "invisible")}>
              <Dialog.Title className="truncate text-xl leading-tight font-bold tracking-[-0.02em]">{title}</Dialog.Title>
              <Dialog.Description className="truncate text-sm leading-tight font-medium max-sm:sr-only short:sr-only">{about}</Dialog.Description>
            </div>
            {controls}
          </header>
          {!floating && <Bulbs lit={lit} />}
          <div className={cn("flex min-h-0 flex-1 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]", !floating && "bg-[var(--arcade-bg)]")}>
            <div className="relative min-w-0 flex-1">{children}</div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** The row of lights under the sign. */
function Bulbs({ lit }: { lit: boolean }) {
  return (
    <div aria-hidden className="relative h-3 shrink-0 bg-[var(--arcade-ink)]">
      <div className="absolute inset-0 bg-[radial-gradient(circle,var(--bulb)_2.5px,transparent_3px)] bg-[length:2rem_100%] bg-center" />
      <div
        className={cn(
          "absolute inset-0 bg-[radial-gradient(circle,var(--marquee)_2.5px,transparent_3px)] bg-[length:2rem_100%] bg-[position:calc(50%+1rem)_center]",
          lit && "motion-safe:animate-pulse"
        )}
      />
    </div>
  )
}

/** A game in its cabinet. Pass null to close it. */
export function GameFrame({
  cabinet,
  back,
  sound,
  onSound,
  floating,
  onFloat,
  clear,
  onClose,
}: {
  cabinet: Cabinet | null
  back: string
  sound: boolean
  onSound: (on: boolean) => void
  /** The game has asked to float, as only a panel over what is behind. */
  floating: boolean
  onFloat: (on: boolean) => void
  clear: boolean
  onClose: () => void
}) {
  // The last game stays in the frame while it fades out, instead of leaving an empty box.
  const [shown, setShown] = useState(cabinet)
  if (cabinet && cabinet !== shown) setShown(cabinet)
  const [stage, setStage] = useState<Stage>("loading")
  const backToGame = useRef(() => {})
  /** The sound button was pressed while the game was still loading, so the keyboard goes there once it can. */
  const owed = useRef(false)
  useEffect(() => {
    if (stage === "playing" && owed.current) backToGame.current()
    owed.current = false
  }, [stage])

  if (!shown) return null
  return (
    <ArcadeFrame
      open={!!cabinet}
      title={shown.title}
      about={shown.line}
      onClose={onClose}
      back={back}
      lit={stage === "loading"}
      floating={floating}
      clear={clear}
      controls={
        <>
          {shown.fullGame && (
            <a href={shown.page} target="_blank" rel="noopener" aria-label={words.fullGame} className={cn(ROUND_BUTTON, "flex w-auto items-center gap-1.5 px-4 text-sm font-semibold whitespace-nowrap")}>
              <span className="max-sm:hidden">{words.fullGame}</span>
              <span className="sm:hidden">{words.fullGameShort}</span>
              <ArrowUpRight className="size-4" />
            </a>
          )}
          {!shown.silent && stage !== "broken" && (
            <button
              type="button"
              aria-label={words.sound}
              aria-pressed={sound}
              onClick={() => {
                onSound(!sound)
                // Back to the game, or its keys would do nothing and Space would press this again.
                if (stage === "loading") owed.current = true
                else backToGame.current()
              }}
              className={ROUND_BUTTON}
            >
              {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            </button>
          )}
        </>
      }
    >
      <Game key={shown.id} cabinet={shown} open={!!cabinet} sound={sound} stage={stage} onStage={setStage} onExit={onClose} onFloat={onFloat} backToGame={backToGame} />
    </ArcadeFrame>
  )
}

type Stage = "loading" | "playing" | "broken"

function Game({
  cabinet,
  open,
  sound,
  stage,
  onStage,
  onExit,
  onFloat,
  backToGame,
}: {
  cabinet: Cabinet
  open: boolean
  sound: boolean
  stage: Stage
  onStage: (stage: Stage) => void
  onExit: () => void
  onFloat: (on: boolean) => void
  /** Filled in here: puts the keyboard back where it last was inside the game. */
  backToGame: RefObject<() => void>
}) {
  const el = useRef<HTMLDivElement>(null)
  const game = useRef<ArcadeHandle>(null)
  const exit = useEffectEvent(onExit)
  const float = useEffectEvent(onFloat)

  // The order of these three matters: the last two pass the visitor's wishes to the game the first one starts.
  useEffect(() => {
    const box = el.current
    if (!box) return
    onStage("loading")
    const ended = new AbortController()
    const running = runGame({
      cabinet,
      el: box,
      host: { reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches, exit: () => exit(), float: (on) => float(on) },
      onReady: () => {
        onStage("playing")
        // A game keeps its nodes in a shadow root, which doesn't tell the page where in it the keyboard is.
        const root = box.shadowRoot
        let last = root?.activeElement
        root?.addEventListener("focusin", (e) => (last = e.target as Element), { signal: ended.signal })
        backToGame.current = () => {
          const there = last?.isConnected ? last : root?.querySelector('[tabindex="0"], button')
          ;(there as HTMLElement | null | undefined)?.focus({ preventScroll: true })
        }
      },
      onFail: (error) => {
        console.error(`The ${cabinet.id} cabinet didn't start`, error)
        onStage("broken")
      },
    })
    game.current = running
    return () => {
      game.current = null
      backToGame.current = () => {}
      ended.abort()
      running.destroy()
    }
  }, [cabinet, onStage, backToGame])

  useEffect(() => game.current?.setSound(sound), [sound])

  useEffect(() => {
    const sync = () => game.current?.setPaused(!open || document.hidden)
    sync()
    document.addEventListener("visibilitychange", sync)
    return () => document.removeEventListener("visibilitychange", sync)
  }, [open])

  return (
    <>
      <div ref={el} data-testid="arcade-game" className="absolute inset-0" />
      {stage === "loading" && (
        <p role="status" className="absolute inset-0 grid place-items-center bg-[var(--arcade-bg)] p-6 text-lg font-semibold">
          {words.loading}
        </p>
      )}
      {stage === "broken" && (
        <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-[var(--arcade-bg)] p-6 text-center">
          <p className="text-2xl font-bold text-balance">{words.broken}</p>
          <p className="max-w-sm font-medium text-pretty">{words.brokenDetail}</p>
          {cabinet.page && (
            <a
              href={cabinet.page}
              target="_blank"
              rel="noopener"
              className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--arcade-ink)] px-5 font-semibold text-white focus-visible:outline-[var(--arcade-ink)]"
            >
              {words.brokenLink}
              <ArrowUpRight className="size-4" />
            </a>
          )}
        </div>
      )}
    </>
  )
}
