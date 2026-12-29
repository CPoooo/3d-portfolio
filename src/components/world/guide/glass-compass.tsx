"use client"

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react"

import type { Vec2 } from "@/lib/walk"
import { sea, viewPos } from "../boat/sail-store"
import { chart, chartStore, openChart } from "../chart/chart-store"
import { atAnchor } from "../deck/deck-state"
import { PALETTE } from "../palette"
import { world } from "../store"
import { inGlass, strength } from "./guide"
import { guide, guideStore } from "./guide-store"

/** Drawn in a square of 100 with the glass in the middle. */
const R = 38
const MID = 50

/**
 * A mini map in a glass ball. You're in the middle and whatever is ahead of you
 * is up, so it turns as you do. What lies beyond the glass is a needle on its
 * rim. Tap it for the big map.
 */
export function GlassCompass({ className = "", seaOnly = false }: { className?: string; /** For an island that has a corner map of its own. */ seaOnly?: boolean }) {
  useSyncExternalStore(guideStore.subscribe, guideStore.get, () => 0)
  useSyncExternalStore(chartStore.subscribe, chartStore.get, () => 0)
  const { list } = guide
  const quiet = guide.quiet || !guide.on
  const ground = useRef<SVGGElement>(null)
  const me = useRef<SVGGElement>(null)
  const north = useRef<SVGGElement>(null)
  const pins = useRef(new Map<string, SVGGElement>())
  const range = list?.range ?? 170
  const { course } = chart

  // The coasts in world units. The group around them does the turning and the scaling.
  const coasts = useMemo(() => {
    // Read again whenever the list changes: that is when the shores are known.
    void list
    return sea.water.coasts.map((c) =>
      Array.from(c.shore, (r, i) => {
        const a = (i / c.shore.length) * Math.PI * 2
        return i % 3 ? "" : `${i ? "L" : "M"}${(c.x + Math.sin(a) * r).toFixed(1)} ${(c.z - Math.cos(a) * r).toFixed(1)}`
      }).join("")
    )
  }, [list])
  const way = course?.route.points.map(([x, z], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${z.toFixed(1)}`).join("") ?? ""

  useEffect(() => {
    if (!list) return
    let id = 0
    let last = ""
    const tick = () => {
      id = requestAnimationFrame(tick)
      const [x, z] = viewPos()
      const { yaw } = world.view
      const facing = sea.aboard && !atAnchor() ? sea.boat.heading : world.heading
      const key = [x.toFixed(1), z.toFixed(1), yaw.toFixed(3), facing.toFixed(2), chart.course?.to].join()
      if (key === last) return
      last = key
      const deg = (yaw * 180) / Math.PI
      const k = R / list.range
      // On the ground z runs toward the camera at yaw 0, as y does on paper, so one turn does it all.
      ground.current?.setAttribute("transform", `translate(${MID} ${MID}) rotate(${deg.toFixed(1)}) scale(${k}) translate(${-x} ${-z})`)
      north.current?.setAttribute("transform", `translate(${MID} ${MID}) rotate(${deg.toFixed(1)})`)
      me.current?.setAttribute("transform", `translate(${MID} ${MID}) rotate(${(180 - ((facing - yaw) * 180) / Math.PI).toFixed(1)})`)
      const from: Vec2 = [x, z]
      const nearest = Math.min(...list.marks.map((m) => Math.hypot(m.at[0] - x, m.at[1] - z)))
      for (const m of list.marks) {
        const el = pins.current.get(m.id)
        if (!el) continue
        const g = inGlass(from, m.at, yaw, list.range)
        const [dot, needle] = el.children as unknown as SVGElement[]
        dot.style.display = g.out ? "none" : ""
        needle.style.display = g.out ? "" : "none"
        if (g.out) {
          needle.setAttribute("transform", `translate(${MID} ${MID}) rotate(${((g.turn * 180) / Math.PI).toFixed(1)})`)
          needle.style.opacity = String(m.id === guide.goal ? 1 : 0.25 + 0.75 * strength(Math.hypot(m.at[0] - x, m.at[1] - z), nearest))
        } else dot.setAttribute("transform", `translate(${(MID + g.x * R).toFixed(2)} ${(MID + g.y * R).toFixed(2)})`)
      }
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [list])

  if (!list || (seaOnly && !list.pace)) return null
  return (
    <button
      type="button"
      aria-label="Compass"
      data-keep-clear
      inert={quiet}
      onClick={(e) => {
        e.currentTarget.blur()
        openChart()
      }}
      className={`pointer-events-auto size-24 drop-shadow-[0_8px_14px_rgb(20_40_80/0.4)] transition-[opacity,scale] duration-300 active:scale-95 sm:size-32 ${quiet ? "pointer-events-none scale-90 opacity-0" : ""} ${className}`}
    >
      <svg viewBox="0 0 100 100" className="block size-full overflow-visible" aria-hidden>
        <defs>
          <radialGradient id="glass-sea" cx="0.42" cy="0.34" r="0.75">
            <stop offset="0" stopColor="#4fbdf2" />
            <stop offset="0.7" stopColor={PALETTE.seaDeep} />
            <stop offset="1" stopColor="#0c5fa6" />
          </radialGradient>
          <clipPath id="glass-round">
            <circle cx={MID} cy={MID} r={R} />
          </clipPath>
        </defs>
        {/* A ring of card with the ball set in it. */}
        <circle cx={MID} cy={MID} r={R + 5.5} fill={PALETTE.white} />
        <circle cx={MID} cy={MID} r={R + 2.6} fill={PALETTE.accent} />
        <circle cx={MID} cy={MID} r={R} fill="url(#glass-sea)" />
        <g clipPath="url(#glass-round)">
          <g ref={ground}>
            {coasts.map((d, i) => (
              <g key={i} strokeLinejoin="round" transform={grown(i, range)}>
                <path d={`${d}Z`} fill="none" stroke={PALETTE.seaShallow} strokeWidth={range * 0.08} />
                <path d={`${d}Z`} fill={PALETTE.sand} stroke={PALETTE.sand} strokeWidth={range * 0.035} />
                <path d={`${d}Z`} fill={PALETTE.grass} />
              </g>
            ))}
            {way && <path d={way} fill="none" stroke="#ffd35c" strokeWidth={range * 0.05} strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        </g>
        <g ref={north}>
          <text y={-R + 8.5} textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff" stroke="#0c5fa6" strokeWidth="1.6" paintOrder="stroke">
            N
          </text>
        </g>
        {list.marks.map((m) => (
          <g
            key={m.id}
            ref={(el) => {
              if (!el) return
              pins.current.set(m.id, el)
              return () => void pins.current.delete(m.id)
            }}
          >
            <circle r={list.pace ? 4.4 : 3.3} fill={m.color} stroke="#fff" strokeWidth="1.6" />
            <g>
              <path d={`M0 ${-R - 11}L6.6 ${-R - 0.5}Q0 ${-R - 3.4} -6.6 ${-R - 0.5}Z`} fill={m.color} stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" paintOrder="stroke" />
            </g>
          </g>
        ))}
        <g ref={me}>
          <path d="M0 -7.5L5.6 5.6L0 2.6L-5.6 5.6Z" fill={PALETTE.white} stroke={PALETTE.visor} strokeWidth="1.6" strokeLinejoin="round" paintOrder="stroke" />
        </g>
        {/* Light on the glass. */}
        <path d={`M${MID - R * 0.8} ${MID - R * 0.18}A${R * 0.82} ${R * 0.82} 0 0 1 ${MID - R * 0.12} ${MID - R * 0.81}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
        <circle cx={MID + R * 0.62} cy={MID + R * 0.52} r="2.2" fill="#fff" opacity="0.4" />
      </svg>
    </button>
  )
}

/** From this far away an island would be a crumb, so in the wide glass each is drawn at twice its size. */
function grown(i: number, range: number) {
  const c = sea.water.coasts[i]
  return range > 100 && c ? `translate(${c.x} ${c.z}) scale(2) translate(${-c.x} ${-c.z})` : undefined
}
