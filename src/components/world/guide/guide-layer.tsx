"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { damp, reach, type Vec2 } from "@/lib/walk"
import { placeName, type Place } from "@/lib/world"
import { LABEL_HEIGHT } from "../blockers"
import { sea, viewPos } from "../boat/sail-store"
import { TOP_SPEED } from "../boat/boat"
import { busy, chart, NAMES } from "../chart/chart-store"
import { ISLES } from "../chart/isles"
import { deck } from "../deck/deck-state"
import { PALETTE } from "../palette"
import { world, worldStore } from "../store"
import { heightAt, SEA_LEVEL, type Pad } from "../terrain"
import { calm } from "../travel/travel-store"
import { edgeOf, inGlass, inView, NAMED, pick, spread, strength, type Mark } from "./guide"
import { follow, guide, recallGuide, setGuide, setSeaGuide } from "./guide-store"
import { guideEls } from "./guide-tags"

/** Colours of the islands on the arrows, in the glass and nowhere else. */
const ISLE_COLOURS: Record<string, string> = { home: "#ffb02e", phone: "#7a5cf0", arcade: "#ff5d8f", commits: "#22b573" }

/** Half an arrow and a little air, from the side of the screen; and the start of its name, further in. */
const INSET = 26
const NAME_AT = 48
/** Arrows on one side are at least this far apart. */
const APART = 46
/** How quickly an arrow comes and goes, and how quickly it slides along the edge, per second. */
const FADE = 6
const SLIDE = 9
const MAX_FRAME = 1 / 10
/** The strip along each side that arrows and names need for themselves. */
const STRIP = 90

type Seat = { mark: Mark; seen: number; inside: boolean; show: number; side: -1 | 1 | 0; y: number | null }

