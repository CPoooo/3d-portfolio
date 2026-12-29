"use client"

import { useRef, useState, useSyncExternalStore } from "react"
import { Check, Dices, RotateCcw, Scissors, X } from "lucide-react"

import { asNew, CARD_NAMES, CARDS, cutSail, livery, liveryStore, paint, PART_NAMES, PARTS, startOver, surprise } from "../boat/livery"
import { cutFrom, SAILS, type Cut, type Point, type Trouble } from "../boat/sail-cut"
import { calm } from "../travel/travel-store"
import { closeShop, deckStore, kit, pickPart } from "./deck-store"

/** The paint table: a sheet of coloured card along the bottom of the screen, with the boat turning above it. */
export function Workshop() {
  useSyncExternalStore(deckStore.subscribe, deckStore.get, () => 0)
  useSyncExternalStore(liveryStore.subscribe, liveryStore.get, () => 0)
  const [cutting, setCutting] = useState(false)
  const { part } = kit
  const round = "flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-transform active:scale-95 disabled:opacity-40"

  if (cutting) return <CuttingTable close={() => setCutting(false)} />
  return (
    <section
      aria-label="Paint the boat"
      className="pointer-events-auto absolute inset-x-0 bottom-0 z-[47] mx-auto max-w-xl animate-in rounded-t-[28px] bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[oklch(0.25_0.04_250)] shadow-[0_-14px_40px_-18px_rgb(20_40_80/0.6)] slide-in-from-bottom duration-300 sm:bottom-4 sm:rounded-[28px] landscape:max-lg:py-2"
    >
      <p className="px-1 pb-2 text-sm landscape:max-lg:hidden">Tap any part of the boat, then a color.</p>
      <div role="radiogroup" aria-label="Part" className="-mx-3 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-3 pb-2.5">
        {PARTS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={p === part}
            onClick={() => pickPart(p)}
            className={`flex h-11 shrink-0 items-center gap-2 rounded-full pr-4 pl-2.5 text-sm font-semibold transition-colors ${p === part ? "bg-[oklch(0.25_0.04_250)] text-white" : "bg-black/5"}`}
          >
            <span className="size-5 rounded-full ring-1 ring-black/15" style={{ background: CARDS[livery.colours[p]] }} />
            {PART_NAMES[p]}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label={`Color of the ${PART_NAMES[part].toLowerCase()}`} className="grid grid-cols-8 gap-1.5 landscape:max-lg:grid-cols-16">
        {CARD_NAMES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={livery.colours[part] === c}
            aria-label={c}
            onClick={() => paint(part, c)}
            className="grid aspect-square max-h-11 w-full place-items-center rounded-xl ring-1 ring-black/10 transition-transform ring-inset active:scale-90"
            style={{ background: CARDS[c] }}
          >
            {livery.colours[part] === c && (
              <span className="grid size-6 place-items-center rounded-full bg-white text-black shadow">
                <Check className="size-4" />
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={() => setCutting(true)} className={`${round} flex-1 bg-[#ffd35c] px-4`}>
          <Scissors className="size-4" /> Cut a sail
        </button>
        <button type="button" onClick={surprise} aria-label="Surprise me" className={`${round} w-11 bg-black/5`}>
          <Dices className="size-5" />
        </button>
        <button type="button" onClick={startOver} disabled={asNew()} aria-label="Back to how it came" className={`${round} w-11 bg-black/5`}>
          <RotateCcw className="size-5" />
        </button>
        <button type="button" onClick={closeShop} className={`${round} flex-1 bg-[oklch(0.55_0.17_250)] px-4 text-white`}>
          <Check className="size-4" /> Done
        </button>
      </div>
    </section>
  )
}

/* ----------------------------------------------------------------- cutting */

/** The card on the table, in its own units: the shape of what a sail is cut from. */
const CARD = { wide: 195, tall: 290 } as const
const TROUBLE: Record<Trouble, string> = {
  small: "Too small to catch any wind. Go bigger.",
  crossed: "The cut crossed itself. Try one clean line.",
}
const toSheet = ([x, y]: Point): Point => [x * CARD.wide, (1 - y) * CARD.tall]
const path = (line: readonly Point[]) => line.map((p, i) => `${i ? "L" : "M"}${toSheet(p).map((n) => n.toFixed(1)).join(" ")}`).join("")
/** Milliseconds the offcut takes to fall off the table. */
const FALL = 650

/** Cut your own: one line with a finger from the mast, round, and back to the mast. */
function CuttingTable({ close }: { close: () => void }) {
  const sheet = useRef<SVGSVGElement>(null)
  const [line, setLine] = useState<Point[]>([])
  const [drawing, setDrawing] = useState(false)
  const [trouble, setTrouble] = useState<Trouble | null>(null)
  const [done, setDone] = useState<Cut | null>(null)
  const { sail, foot } = livery.colours

  const at = (e: React.PointerEvent): Point => {
    const r = sheet.current!.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))]
  }
  const finish = (cut: Cut) => {
    setLine([])
    if (calm()) {
      cutSail(cut)
      return close()
    }
    setDone(cut)
    setTimeout(() => {
      cutSail(cut)
      close()
    }, FALL + 150)
  }
  const lift = () => {
    if (!drawing) return
    setDrawing(false)
    const cut = cutFrom(line)
    if (typeof cut === "string") {
      setTrouble(cut)
      setLine([])
    } else finish(cut)
  }
  const tip = line[line.length - 1]
  const before = line[line.length - 5] ?? line[0]
  const turn = tip && before ? (Math.atan2(-(tip[1] - before[1]) * CARD.tall, (tip[0] - before[0]) * CARD.wide) * 180) / Math.PI : 0

  return (
    <section aria-label="Cut a sail" className="pointer-events-auto absolute inset-0 z-[48] flex animate-in flex-col items-center gap-3 bg-[#cfe9f7] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-[oklch(0.25_0.04_250)] fade-in-0 duration-200 landscape:max-lg:flex-row landscape:max-lg:justify-center landscape:max-lg:gap-8">
      <div className="flex w-full max-w-md items-start justify-between gap-3 landscape:max-lg:w-56 landscape:max-lg:flex-col-reverse">
        <div aria-live="polite">
          <h2 className="text-xl font-bold">Cut your own sail</h2>
          <p className={`text-sm ${trouble ? "font-semibold text-[#b3330c]" : ""}`}>{trouble ? TROUBLE[trouble] : "Draw one line with your finger. The mast is on the left."}</p>
        </div>
        <button type="button" onClick={close} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-full bg-white shadow-sm active:scale-95">
          <X className="size-5" />
        </button>
      </div>
      <div className="grid min-h-0 w-full flex-1 place-items-center landscape:max-lg:h-full landscape:max-lg:w-auto landscape:max-lg:flex-none">
        <svg
          ref={sheet}
          viewBox={`0 0 ${CARD.wide} ${CARD.tall}`}
          className="h-full max-h-[34rem] max-w-full cursor-crosshair touch-none overflow-visible select-none"
          role="img"
          aria-label="A sheet of card with the mast on its left edge"
          onPointerDown={(e) => {
            if (done) return
            e.currentTarget.setPointerCapture(e.pointerId)
            setTrouble(null)
            setDrawing(true)
            setLine([at(e)])
          }}
          onPointerMove={(e) => {
            if (!drawing) return
            const p = at(e)
            setLine((l) => (l.length && Math.hypot(p[0] - l[l.length - 1][0], p[1] - l[l.length - 1][1]) < 0.008 ? l : [...l, p]))
          }}
          onPointerUp={lift}
          onPointerCancel={() => {
            setDrawing(false)
            setLine([])
          }}
        >
          {/* The whole sheet, which falls away once the sail is cut out of it. */}
          <g className={done ? "sail-offcut" : ""} style={done ? { transition: `transform ${FALL}ms cubic-bezier(.5,0,.9,.6), opacity ${FALL}ms`, transform: "translate(26px,150px) rotate(16deg)", opacity: 0, transformOrigin: "50% 50%" } : undefined}>
            <rect width={CARD.wide} height={CARD.tall} rx="5" fill={CARDS[sail]} style={{ filter: "drop-shadow(0 6px 10px rgb(20 40 80 / .28))" }} />
            {!done && (
              <>
                <rect y={CARD.tall * 0.76} width={CARD.wide} height={CARD.tall * 0.24} rx="5" fill={CARDS[foot]} />
                {!line.length && <path d={path(livery.cut ?? SAILS[0].line)} fill="none" stroke="#17325c" strokeOpacity="0.35" strokeWidth="1.6" strokeDasharray="5 5" strokeLinecap="round" />}
              </>
            )}
          </g>
          {done && <path d={`${path(done)}Z`} fill={CARDS[sail]} stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" style={{ filter: "drop-shadow(0 5px 8px rgb(20 40 80 / .35))" }} />}
          <rect x="-7" y="-10" width="7" height={CARD.tall + 20} rx="3.5" fill={CARDS.brown} />
          {line.length > 1 && <path d={path(line)} fill="none" stroke="#e8482f" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />}
          {drawing && tip && (
            <g transform={`translate(${toSheet(tip).join(" ")}) rotate(${turn})`}>
              <circle r="9" fill="#fff" />
              <g transform="translate(-6 -6) scale(.5)">
                <Scissors size={24} stroke="#17325c" />
              </g>
            </g>
          )}
        </svg>
      </div>
      <div className="flex w-full max-w-md justify-between gap-1.5 landscape:max-lg:w-auto landscape:max-lg:flex-col landscape:max-lg:gap-1">
        {SAILS.map(({ name, line: shape }) => (
          <button key={name} type="button" disabled={!!done} onClick={() => finish(cutFrom(shape) as Cut)} aria-label={`${name} sail`} className="grid h-14 flex-1 place-items-center rounded-2xl bg-white shadow-sm active:scale-95 landscape:max-lg:h-11 landscape:max-lg:w-16 landscape:max-lg:flex-none">
            <svg viewBox="-8 -8 211 306" className="h-10 landscape:max-lg:h-8">
              <path d={`${path(shape)}Z`} fill={CARDS.blue} />
              <rect x="-7" width="9" height="290" fill={CARDS.brown} />
            </svg>
          </button>
        ))}
        <button
          type="button"
          disabled={!!done}
          onClick={() => {
            cutSail(null)
            close()
          }}
          className="h-14 flex-1 rounded-2xl bg-white px-1 text-xs leading-tight font-semibold shadow-sm active:scale-95 landscape:max-lg:h-11 landscape:max-lg:w-16 landscape:max-lg:flex-none"
        >
          The first one
        </button>
      </div>
    </section>
  )
}
