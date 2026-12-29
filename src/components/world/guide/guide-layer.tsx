"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { angleDelta, damp, reach, type Vec2 } from "@/lib/walk"
import { placeName, type Place } from "@/lib/world"
import { LABEL_HEIGHT } from "../blockers"
import { sea, viewPos } from "../boat/sail-store"
import { TOP_SPEED } from "../boat/boat"
import { waterAt } from "../boat/sea"
import { busy, chart, NAMES } from "../chart/chart-store"
import { ISLES } from "../chart/isles"
import { deck } from "../deck/deck-state"
import { PALETTE } from "../palette"
import { worldStore } from "../store"
import { heightAt, SEA_LEVEL, type Pad } from "../terrain"
import { calm } from "../travel/travel-store"
import { bearing, inView, MOST, NAMED, pick, seats, strength, type Mark } from "./guide"
import { follow, guide, setGuide, setSeaGuide } from "./guide-store"
import { guideEls } from "./guide-tags"

/** Colours of the islands on the ring, in the glass and nowhere else. */
export const ISLE_COLOURS: Record<string, string> = { home: "#ffb02e", phone: "#7a5cf0", arcade: "#ff5d8f", commits: "#22b573" }

/** Radius of the ring: round your feet, round the hull, round the open deck. */
const RING = { foot: 2.1, boat: 3.9, deck: 5.1 } as const
const SIZE = { foot: 0.62, sea: 0.95 } as const
/** Seats on the ring are at least this far apart. */
const APART = 0.42
/** How quickly an arrow comes and goes, per second. */
const FADE = 6
const MAX_FRAME = 1 / 10
const NO_STICK = { left: 1e6, right: 1e6, top: 1e6, bottom: 1e6 }

type Seat = { mark: Mark | null; seen: number; inside: boolean; show: number; angle: number }

