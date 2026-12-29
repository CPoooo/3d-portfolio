"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { Sailboat, Send, X } from "lucide-react"

import type { Vec2 } from "@/lib/walk"
import { rise } from "../boat/boat-layer"
import { sea } from "../boat/sail-store"
import { world } from "../store"
import { flying } from "../travel/travel-store"
import { fitChart, onChart, paperMatrix, type Fit } from "./chart-view"
import { chart, chartStore, closeChart, drawnCoasts, goHome, goNow, NAMES, pickIsle, sailTo, secondsTo, warp, zoomBy, type Dest } from "./chart-store"

/** The paper is worth having on the page from here on. */
const NEAR = 0.3

/** The sea as a paper chart. It is laid out flat, then moved to lie exactly on the sea the camera is looking down at. */
export function ChartOverlay() {
  useSyncExternalStore(chartStore.subscribe, chartStore.get, () => 0)
  const [near, setNear] = useState(false)
  // The view rises frame by frame without React, so ask it a few times a second whether it's time.
  useEffect(() => {
    let frame = 0
    const look = () => {
      // Once there it stays until the bottom: a finger may still be on it.
      setNear((was) => chart.pull > (was ? 0 : NEAR) && !flying())
      frame = requestAnimationFrame(look)
    }
    look()
    const down = new Set<number>()
    const count = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return
      if (e.type === "pointerdown") down.add(e.pointerId)
      else down.delete(e.pointerId)
      chart.fingers = down.size
    }
    // Fingers lifted while the page was away are never reported.
    const away = () => {
      down.clear()
      chart.fingers = 0
    }
    const kinds = ["pointerdown", "pointerup", "pointercancel"] as const
    kinds.forEach((k) => window.addEventListener(k, count, true))
    window.addEventListener("blur", away)
    document.addEventListener("visibilitychange", away)
    return () => {
      cancelAnimationFrame(frame)
      kinds.forEach((k) => window.removeEventListener(k, count, true))
      window.removeEventListener("blur", away)
      document.removeEventListener("visibilitychange", away)
      away()
    }
  }, [])
  return near ? <Sheet /> : null
}

function useScreen() {
  const [size, setSize] = useState(() => [window.innerWidth, window.innerHeight] as const)
  useEffect(() => {
    const on = () => setSize([window.innerWidth, window.innerHeight])
    window.addEventListener("resize", on)
    return () => window.removeEventListener("resize", on)
  }, [])
  return size
}

