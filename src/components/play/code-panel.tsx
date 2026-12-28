"use client"

import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react"
import { XIcon } from "lucide-react"

import { lens, LENS_NUMBERS, LENS_PARTS, type LensPartId } from "@/content/lens"
import { site } from "@/content/site"
import { cutCode, inWords, numberIn, plain, type Line } from "@/lib/code-lens"
import { approachPoint } from "@/lib/walk"
import { buildPlaces } from "@/lib/world"
import { INK, SHEET } from "@/components/world/lens/ink"
import { lensEls } from "@/components/world/lens/lens-els"
import source from "@/components/world/parts/windmill.tsx?raw"
import { now, world, worldStore } from "@/components/world/store"

const FILE = "src/components/world/parts/windmill.tsx"
const PARTS = LENS_PARTS.map((p) => ({ ...p, lines: cutCode(source, p) }))
const WINDMILL = buildPlaces().find((p) => p.landmark === "windmill")
const BUTTON = "min-h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold"

/** The code of the open part (spec 40): its real lines, one short sentence, and the numbers in it to play with. */
export function CodePanel({ keyed }: { keyed: RefObject<boolean> }) {
  const { part: id, tuned } = useSyncExternalStore(worldStore.subscribe, worldStore.get, worldStore.get)
  const part = PARTS.find((p) => p.id === id)
  return part ? <OpenPart part={part} tuned={tuned} keyed={keyed} /> : null
}

function OpenPart({ part, tuned, keyed }: { part: (typeof PARTS)[number]; tuned: Readonly<Record<string, number>>; keyed: RefObject<boolean> }) {
  const { id } = part
  const [chosen, setChosen] = useState<string | null>(null)
  const chips = useRef<HTMLDivElement>(null)

  useEffect(() => {
    chips.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" })
  }, [id])

  // A keyboard goes along: into the panel when it opens, and back to the button when it closes.
  useLayoutEffect(() => {
    const panel = lensEls.panel
    if (keyed.current) panel?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus({ preventScroll: true })
    return () => {
      if (panel?.querySelector(":focus-visible")) requestAnimationFrame(() => lensEls.button?.focus({ preventScroll: true }))
    }
  }, [keyed])

  const numbers = part.lines.map((l) => numberIn(l.text)).filter((n) => n && n.name in LENS_NUMBERS).map((n) => n!)
  const knob = numbers.find((n) => n.name === chosen) ?? numbers[0]
  const value = (n: { name: string; value: number }) => tuned[n.name] ?? n.value
  const [first, last] = [part.lines[0].n, part.lines.at(-1)!.n]

  return (
    <aside
      ref={(el) => {
        lensEls.panel = el
        return () => void (lensEls.panel = null)
      }}
      aria-label="The code"
      data-testid="code-panel"
      className="world-light pointer-events-auto absolute inset-x-0 bottom-0 z-40 flex h-[calc(16rem+env(safe-area-inset-bottom))] animate-in flex-col gap-2 rounded-t-[1.75rem] bg-card pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-card-foreground shadow-[0_-12px_40px_-16px_rgb(20_40_80/0.5)] duration-300 fade-in-0 slide-in-from-bottom-10 sm:inset-x-auto sm:top-[5.25rem] sm:right-4 sm:bottom-auto sm:h-auto sm:max-h-[calc(100dvh-6.25rem)] sm:w-[min(27rem,48vw)] sm:gap-3 sm:rounded-[1.75rem] sm:pt-4 sm:slide-in-from-bottom-0 sm:slide-in-from-right-10 short:top-[4.25rem] short:max-h-[calc(100dvh-4.75rem)]"
    >
      <div className="flex items-center gap-1 pr-2">
        <div ref={chips} className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto pl-3 sm:flex-wrap short:flex-nowrap">
          {PARTS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === id}
              onClick={() => worldStore.openPart(p.id as LensPartId)}
              className={`${BUTTON} ${p.id === id ? "bg-foreground text-card" : "bg-muted"}`}
            >
              {p.name}
            </button>
          ))}
          <a href={`${site.source}/blob/main/${FILE}#L${first}-L${last}`} target="_blank" rel="noopener noreferrer" className={`${BUTTON} grid place-items-center text-[oklch(0.45_0.15_252)]`}>
            {lens.source}
          </a>
        </div>
        <button type="button" aria-label={lens.close} onClick={() => worldStore.setLens(false)} className="grid size-11 shrink-0 place-items-center self-start rounded-full bg-muted active:scale-95">
          <XIcon className="size-5" />
        </button>
      </div>
      <p aria-live="polite" className="px-4 text-[15px] leading-snug font-medium">
        {part.say}
      </p>
      <Code key={`code-${id}`} lines={part.lines} chosen={knob?.name} valueOf={value} onChoose={setChosen} />
      {knob && (
        <Slider
          key={knob.name}
          {...LENS_NUMBERS[knob.name]}
          value={value(knob)}
          onChange={(v) => {
            setChosen(knob.name)
            worldStore.tune(knob.name, v)
          }}
        />
      )}
      {id === "speed" && <Speed />}
    </aside>
  )
}

