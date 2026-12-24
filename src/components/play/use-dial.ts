"use client"

import { useEffect, useRef } from "react"

import { angleAt, drag, grab, letGo, runOn, type Grip } from "@/lib/spin"
import { timeOfDay } from "@/lib/time-of-day"

/**
 * One hand on the time of day, for both clocks: take hold, turn, and let it run
 * on. A new hold, on either clock, stops whatever was still turning.
 */
let running = 0

function stop() {
  cancelAnimationFrame(running)
  running = 0
}

const seconds = () => performance.now() / 1000

function run(speed: number) {
  let last = seconds()
  const frame = () => {
    const now = seconds()
    // A tab that slept doesn't owe the wheel those minutes.
    const next = runOn(speed, Math.min(now - last, 0.1))
    last = now
    speed = next.speed
    timeOfDay.turnBy(next.step)
    running = speed ? requestAnimationFrame(frame) : 0
  }
  running = requestAnimationFrame(frame)
}

/** Where a clock is on the screen, in pixels. */
export type DialAt = { x: number; y: number; radius: number }

/**
 * Follow one pointer round a clock until it lifts. `where` is asked on every move,
 * because a clock in the world moves with the camera. `onEnd` hears whether the
 * wheel turned at all, or was only tapped.
 */
export function holdDial(e: { pointerId: number; clientX: number; clientY: number }, where: () => DialAt, onEnd?: (turned: boolean) => void) {
  stop()
  const angle = (x: number, y: number) => {
    const dial = where()
    return angleAt(x, y, dial.x, dial.y)
  }
  /** Near the hub a tiny move is a huge angle, so the wheel slips under the finger there instead of whirling. */
  const hold = (x: number, y: number) => {
    const dial = where()
    return Math.min(1, Math.hypot(x - dial.x, y - dial.y) / (dial.radius * HUB))
  }
  const grip: Grip = grab(angle(e.clientX, e.clientY))
  let travelled = 0
  const move = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId) return
    // Heard first, and by nobody else: this finger turns the day, not the camera.
    m.stopPropagation()
    travelled = Math.max(travelled, Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY))
    // A thumb resting on the rim trembles. Under a few pixels it is still a tap.
    if (travelled < TAP_PX) return void (grip.angle = angle(m.clientX, m.clientY))
    timeOfDay.turnBy(drag(grip, angle(m.clientX, m.clientY), seconds(), hold(m.clientX, m.clientY)))
  }
  const end = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId) return
    leave()
    const speed = letGo(grip, seconds())
    if (m.type === "pointerup" && speed && !matchMedia("(prefers-reduced-motion: reduce)").matches) run(speed)
    onEnd?.(travelled >= TAP_PX)
  }
  const leave = () => {
    window.removeEventListener("pointermove", move, true)
    window.removeEventListener("pointerup", end)
    window.removeEventListener("pointercancel", end)
  }
  window.addEventListener("pointermove", move, true)
  window.addEventListener("pointerup", end)
  window.addEventListener("pointercancel", end)
}

const TAP_PX = 5
/** The middle of the wheel, as a share of its radius. */
const HUB = 0.4

/** Turns per pixel of a mouse wheel: a notch is about half an hour. */
const SCROLL = 1 / 4800
const KEYS: Record<string, number> = { ArrowRight: 1 / 48, ArrowUp: 1 / 48, ArrowLeft: -1 / 48, ArrowDown: -1 / 48, PageUp: 1 / 8, PageDown: -1 / 8 }

/** Everything a clock on the page answers to: a finger or a mouse, the scroll wheel, and the arrow keys. */
export function useDial<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      stop()
      timeOfDay.turnBy((Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * SCROLL)
    }
    // By hand, because React listens for the wheel without the right to stop the page from scrolling.
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [])
  return {
    ref,
    onPointerDown: (e: React.PointerEvent<T>) => {
      if (e.button) return
      const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
      holdDial(e, () => ({ x: left + width / 2, y: top + height / 2, radius: width / 2 }))
    },
    // Clicking it doesn't take the keyboard away from the explorer. Tab still reaches it.
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent<T>) => {
      const step = KEYS[e.key]
      if (!step) return
      // The arrows walk the explorer everywhere else.
      e.preventDefault()
      e.stopPropagation()
      stop()
      timeOfDay.turnBy(step)
    },
  }
}
