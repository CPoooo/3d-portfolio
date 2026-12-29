"use client"

import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { ArrowRight, Hand, MousePointerClick } from "lucide-react"

import { site } from "@/content/site"
import { TOYS } from "@/content/toys"
import { resolveMode, type Mode } from "@/lib/mode"
import { beatEvent, say } from "@/lib/sound"
import { otherSide, readStickSide, storeStickSide, type StickSide } from "@/lib/stick-side"
import { besideToy } from "@/lib/toys"
import { approachPoint } from "@/lib/walk"
import { storeWelcomed, welcomed } from "@/lib/welcome"
import { buildPlaces, placeName, type Place } from "@/lib/world"
import { WorldLabels } from "@/components/world/labels"
import { arrive, goToToy, walkTo, world, worldStore } from "@/components/world/store"
import { Arrival } from "./arrival"
import { ModeLink } from "./mode-link"
import { PlaceCard } from "./place-card"
import { PlacesRail } from "./places-rail"
import { SoundButton } from "./sound-button"

const WorldScene = dynamic(() => import("./island").then((m) => m.WorldScene), { ssr: false })
const Minimap = dynamic(() => import("./island").then((m) => m.Minimap), { ssr: false })
const SparkCount = dynamic(() => import("./island").then((m) => m.SparkCount), { ssr: false })
const GlideHint = dynamic(() => import("./island").then((m) => m.GlideHint), { ssr: false })
const LensButton = dynamic(() => import("./island").then((m) => m.LensButton), { ssr: false })
const DayClock = dynamic(() => import("./island").then((m) => m.DayClock), { ssr: false })
const TalkBubble = dynamic(() => import("./island").then((m) => m.TalkBubble), { ssr: false })
const TalkButton = dynamic(() => import("./island").then((m) => m.TalkButton), { ssr: false })
const TouchControls = dynamic(() => import("./island").then((m) => m.TouchControls), { ssr: false })
const SoftServePanel = dynamic(() => import("./island").then((m) => m.SoftServePanel), { ssr: false })
const Welcome = dynamic(() => import("./island").then((m) => m.Welcome), { ssr: false })

const places = buildPlaces()

const speak = (who: "pim" | "mags" | "otto") => say(`voice:${who}`)

/** On narrow phones the Open button shares its row with the joystick, so it keeps to the other side and wraps. */
const BESIDE_STICK: Record<StickSide, string> = {
  right: "max-sm:max-w-[calc(100%-11.5rem)] max-sm:gap-2 max-sm:self-start max-sm:rounded-3xl max-sm:pr-4 max-sm:text-sm max-sm:leading-tight",
  left: "max-sm:max-w-[calc(100%-11.5rem)] max-sm:gap-2 max-sm:self-end max-sm:rounded-3xl max-sm:pr-4 max-sm:text-sm max-sm:leading-tight",
}

