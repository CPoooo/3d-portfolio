"use client"

import { useEffect, useRef, useState } from "react"

import { isDrag, readStick, STICK_RANGE } from "@/lib/joystick"
import { world } from "@/components/world/store"

const KNOB = 48
const BASE = (STICK_RANGE + KNOB / 4) * 2

/**
 * The touch joystick (spec 17). It rests bottom-right for the right thumb.
 * Touch it to steer from there, or drag anywhere on the open world and it
 * jumps under your thumb. The knob slides flat inside the base; the angle
 * steers and the distance sets the speed (the edge runs). A plain tap still
 * walks or opens a place, and two fingers still pinch to zoom.
 */
export function TouchStick({ enabled }: { enabled: boolean }) {
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let id: number | null = null
    let cx = 0
    let cy = 0
    let pending: { id: number; x: number; y: number } | null = null
    const touches = new Set<number>()

    const restCentre = () => {
      const el = base.current!
      el.style.transform = ""
      const r = el.getBoundingClientRect()
      return [r.left + r.width / 2, r.top + r.height / 2] as const
    }
    const start = (pointer: number, x: number, y: number) => {
      const [rx, ry] = restCentre()
      id = pointer
      cx = x
      cy = y
      base.current!.style.transform = `translate(${x - rx}px, ${y - ry}px)`
      setActive(true)
    }
    const steer = (x: number, y: number) => {
      const r = readStick(x - cx, y - cy)
      knob.current!.style.transform = `translate(${r.knob[0]}px, ${r.knob[1]}px)`
      world.stick.dir = r.dir
      world.stick.speed = r.speed
      world.stickAt = performance.now()
    }
    const end = () => {
      id = null
      world.stick.dir = [0, 0]
      world.stick.speed = 0
      world.stickAt = performance.now()
      if (knob.current) knob.current.style.transform = ""
      if (base.current) base.current.style.transform = ""
      setActive(false)
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return
      touches.add(e.pointerId)
      if (touches.size > 1) {
        // A second finger means pinch-zoom, unless a thumb is already steering.
        pending = null
        return
      }
      const target = e.target as Element | null
      if (base.current?.contains(target)) {
        start(e.pointerId, ...restCentre())
        steer(e.clientX, e.clientY)
        e.preventDefault()
      } else if (target instanceof HTMLCanvasElement && target.closest("[data-testid=world-canvas]")) {
        pending = { id: e.pointerId, x: e.clientX, y: e.clientY }
      }
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId === id) return steer(e.clientX, e.clientY)
      if (pending && pending.id === e.pointerId && touches.size === 1 && isDrag(e.clientX - pending.x, e.clientY - pending.y)) {
        start(pending.id, pending.x, pending.y)
        pending = null
        steer(e.clientX, e.clientY)
      }
    }
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      if (pending?.id === e.pointerId) pending = null
      if (e.pointerId === id) end()
    }

    document.addEventListener("pointerdown", down, { capture: true, passive: false })
    window.addEventListener("pointermove", move, { passive: true })
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    return () => {
      document.removeEventListener("pointerdown", down, { capture: true })
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      if (id !== null) end()
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <div
      ref={base}
      aria-hidden
      data-testid="touch-stick"
      data-active={active}
      className={`absolute right-5 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+9.5rem)] z-30 grid touch-none place-items-center rounded-full bg-[oklch(0.2_0.03_250/0.5)] ring-2 ring-white/30 backdrop-blur-md transition-opacity duration-200 select-none ${active ? "opacity-100" : "opacity-70"}`}
      style={{ width: BASE, height: BASE }}
    >
      <div
        ref={knob}
        className="rounded-full bg-[oklch(0.78_0.01_250)] shadow-[0_4px_14px_-4px_rgb(10_20_40/0.6)] ring-1 ring-white/50"
        style={{ width: KNOB, height: KNOB }}
      />
    </div>
  )
}