/** Points the way to places, by moving what `GuideTags` drew. Mount it after whatever moves the camera. `places` and `pads` are the home island's own. */
export function GuideLayer({ places, pads }: { places: Place[]; pads: Pad[] }) {
  useEffect(recallGuide, [])

  useEffect(() => {
    setSeaGuide({
      marks: [
        {
          id: "home",
          name: NAMES.home,
          color: ISLE_COLOURS.home,
          // Whatever coast the main island has by then.
          get at(): Vec2 {
            const [c] = sea.water.coasts
            return c ? [c.x, c.z] : [0, 0]
          },
          up: 15,
          near: 34,
        },
        ...ISLES.map((i) => ({ id: i.id, name: i.name, color: ISLE_COLOURS[i.id], at: [i.x, i.z] as Vec2, up: 17, near: 34 })),
      ],
      pace: TOP_SPEED * 0.92,
      range: 170,
    })
    const boat: Mark = {
      id: "boat",
      name: "Your boat",
      color: PALETTE.accent,
      // The very numbers the boat sails by, so the arrow never points to where it was.
      get at(): Vec2 {
        return [sea.boat.x, sea.boat.z]
      },
      up: 4.6,
      near: 5,
    }
    return setGuide("home", {
      marks: [
        ...places.map((p): Mark => ({ id: p.id, name: placeName(p), color: p.accent, at: p.position, up: LABEL_HEIGHT[p.landmark], near: reach(p.landmark) + 1, named: true })),
        boat,
      ],
      range: 34,
      land: { at: [0, 0], reach: 24 },
    })
  }, [places])

  const state = useRef({ seats: new Map<string, Seat>(), t: 0, looked: -9, room: null as Room | null })
  const v = useMemo(() => new THREE.Vector3(), [])
  const still = useMemo(() => calm(), [])

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, MAX_FRAME)
    const s = state.current
    s.t += dt
    const here = viewPos()
    const snap = worldStore.get()
    follow(here, sea.aboard, chart.course?.to ?? null, busy() || !!snap.open || !!snap.part || !snap.landed || (deck.doing !== null && deck.doing !== "rod"))
    const { list, goal } = guide
    const quiet = guide.quiet || !guide.on
    const cam = camera as THREE.PerspectiveCamera
    const across = Math.tan(((cam.fov / 2) * Math.PI) / 180) * cam.aspect
    // The buttons come and go, but not many times a second.
    if (!s.room || s.t - s.looked > 0.5) {
      s.looked = s.t
      s.room = roomFor(size.width, size.height)
    }
    const { room } = s

    // The nearest few, and whoever is still fading out.
    const now = list ? pick(list.marks, here, goal) : []
    const nearest = now[0]?.away ?? 1
    for (const { mark } of now) if (!s.seats.has(mark.id)) s.seats.set(mark.id, { mark, seen: 0, inside: false, show: 0, side: 0, y: null })
    const live = [...s.seats.entries()].map(([id, seat]) => {
      const hit = now.find((n) => n.mark.id === id)
      if (hit) seat.mark = hit.mark
      const { mark } = seat
      const away = Math.hypot(mark.at[0] - here[0], mark.at[1] - here[1])
      const up = sea.aboard ? SEA_LEVEL : Math.max(SEA_LEVEL, heightAt(mark.at[0], mark.at[1], pads))
      v.set(mark.at[0], up + mark.up * 0.4, mark.at[1]).project(camera)
      const half = away > 1 ? Math.min(0.5, (mark.near * 0.4) / away / across) : 0.5
      seat.inside = inView({ x: v.x, y: v.y, ahead: v.z < 1 }, half, seat.inside)
      seat.seen += ((seat.inside ? 1 : 0) - seat.seen) * damp(FADE, dt)
      const wanted = hit && !quiet && away >= mark.near
      seat.show += ((wanted ? (id === goal ? 1 : strength(away, nearest)) : 0) - seat.show) * damp(FADE, dt)
      const edge = edgeOf(inGlass(here, mark.at, world.view.yaw, 1).turn, Math.atan(across), seat.side)
      if (edge.side !== seat.side) {
        // Round your back to the other side: it goes out here and comes up there.
        if (seat.side) seat.show = 0
        seat.side = edge.side
        seat.y = null
      }
      const { top, bottom } = room[edge.side]
      // Never straight up or down: an arrow at the side always points out of the picture as well.
      return { id, seat, mark, away, up, turn: edge.side * (0.8 + edge.down * 1.9), want: top + (bottom - top) * edge.down }
    })
    for (const { id, seat } of live)
      if (seat.show < 0.01 && !now.some((n) => n.mark.id === id)) {
        s.seats.delete(id)
        const tag = guideEls.get(id)
        if (tag) tag.arrow.style.opacity = tag.name.style.opacity = "0"
      }
    for (const side of [-1, 1] as const) {
      const row = live.filter(({ seat }) => seat.side === side && seat.seen < 0.95)
      const { top, bottom } = room[side]
      const ys = spread(row.map((l) => l.want), APART, top, bottom)
      row.forEach(({ seat }, i) => (seat.y = seat.y === null ? ys[i] : seat.y + (ys[i] - seat.y) * damp(SLIDE, dt)))
    }

    let named = 0
    const boxes: [x: number, y: number][] = []
    live
      .sort((a, b) => a.away - b.away)
      .forEach(({ id, seat, mark, away, up, turn }) => {
        const tag = guideEls.get(id)
        if (!tag) return
        const headed = id === goal
        const off = seat.show * (1 - seat.seen)
        // A small push outward, stronger for where you're headed.
        const nudge = still ? 0 : (1 + Math.sin(s.t * (headed ? 6 : 2.6))) * (headed ? 3 : 1)
        const y = seat.y ?? size.height / 2
        const inset = seat.side ? room[seat.side].inset : 0
        const edge = seat.side < 0 ? inset + INSET - nudge : size.width - inset - INSET + nudge
        tag.arrow.style.opacity = Math.min(1, off).toFixed(2)
        tag.arrow.style.transform = `translate3d(${edge.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${turn.toFixed(3)}rad) scale(${(headed ? 1.12 : 0.74 + 0.26 * seat.show).toFixed(2)})`

        const over = seat.seen > 0.5
        // One name for both: beside the arrow, or over the place itself once you can see it.
        const wants = over ? !mark.named : named < NAMED || headed
        if (wants && !over && seat.show > 0.05) named++
        const wide = tag.name.offsetWidth
        let [px, py] = [seat.side < 0 ? inset + NAME_AT + wide / 2 : size.width - inset - NAME_AT - wide / 2, y]
        if (over) {
          v.set(mark.at[0], up + mark.up, mark.at[1]).project(camera)
          const w = wide / 2 + 8
          px = Math.min(size.width - w, Math.max(w, (v.x * 0.5 + 0.5) * size.width))
          py = Math.min(size.height - 90, Math.max(size.height < 500 ? 64 : 178, (-v.y * 0.5 + 0.5) * size.height))
        }
        // Whoever is nearer keeps the spot.
        const clash = boxes.some(([bx, by]) => Math.abs(bx - px) < wide * 0.95 && Math.abs(by - py) < 30)
        const show = wants && !clash ? Math.min(1, seat.show * 1.7) * Math.abs(seat.seen * 2 - 1) : 0
        if (show > 0.05) boxes.push([px, py])
        tag.name.style.opacity = show.toFixed(2)
        tag.name.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`
        if (tag.left && list?.pace) {
          const text = `${Math.max(1, Math.round((away - mark.near * 0.7) / list.pace))} s`
          if (tag.left.textContent !== text) tag.left.textContent = text
        }
      })
  })
  return null
}

type Room = Record<-1 | 1, { top: number; bottom: number; /** How far in from the side of the screen. */ inset: number }>

/**
 * How far up and down each side arrows may go: between the buttons at the top and the thumbs at the foot.
 * The joystick is found by its `data-side`, everything else that must stay clear by `data-keep-clear`.
 */
function roomFor(width: number, height: number): Room {
  const boxes = [...document.querySelectorAll("[data-side], [data-keep-clear]")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height)
  const strip = (side: -1 | 1) => {
    const all = { top: 84, bottom: height - 84, inset: 0 }
    const room = { ...all }
    let inset = 0
    for (const r of boxes) {
      if (side < 0 ? r.left > STRIP : r.right < width - STRIP) continue
      inset = Math.max(inset, side < 0 ? r.right : width - r.left)
      if ((r.top + r.bottom) / 2 < height * 0.45) room.top = Math.max(room.top, r.bottom + 28)
      else room.bottom = Math.min(room.bottom, r.top - 28)
    }
    // A phone on its side has no room between the two. Then the arrows stand in front of both.
    return room.bottom - room.top < APART * 2 ? { ...all, inset } : room
  }
  return { [-1]: strip(-1), 1: strip(1) } as Room
}