/** The ring of arrows. Mount it after whatever moves the camera. `places` and `pads` are the home island's own. */
export function GuideLayer({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const { geometry, alpha } = useMemo(() => {
    const geometry = arrowGeometry()
    const alpha = new THREE.InstancedBufferAttribute(new Float32Array(MOST + 1), 1)
    alpha.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute("aShow", alpha)
    return { geometry, alpha }
  }, [])
  const material = useMemo(() => arrowMaterial(), [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material]
  )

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

  const state = useRef({ seats: new Map<string, Seat>(), t: 0, looked: -9, stick: NO_STICK as Pick<DOMRect, "left" | "right" | "top" | "bottom"> })
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3(), c: new THREE.Color() }), [])

  const still = useMemo(() => calm(), [])

  useFrame(({ camera, size }, delta) => {
    const im = mesh.current
    if (!im) return
    const dt = Math.min(delta, MAX_FRAME)
    const s = state.current
    s.t += dt
    const here = viewPos()
    const snap = worldStore.get()
    follow(here, sea.aboard, chart.course?.to ?? null, busy() || !!snap.open || !!snap.part || !snap.landed || (deck.doing !== null && deck.doing !== "rod"))
    const { list, goal, quiet } = guide
    const cam = camera as THREE.PerspectiveCamera
    const across = Math.tan(((cam.fov / 2) * Math.PI) / 180) * cam.aspect

    // The nearest few, and whoever is still fading out.
    const now = list ? pick(list.marks, here, goal) : []
    const nearest = now[0]?.away ?? 1
    for (const { mark } of now) if (!s.seats.has(mark.id)) s.seats.set(mark.id, { mark, seen: 0, inside: false, show: 0, angle: bearing(here, mark.at) })
    const live = [...s.seats.entries()].map(([id, seat]) => {
      const hit = now.find((n) => n.mark.id === id)
      if (hit) seat.mark = hit.mark
      const mark = seat.mark as Mark
      const away = Math.hypot(mark.at[0] - here[0], mark.at[1] - here[1])
      const up = sea.aboard ? SEA_LEVEL : Math.max(SEA_LEVEL, heightAt(mark.at[0], mark.at[1], pads))
      tmp.v.set(mark.at[0], up + mark.up * 0.4, mark.at[1]).project(camera)
      const half = away > 1 ? Math.min(0.5, (mark.near * 0.4) / away / across) : 0.5
      seat.inside = inView({ x: tmp.v.x, y: tmp.v.y, ahead: tmp.v.z < 1 }, half, seat.inside)
      seat.seen += ((seat.inside ? 1 : 0) - seat.seen) * damp(FADE, dt)
      const there = away < mark.near
      seat.show += ((hit && !quiet && !there ? strength(away, nearest) : 0) - seat.show) * damp(FADE, dt)
      if (id === goal && hit && !quiet && !there) seat.show = Math.max(seat.show, 0.95 * seat.show + 0.05)
      return { id, seat, mark, away, up }
    })
    for (const l of live) if (!now.some((n) => n.mark.id === l.id) && l.seat.show < 0.01) s.seats.delete(l.id)

    const ring = sea.aboard ? RING.boat + (RING.deck - RING.boat) * deck.open : RING.foot
    const big = sea.aboard ? SIZE.sea : SIZE.foot
    const placed = seats(live.map((l) => bearing(here, l.mark.at)), APART)
    // Where you stand on the screen, and the stick your thumb is on.
    tmp.v.set(here[0], sea.aboard ? SEA_LEVEL + 0.5 : Math.max(SEA_LEVEL, heightAt(here[0], here[1], pads)) + 0.2, here[1]).project(camera)
    const you = { x: (tmp.v.x * 0.5 + 0.5) * size.width, y: (-tmp.v.y * 0.5 + 0.5) * size.height }
    if (s.t - s.looked > 1) {
      s.looked = s.t
      s.stick = document.querySelector("[data-side]")?.getBoundingClientRect() ?? NO_STICK
    }
    const { stick } = s
    let named = 0
    let drawn = 0
    const boxes: [x: number, y: number][] = []
    live
      .map((l, i) => ({ ...l, seatAt: placed[i] }))
      .sort((a, b) => a.away - b.away)
      .forEach(({ id, seat, mark, away, up, seatAt }) => {
        // Glide to a new seat instead of jumping when somebody else sits down.
        seat.angle += angleDelta(seat.angle, seatAt) * damp(9, dt)
        const off = seat.show * (1 - seat.seen)
        const headed = id === goal
        const nudge = still ? 0 : Math.sin(s.t * (headed ? 5 : 2.4) - away * 0.05) * (headed ? 0.22 : 0.07) * big
        const r = ring + nudge + (1 - Math.min(1, seat.show * 3)) * 0.8
        const x = here[0] + Math.sin(seat.angle) * r
        const z = here[1] + Math.cos(seat.angle) * r
        const y = sea.aboard ? SEA_LEVEL + waterAt(x, z, sea.water) * (1 - deck.open) + 0.45 : Math.max(SEA_LEVEL, heightAt(x, z, pads)) + 0.22
        if (off > 0.01 && drawn <= MOST) {
          tmp.o.position.set(x, y, z)
          // Nose a little down and tail up, so even a low camera sees its top.
          tmp.o.rotation.set(0.24, bearing(here, mark.at), 0, "YXZ")
          tmp.o.scale.setScalar(big * (0.72 + 0.4 * Math.min(1, headed ? 1 : seat.show)))
          tmp.o.updateMatrix()
          im.setMatrixAt(drawn, tmp.o.matrix)
          im.setColorAt(drawn, tmp.c.set(mark.color))
          alpha.setX(drawn, Math.min(1, headed ? off * 1.6 : off))
          drawn++
        }

        const el = guideEls.get(id)
        if (!el) return
        const over = seat.seen > 0.5
        // One name for both: beside the arrow, or over the place itself once you can see it.
        const wants = over ? !mark.named : named < NAMED || headed
        if (wants && !over && seat.show > 0.05) named++
        if (over) tmp.v.set(mark.at[0], up + mark.up, mark.at[1])
        else tmp.v.set(x, y, z)
        tmp.v.project(camera)
        const w = el.offsetWidth / 2 + 8
        let px = (tmp.v.x * 0.5 + 0.5) * size.width
        let py = (-tmp.v.y * 0.5 + 0.5) * size.height
        if (!over) {
          // On the far side of its arrow from you, so it covers neither.
          const [dx, dy] = [px - you.x, py - you.y]
          const d = Math.hypot(dx, dy) || 1
          px += (dx / d) * (w * 0.55 + 14)
          py += (dy / d) * 34
          // Never under the thumb on the stick.
          if (px + w > stick.left && px - w < stick.right && py + 14 > stick.top && py < stick.bottom) py = py < (stick.top + stick.bottom) / 2 ? stick.top - 18 : stick.bottom + 18
        }
        px = Math.min(size.width - w, Math.max(w, px))
        py = Math.min(size.height - 90, Math.max(over ? (size.height < 500 ? 64 : 178) : 60, py))
        // Whoever is nearer keeps the spot.
        const clash = boxes.some(([bx, by]) => Math.abs(bx - px) < w * 1.7 && Math.abs(by - py) < 30)
        const show = wants && !clash && tmp.v.z < 1 ? Math.min(1, seat.show * 1.7) * Math.abs(seat.seen * 2 - 1) : 0
        if (show > 0.05) boxes.push([px, py])
        el.style.opacity = show.toFixed(2)
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`
        const left = el.lastElementChild as HTMLElement | null
        if (left && list?.pace) {
          const text = `${Math.max(1, Math.round((away - mark.near * 0.7) / list.pace))} s`
          if (left.textContent !== text) left.textContent = text
        }
      })
    // Names of places that are on no list any more.
    guideEls.forEach((el, id) => {
      if (!s.seats.has(id)) el.style.opacity = "0"
    })
    im.count = drawn
    im.visible = drawn > 0
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    alpha.needsUpdate = true
  })

  return <instancedMesh ref={mesh} args={[geometry, material, MOST + 1]} frustumCulled={false} visible={false} renderOrder={3} />
}

/** Seen from anywhere it is the same folded dart: a white rim, and a face with a crease down the middle. It points along +z. */
function arrowGeometry() {
  const pos: number[] = []
  const ink: number[] = []
  const wing = (k: number, lift: number, side: number, shade: number) => {
    const nose: [number, number, number] = [0, 0.1 + lift, 0.95 * k + (k - 1) * 0.1]
    const notch: [number, number, number] = [0, 0.2 + lift, -0.22 - (k - 1) * 0.35]
    const tip: [number, number, number] = [side * 0.66 * k, 0 + lift, -0.62 * k]
    const tri = side > 0 ? [nose, notch, tip] : [nose, tip, notch]
    pos.push(...tri.flat())
    ink.push(shade, shade, shade)
  }
  for (const side of [1, -1]) {
    wing(1.24, 0, side, 0)
    wing(1, 0.02, side, side > 0 ? 1 : 0.86)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("aInk", new THREE.Float32BufferAttribute(ink, 1))
  return g
}

function arrowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aInk;
      attribute float aShow;
      varying vec3 vCol;
      varying float vShow;
      void main() {
        vCol = aInk > 0.0 ? instanceColor * aInk : vec3(1.0);
        vShow = aShow;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      varying float vShow;
      void main() {
        gl_FragColor = vec4(vCol, vShow);
        #include <colorspace_fragment>
      }
    `,
  })
}