function detectMode(): Mode {
  let webgl = false
  try {
    const c = document.createElement("canvas")
    webgl = !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {}
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  return resolveMode({
    // Being on /play is the choice; the stored value only decides where "/" sends you (spec 11).
    stored: null,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    webgl,
    saveData: nav.connection?.saveData,
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
  })
}

let cachedMode: Mode | undefined
const getMode = () => (cachedMode ??= detectMode())
const noop = () => () => {}

export function PlayPage() {
  const mode = useSyncExternalStore<Mode | null>(noop, getMode, () => null)
  const coarse = useSyncExternalStore(noop, () => window.matchMedia("(pointer: coarse)").matches, () => true)
  const snap = useSyncExternalStore(worldStore.subscribe, worldStore.get, worldStore.get)
  const [sceneFailed, setSceneFailed] = useState(false)
  const surface = useRef<HTMLDivElement>(null)
  const [side, setSide] = useState(readStickSide)
  const exit = useRef<HTMLAnchorElement>(null)
  /** Whether this visit began with the welcome still to come: it teaches the controls, so the short hint stays away. */
  const [firstVisit] = useState(() => !welcomed())
  const [welcoming, setWelcoming] = useState(firstVisit)

  const live = mode === "play" && !sceneFailed
  const open = useMemo(() => places.find((p) => p.id === snap.open) ?? null, [snap.open])
  const near = places.find((p) => p.id === snap.near) ?? null
  /** Something is being read, so what only helps with walking steps aside. */
  const reading = !!open || !!snap.part || !!snap.toy
  /** What the button at the bottom opens: the place the explorer is at, or else the toy. */
  const toy = near ? null : (TOYS.find((t) => t.id === snap.nearToy) ?? null)

  /** Open the place the explorer is standing at. */
  const enter = useCallback((p: Place) => {
    say(beatEvent(p.landmark))
    arrive(p.id, 0)
  }, [])

  const pick = useCallback(
    (p: Place) => {
      if (!live) return worldStore.open(p.id)
      walkTo(p.id, approachPoint(p.position, p.landmark, world.pos))
    },
    [live]
  )

  const flipStick = () => {
    const next = otherSide(side)
    storeStickSide(next)
    setSide(next)
  }

  const closeWelcome = useCallback(() => {
    storeWelcomed()
    setWelcoming(false)
  }, [])

  // Enter or E opens the place you're standing at.
  useEffect(() => {
    if (!live) return
    const onKey = (e: KeyboardEvent) => {
      if (worldStore.get().open || worldStore.get().part || e.target !== document.body) return
      const { near: id, nearToy } = worldStore.get()
      const toy = TOYS.find((t) => t.id === nearToy)
      if (!id && toy && (e.key === "Enter" || e.key.toLowerCase() === "e")) {
        e.preventDefault()
        goToToy(toy.id, besideToy(toy, toy.stand))
      }
      if (id && (e.key === "Enter" || e.key.toLowerCase() === "e")) {
        e.preventDefault()
        const place = places.find((p) => p.id === id)
        if (place) enter(place)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [live, enter])

  return (
    <div className="world-page relative h-dvh overflow-hidden text-[oklch(0.25_0.04_250)]">
      {/* Sky backdrop: the loading state, and the whole view when the 3D world can't run. */}
      <div aria-hidden className="still-sky pointer-events-none absolute inset-0" />

      {live && (
        <SceneBoundary onError={() => setSceneFailed(true)}>
          <div ref={surface} className="absolute inset-0 isolate z-0 touch-none select-none [-webkit-touch-callout:none] animate-in fade-in-0 duration-700" data-testid="world-canvas">
            <WorldScene places={places} />
            {snap.landed && !snap.part && !snap.toy && !snap.bare && <WorldLabels places={places} />}
          </div>
        </SceneBoundary>
      )}

      <header className={`pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5 ${snap.bare ? "invisible" : ""}`}>
        <Link
          href="/"
          prefetch={false}
          className="pointer-events-auto flex h-12 min-w-0 items-center gap-2.5 rounded-full bg-white/85 py-1.5 pr-4 pl-1.5 shadow-[0_8px_24px_-10px_rgb(20_40_80/0.45)] ring-1 ring-black/5 backdrop-blur-xl"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[oklch(0.62_0.17_250)] font-mono text-[11px] font-bold text-white">
            {site.initials}
          </span>
          <span className="truncate text-sm leading-tight font-semibold">
            {site.name}
            <span className="block truncate text-[11px] font-medium text-[oklch(0.45_0.04_250)]">{site.role}</span>
          </span>
        </Link>

        <ModeLink
          ref={exit}
          mode="lame"
          href="/"
          className="pointer-events-auto flex h-12 shrink-0 items-center gap-2 rounded-full bg-[oklch(0.25_0.04_250)] px-5 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgb(20_40_80/0.6)] transition-transform active:scale-95"
        >
          <span className="hidden sm:inline">Take me to website mode</span>
          <span className="sm:hidden">Website mode</span>
          <ArrowRight className="size-4" />
        </ModeLink>
      </header>

      {live ? (
        <>
          <Hint visible={!firstVisit && snap.landed && !snap.moved} coarse={coarse} />
          {welcoming && snap.landed && <Welcome exit={exit} coarse={coarse} onDone={closeWelcome} />}
          <TouchControls surface={surface} stick={coarse && snap.landed && !reading} side={side} onFlip={flipStick} />
          {snap.landed && <DayClock touch={coarse} side={side} hidden={reading} raised={!!near || !!toy} welcoming={welcoming} />}
          {snap.landed && <Minimap places={places} onPick={pick} hidden={reading} />}
          {snap.landed && <SparkCount hidden={reading} />}
          {snap.landed && !snap.glided && <GlideHint coarse={coarse} />}
          {/* Under the button that moves the stick, beside the map. */}
          {snap.landed && (
            <SoundButton
              className={`pointer-events-auto absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+6.75rem)] right-[6.75rem] z-40 grid size-11 animate-in place-items-center rounded-full bg-white/90 text-[oklch(0.35_0.05_250)] shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 backdrop-blur-xl transition-opacity duration-500 fade-in-0 active:scale-95 sm:right-36 short:sm:right-[7.5rem] ${reading ? "pointer-events-none opacity-0" : "opacity-100"}`}
            />
          )}
          {snap.landed && !welcoming && !open && !snap.toy && <LensButton />}
          {snap.toy === "soft-serve" && <SoftServePanel coarse={coarse} />}
          {snap.landed && !reading && !snap.toy && <TalkBubble side={side} touch={coarse} />}
          <main
            id="main"
            className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${snap.bare ? "invisible" : ""}`}
          >
            <h1 className="sr-only">{site.name}&apos;s work, as places in a small 3D world</h1>
            {near && !reading && <OpenButton words={`Open ${placeName(near)}`} accent={near.accent} coarse={coarse} side={side} onClick={() => enter(near)} />}
            {toy && !reading && <OpenButton words={toy.open} accent={toy.accent} coarse={coarse} side={side} onClick={() => goToToy(toy.id, besideToy(toy, toy.stand))} />}
            {snap.landed && <TalkButton hidden={!!near || !!toy || !!snap.toy || reading} className={coarse ? BESIDE_STICK[side] : ""} onSpeak={speak} />}
            {!snap.part && !snap.toy && <PlacesRail places={places} current={near?.id ?? null} onPick={pick} />}
          </main>
        </>
      ) : (
        <StillWorld onPick={pick} ready={mode !== null} />
      )}

      {mode !== "lame" && !sceneFailed && <Arrival stage={snap.stage} />}

      <PlaceCard place={open} aside={snap.bare} onClose={() => worldStore.open(null)} />
    </div>
  )
}

/** Opens whatever the explorer is standing at. */
function OpenButton({ words, accent, coarse, side, onClick }: { words: string; accent: string; coarse: boolean; side: StickSide; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`pointer-events-auto mx-3 flex min-h-14 max-w-[calc(100%-1.5rem)] animate-in items-center gap-3 rounded-full bg-white py-2 pr-6 pl-2 text-left text-base font-semibold shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 duration-200 zoom-in-95 fade-in-0 active:scale-95 ${coarse ? BESIDE_STICK[side] : ""}`}
      style={{ "--p": accent } as React.CSSProperties}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--p)] text-white">
        <ArrowRight className="size-5" />
      </span>
      <span className={coarse ? "sm:truncate" : "truncate"}>{words}</span>
      <kbd className="ml-1 hidden rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] font-medium text-black/50 sm:inline">E</kbd>
    </button>
  )
}

function Hint({ visible, coarse }: { visible: boolean; coarse: boolean }) {
  const Icon = coarse ? Hand : MousePointerClick
  return (
    <div
      aria-live="polite"
      data-testid="hint"
      className={`pointer-events-none absolute inset-x-0 top-[calc(max(0.75rem,env(safe-area-inset-top))+10rem)] z-30 flex justify-center sm:top-[calc(max(0.75rem,env(safe-area-inset-top))+4.25rem)] px-4 transition-all duration-500 ${visible ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"}`}
    >
      <p className="flex items-center gap-2.5 rounded-3xl max-sm:max-w-xs bg-white px-4 py-2.5 text-sm font-medium text-balance shadow-[0_8px_24px_-12px_rgb(20_40_80/0.5)] backdrop-blur-xl">
        <Icon className="size-4 shrink-0 text-[oklch(0.62_0.17_250)]" />
        {coarse ? "Move with the stick. Drag to look around. Tap a place to open it." : "Click to walk, or use WASD. Drag to look around. Click a place to open it."}
      </p>
    </div>
  )
}

/** No 3D on this device (reduced motion, no WebGL, slow): the same places as a simple list over the sky. */
function StillWorld({ onPick, ready }: { onPick: (p: Place) => void; ready: boolean }) {
  return (
    <main
      id="main"
      className="relative z-10 mx-auto flex h-dvh max-w-xl flex-col justify-end overflow-y-auto px-4 pt-24 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <h1 className="text-[clamp(2rem,8vw,3rem)] leading-tight font-semibold tracking-[-0.04em] text-balance text-(--sky-ink)">{site.name}</h1>
      <p className="mt-1 text-lg text-(--sky-ink-soft)">{site.role}</p>
      <div className={`mt-6 transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}>
        <PlacesRail places={places} current={null} onPick={onPick} layout="grid" />
      </div>
    </main>
  )
}

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