const line = (points: Vec2[], shut = false) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${shut ? "Z" : ""}`

function Sheet() {
  const [w, h] = useScreen()
  const fit = useMemo(() => fitChart(w, h), [w, h])
  const root = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const boat = useRef<SVGGElement>(null)
  const you = useRef<SVGGElement>(null)
  const isles = useRef<SVGGElement>(null)
  const coasts = useMemo(() => drawnCoasts(), [])
  const open = chart.pull === 1
  const { picked, course, seen } = chart

  useEffect(() => {
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const now = rise.now
      const [p, t] = [paper.current, tools.current]
      if (!now || !p || !t) return
      const { share } = now.paper
      const [x, y] = onChart(here(), fit, w, h)
      // It spreads from the boat outward.
      p.style.clipPath = share >= 1 ? "" : `circle(${(share * Math.hypot(w, h) * 1.05) / Math.max(1, now.paper.scale)}px at ${x}px ${y}px)`
      p.style.transform = `matrix(${paperMatrix(now.paper, fit).join(",")})`
      p.style.visibility = share > 0 ? "visible" : "hidden"
      const grown = Math.min(1, Math.max(0, (chart.pull - 0.8) / 0.2))
      const shown = grown * grown * (3 - 2 * grown)
      isles.current?.childNodes.forEach((n, i) => {
        const el = n as SVGGElement
        el.style.transform = `translate(${onChart([coasts[i].x, coasts[i].z], fit, w, h).join("px,")}px) scale(${((1 + (coasts[i].grow - 1) * shown) / coasts[i].grow) * fit.scale})`
      })
      // Marks keep their size while the paper shrinks to fit.
      const small = Math.min(1, 1 / now.paper.scale)
      const mark = onChart(warp([sea.boat.x, sea.boat.z], shown), fit, w, h)
      boat.current?.setAttribute("transform", `translate(${mark}) rotate(${180 - (sea.boat.heading * 180) / Math.PI}) scale(${small})`)
      you.current?.setAttribute("transform", `translate(${onChart(warp(world.pos, shown), fit, w, h)}) scale(${small})`)
      you.current?.setAttribute("visibility", sea.aboard ? "hidden" : "visible")
      t.style.opacity = `${shown}`
      t.style.pointerEvents = shown > 0.9 ? "auto" : "none"
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [coasts, fit, h, w])

  // Fingers together zooms out, fingers apart goes back down to the water.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const down = new Map<number, Vec2>()
    const apart = () => {
      const [a, b] = [...down.values()]
      return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1
    }
    const on = (e: PointerEvent) => void down.set(e.pointerId, [e.clientX, e.clientY])
    const move = (e: PointerEvent) => {
      if (!down.has(e.pointerId)) return
      const was = down.size === 2 ? apart() : 0
      down.set(e.pointerId, [e.clientX, e.clientY])
      if (was) zoomBy(was / apart())
    }
    const off = (e: PointerEvent) => void down.delete(e.pointerId)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomBy(Math.exp(e.deltaY * 0.0012))
    }
    const key = (e: KeyboardEvent) => void (e.key === "Escape" && closeChart())
    el.addEventListener("pointerdown", on)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", off)
    window.addEventListener("pointercancel", off)
    el.addEventListener("wheel", wheel, { passive: false })
    window.addEventListener("keydown", key)
    return () => {
      el.removeEventListener("pointerdown", on)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", off)
      window.removeEventListener("pointercancel", off)
      el.removeEventListener("wheel", wheel)
      window.removeEventListener("keydown", key)
    }
  }, [])

  useEffect(() => {
    if (open) root.current?.focus({ preventScroll: true })
  }, [open])

  const px = (p: Vec2) => onChart(warp(p), fit, w, h)

  return (
    <div ref={root} role="dialog" aria-label="Map" tabIndex={-1} className="fixed inset-0 z-[45] touch-none overflow-hidden outline-none select-none">
      <div ref={paper} aria-hidden className="absolute inset-0 origin-center bg-[#fdf3dc] shadow-[0_0_0_100vmax_#fdf3dc]" style={{ visibility: "hidden" }}>
        <svg width={w} height={h} className="absolute inset-0 overflow-visible">
          <Sea fit={fit} w={w} h={h} />
          <Folds w={w} h={h} />
          <Rose at={onChart([-150, 128], fit, w, h)} />
          {course && <path d={line(course.route.points.filter((_, i) => i % 3 === 0).map(px))} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" />}
          {course && <path d={line(course.route.points.filter((_, i) => i % 3 === 0).map(px))} fill="none" stroke="#ff8a3d" strokeWidth={4} strokeDasharray="11 9" strokeLinecap="round" />}
          <g ref={isles}>
            {coasts.map((c) => (
              <g key={c.id}>
                <IsleCut id={c.id} points={c.points} seen={seen.has(c.id)} unit={1 / fit.scale} />
              </g>
            ))}
          </g>
          <g ref={you}>
            <circle r={8} fill="#17325c" stroke="#fff" strokeWidth={3.5} />
          </g>
          <g ref={boat}>
            <path d="M0-17C9-6 9 8 6 15H-6C-9 8-9-6 0-17Z" fill="#ff8a3d" stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
            <path d="M0-8 6 6H0Z" fill="#fff" />
          </g>
        </svg>
      </div>

      <div ref={tools} className="absolute inset-0 text-[#17325c]" style={{ opacity: 0, pointerEvents: "none" }}>
        {coasts.map((c) => {
          const [x, y] = onChart([c.x, c.z], fit, w, h)
          const r = Math.max(30, c.reach * fit.scale)
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => pickIsle(c.id)}
              aria-pressed={picked === c.id}
              className={`absolute grid -translate-x-1/2 -translate-y-1/2 justify-center rounded-3xl ${c.id === "home" ? "content-start" : "content-end"}`}
              style={{ left: x, top: y, width: r * 2 + 8, height: r * 2 + 34 }}
            >
              <span className={`rounded-full px-3 py-1 text-[13px] leading-tight font-bold whitespace-nowrap shadow-[0_3px_10px_-4px_rgb(20_40_80/0.5)] ${picked === c.id ? "bg-[#ff8a3d] text-[#4a1d00]" : "bg-white"}`}>
                {NAMES[c.id]}
              </span>
            </button>
          )
        })}
        <button
          type="button"
          onClick={closeChart}
          aria-label="Close the map"
          className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-3 grid size-12 place-items-center rounded-full bg-white shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] active:scale-95"
        >
          <X className="size-5" />
        </button>
        <Ticket to={picked} />
      </div>
    </div>
  )
}

/** Where the boat is, or you on foot: what the paper spreads from. */
const here = (): Vec2 => (sea.aboard ? [sea.boat.x, sea.boat.z] : world.pos)

/** Points this far apart weren't sailed between, but flown. */
const FLOWN = 90

/** The track as separate strokes. A stroke of one point is doubled, so its round end still shows. */
function strokes(track: Vec2[]) {
  const out: Vec2[][] = []
  track.forEach((p, i) => {
    const last = track[i - 1]
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < FLOWN) out[out.length - 1].push(p)
    else out.push([p, p])
  })
  return out
}

/** Blue wherever you've sailed. The rest of the paper is still blank. */
function Sea({ fit, w, h }: { fit: Fit; w: number; h: number }) {
  const sailed = strokes([[0, 0], ...chart.track, here()]).map((s) => line(s.map((p) => onChart(p, fit, w, h))))
  const [x, y] = onChart([0, 0], fit, w, h)
  const washes = [
    { id: "wash-wide", color: "#8fd6ee", wide: 172 },
    { id: "wash-mid", color: "#54b9e6", wide: 140 },
    { id: "wash-deep", color: "#3aa6dd", wide: 104 },
  ]
  return (
    <>
      {washes.map(({ id, color, wide }) => (
        <g key={id} fill={color} stroke={color}>
          <path d={sailed.join("")} fill="none" strokeWidth={wide * fit.scale} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={x} cy={y} r={(wide / 2 + 28) * fit.scale} stroke="none" />
        </g>
      ))}
    </>
  )
}

/** The creases of a sheet that has been in a pocket. */
function Folds({ w, h }: { w: number; h: number }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={(i * w) / 4} y={-h} width={w / 4} height={h * 3} fill={i % 2 ? "#fff" : "#0b3f6b"} opacity={0.055} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={-w} y={(i * h) / 5} width={w * 3} height={h / 5} fill={i % 2 ? "#fff" : "#0b3f6b"} opacity={0.045} />
      ))}
    </>
  )
}

/** North, in pencil, in the emptiest corner. */
function Rose({ at: [x, y] }: { at: Vec2 }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke="#bfa265" strokeWidth={2} strokeLinejoin="round">
      <circle r={25} />
      <circle r={20} strokeDasharray="2 5" />
      <path d="M0-34 7 0 0 34-7 0Z" fill="#fdf3dc" />
      <path d="M0-34 7 0H-7Z" fill="#bfa265" />
      <text y={-41} textAnchor="middle" fontSize={15} fontWeight={700} fill="#8f7337" stroke="none">
        N
      </text>
    </g>
  )
}

const FACE: Record<Dest, string> = { home: "#a8d96a", phone: "#17325c", arcade: "#ff9fc0", commits: "#8ed35f" }

/** One island: cut card once you've been near it, a pencil line until then. Drawn in units of sea around its own middle. */
function IsleCut({ id, points, seen, unit }: { id: Dest; points: Vec2[]; seen: boolean; unit: number }) {
  const d = line(points, true)
  if (!seen) return <path d={d} fill="#f6e8c6" stroke="#bfa265" strokeWidth={2.4 * unit} strokeDasharray={`${7 * unit} ${6 * unit}`} strokeLinejoin="round" />
  const inner = line(points.map(([x, z]) => [x * 0.8, z * 0.8]), true)
  return (
    <>
      <path d={d} fill="#0b3f6b" opacity={0.2} transform={`translate(0 ${4 * unit})`} />
      <path d={d} fill="#f3dca0" stroke="#fff" strokeWidth={4 * unit} strokeLinejoin="round" />
      <path d={inner} fill={FACE[id]} />
      {id === "home" && <path d="M-7 2V-5L0-11 7-5V2Z" fill="#fff" stroke="#17325c" strokeWidth={2 * unit} strokeLinejoin="round" />}
    </>
  )
}

/** What you can do about the island you tapped. */
function Ticket({ to }: { to: Dest | null }) {
  const seconds = useMemo(() => (to ? secondsTo(to) : 0), [to])
  return (
    <section aria-live="polite" className="absolute inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.5rem)] rounded-3xl bg-white p-4 shadow-[0_14px_40px_-12px_rgb(20_40_80/0.55)] sm:right-5 sm:bottom-6 sm:left-auto sm:w-80">
      {to ? (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg leading-tight font-bold">{NAMES[to]}</h2>
            <p className="shrink-0 text-sm font-medium text-[#4c5f7e]">{seconds} s by boat</p>
          </div>
          {to !== "home" && <p className="mt-0.5 text-sm text-[#4c5f7e]">Still being built. You can sail right up to it.</p>}
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => sailTo(to)} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#e8f2fb] font-bold active:scale-95">
              <Sailboat className="size-5" />
              Sail there
            </button>
            <button type="button" onClick={() => (to === "home" ? goHome() : goNow(to))} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#ff8a3d] font-bold text-[#4a1d00] active:scale-95">
              <Send className="size-5" />
              Go now
            </button>
          </div>
        </>
      ) : (
        <p className="py-1 text-center font-bold">Tap an island to go there.</p>
      )}
    </section>
  )
}
