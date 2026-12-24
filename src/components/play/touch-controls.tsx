"use client"

import { useEffect, useRef, useState, type RefObject } from "react"
import { ArrowLeftRight } from "lucide-react"

import { dragGround, grabGround, type Grab } from "@/lib/camera"
import { readStick, STICK_RANGE } from "@/lib/joystick"
import { otherSide, type StickSide } from "@/lib/stick-side"
import { createTouchGestures, type Gesture } from "@/lib/touch-gestures"
import { clampZoom } from "@/lib/walk"
import { world } from "@/components/world/store"

const KNOB = 48
const BASE = (STICK_RANGE + KNOB / 4) * 2
/** Touches this many px outside the stick still grab it, so a thumb landing blind doesn't turn the camera. */
const CATCH = 20

/**
 * Two-handed touch controls (spec 17): one thumb on the joystick moves, and the
 * other hand, anywhere else on the world, turns the camera. Two fingers off the
 * stick zoom. touch-gestures.ts decides which finger does what; this feeds it
 * pointer events and writes the answers to the world store. Mice are left alone.
 */
export function TouchControls({
  surface,
  stick,
  side,
  onFlip,
}: {
  surface: RefObject<HTMLElement | null>
  /** Show the joystick. Turning and pinching work either way. */
  stick: boolean
  side: StickSide
  onFlip: () => void
}) {
  const [gestures] = useState(createTouchGestures)
  const [steering, setSteering] = useState(false)
  const zone = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The stick's centre, measured as a thumb lands on it: it can't move while it's held.
    let centre = { x: 0, y: 0 }

    /** The bit of island a finger is dragging. */
    let held: Grab | null = null

    const apply = (g: Gesture | null, e: PointerEvent) => {
      if (!g) return
      if (g.kind === "steer") {
        const r = readStick(g.x - centre.x, g.y - centre.y)
        if (knob.current) knob.current.style.transform = `translate(${r.knob[0]}px, ${r.knob[1]}px)`
        world.stick.dir = r.dir
        world.stick.speed = r.speed
        return
      }
      world.dragAt = performance.now()
      if (g.kind === "pinch") {
        held = null
        world.zoom = clampZoom(world.zoom * g.scale)
        return
      }
      const r = surface.current?.getBoundingClientRect()
      if (!r) return
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      held ??= grabGround(x - g.dx, y - g.dy, world.view, world.lens, { width: r.width, height: r.height })
      held = dragGround(held, x, y)
      world.view = held.view
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return
      const target = e.target as Node | null
      if (zone.current?.contains(target)) {
        const r = zone.current.getBoundingClientRect()
        const landed = gestures.down(e.pointerId, e.clientX, e.clientY, "stick")
        if (landed) {
          centre = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          setSteering(true)
          apply(landed, e)
        }
        // No long-press menu or synthetic click from a thumb on the stick.
        e.preventDefault()
      } else if (surface.current?.contains(target)) {
        held = null
        apply(gestures.down(e.pointerId, e.clientX, e.clientY, "world"), e)
      }
    }
    const move = (e: PointerEvent) => apply(gestures.move(e.pointerId, e.clientX, e.clientY), e)
    const up = (e: PointerEvent) => {
      const lifted = gestures.up(e.pointerId)
      if (lifted?.was === "steer") {
        letGoOfStick(knob.current)
        setSteering(false)
      } else if (lifted) held = null
      // Set here, before the world sees the same event: a finger that turned the view is never a tap,
      // and one that held still always is, however soon after a drag it comes.
      if (lifted?.was === "drag") world.dragAt = performance.now()
      if (lifted?.was === "tap") world.dragAt = -Infinity
    }
    // A finger lifted while the page was away is never reported, so assume they all were.
    const away = () => {
      gestures.reset()
      held = null
      letGoOfStick(knob.current)
      setSteering(false)
    }

    const capture = { capture: true }
    document.addEventListener("pointerdown", down, { capture: true, passive: false })
    document.addEventListener("pointermove", move, { capture: true, passive: true })
    document.addEventListener("pointerup", up, capture)
    document.addEventListener("pointercancel", up, capture)
    document.addEventListener("visibilitychange", away)
    window.addEventListener("blur", away)
    return () => {
      document.removeEventListener("pointerdown", down, capture)
      document.removeEventListener("pointermove", move, capture)
      document.removeEventListener("pointerup", up, capture)
      document.removeEventListener("pointercancel", up, capture)
      document.removeEventListener("visibilitychange", away)
      window.removeEventListener("blur", away)
    }
  }, [gestures, surface])

  // Hiding the stick (a card opens) or moving it lets go of it.
  useEffect(
    () => () => {
      gestures.releaseStick()
      letGoOfStick(null)
      setSteering(false)
    },
    [gestures, stick, side]
  )

  if (!stick) return null
  return (
    <>
      <div
        key={side}
        ref={zone}
        aria-hidden
        data-side={side}
        className={`absolute bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.25rem)] z-30 grid touch-none place-items-center rounded-full duration-200 select-none [-webkit-touch-callout:none] animate-in fade-in-0 zoom-in-90 short:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.5rem)] ${side === "right" ? "right-[env(safe-area-inset-right)]" : "left-[env(safe-area-inset-left)]"}`}
        style={{ width: BASE + CATCH * 2, height: BASE + CATCH * 2 }}
      >
        <div
          data-testid="touch-stick"
          data-active={steering}
          className={`grid place-items-center rounded-full bg-[oklch(0.2_0.03_250/0.5)] ring-2 ring-white/30 backdrop-blur-md transition-opacity duration-200 ${steering ? "opacity-100" : "opacity-70"}`}
          style={{ width: BASE, height: BASE }}
        >
          <div
            ref={knob}
            className="rounded-full bg-[oklch(0.78_0.01_250)] shadow-[0_4px_14px_-4px_rgb(10_20_40/0.6)] ring-1 ring-white/50"
            style={{ width: KNOB, height: KNOB }}
          />
        </div>
      </div>
      {/* By the minimap, out of reach of both thumbs, so nobody flips the stick by accident. */}
      <button
        type="button"
        onClick={onFlip}
        aria-label={`Move the joystick to the ${otherSide(side)}`}
        className="absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+3.75rem)] right-[6.75rem] z-40 sm:right-36 short:sm:right-[7.5rem] grid size-11 place-items-center rounded-full bg-white/90 text-[oklch(0.35_0.05_250)] shadow-[0_8px_22px_-12px_rgb(20_40_80/0.55)] ring-1 ring-black/5 backdrop-blur-xl active:scale-95"
      >
        <ArrowLeftRight className="size-5" />
      </button>
    </>
  )
}

function letGoOfStick(knob: HTMLElement | null) {
  world.stick.dir = [0, 0]
  world.stick.speed = 0
  if (knob) knob.style.transform = ""
}