type Named = { name: string; value: number }

function Code({ lines, chosen, valueOf, onChoose }: { lines: Line[]; chosen?: string; valueOf: (n: Named) => number; onChoose: (name: string) => void }) {
  return (
    // It scrolls both ways, so a keyboard has to be able to reach it.
    <div tabIndex={0} role="region" aria-label={FILE} data-testid="code" className="mx-3 min-h-0 flex-1 overflow-auto rounded-2xl p-3 sm:flex-initial" style={{ background: SHEET, color: INK.plain }}>
      <ol className="w-max font-mono text-[13px] leading-[1.6]">
        {lines.map(({ n, text, indent }) => {
          const number = numberIn(text)
          const known = number && number.name in LENS_NUMBERS ? number : null
          return (
            <li key={n} className="flex gap-3">
              <span aria-hidden className="w-5 text-right select-none" style={{ color: INK.comment }}>
                {n}
              </span>
              <code className="whitespace-pre">
                {known ? (
                  <>
                    {known.before.trimStart()}
                    <button
                      type="button"
                      aria-pressed={known.name === chosen}
                      aria-label={`Change ${LENS_NUMBERS[known.name].label.toLowerCase()}, now ${plain(valueOf(known))}`}
                      onClick={() => onChoose(known.name)}
                      className={`relative rounded-md px-1.5 font-semibold after:absolute after:-inset-x-6 after:-inset-y-1 ${known.name === chosen ? "bg-[#ffd76b]" : "bg-[#ffd76b]/75"}`}
                      style={{ color: SHEET }}
                    >
                      {plain(valueOf(known))}
                    </button>
                    {known.after}
                  </>
                ) : (
                  inWords(text.slice(indent)).map((w, i) => (
                    <Fragment key={i}>{w.ink === "plain" ? w.text : <span style={{ color: INK[w.ink] }}>{w.text}</span>}</Fragment>
                  ))
                )}
              </code>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const ROW = "flex min-h-11 items-center gap-3 px-4"

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className={`${ROW} text-sm font-semibold`}>
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 min-w-0 flex-1 accent-[#ff8a3d]" />
      <output className="w-11 text-right text-lg font-bold tabular-nums">{plain(value)}</output>
    </label>
  )
}

/** The rotor's speed, live, and the two things on the island that change it. */
function Speed() {
  const near = useSyncExternalStore(worldStore.subscribe, () => worldStore.get().near === WINDMILL?.id, () => false)
  if (!WINDMILL) return null
  /** The explorer really walks there, or back toward the square, and the windmill notices as it always does. */
  const walk = () => {
    const [x, z] = WINDMILL.position
    world.target = near ? [x * 0.4, z * 0.4] : approachPoint(WINDMILL.position, WINDMILL.landmark, world.pos)
  }
  return (
    <div className={ROW}>
      <button type="button" onClick={walk} className={`${BUTTON} flex-1 bg-[#ff9d5c]`}>
        {near ? lens.away : lens.near}
      </button>
      <button type="button" onClick={() => void (world.beat = { id: WINDMILL.id, at: now() })} className={`${BUTTON} flex-1 bg-[#ff9d5c]`}>
        {lens.push}
      </button>
      <output
        ref={(el) => {
          lensEls.speed = el
          return () => void (lensEls.speed = null)
        }}
        // It changes many times a second. A screen reader reads it when asked.
        aria-live="off"
        className="w-12 text-right text-lg font-bold tabular-nums"
      />
    </div>
  )
}
