"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { FOLK_IDS, type FolkId } from "@/content/folk"
import { BALL_RADIUS } from "@/lib/ball"
import {
  ballHit,
  FOLK_RADIUS,
  newBother,
  newMags,
  newOtto,
  newPim,
  newStare,
  newVisitor,
  newWatch,
  ottoToday,
  ranPast,
  STAIR_RUN,
  stare,
  STARE,
  stepMags,
  stepOtto,
  stepPim,
  TALK_LEAVE,
  TALK_REACH,
  watch,
  type Lens,
  type PimSees,
} from "@/lib/folk"
import { phaseAt } from "@/lib/sky-time"
import { bubbleSpot, clearOf } from "@/lib/talk"
import { timeOfDay } from "@/lib/time-of-day"
import { angleDelta, damp, dist, type Obstacle, type Vec2 } from "@/lib/walk"
import { buildPlaces } from "@/lib/world"
import { footprints } from "../blockers"
import { paintedPlastic } from "../parts/toy-kit"
import { skyLights } from "../sky/live"
import { now, tapAllowed, walkToPoint, world, worldStore } from "../store"
import { magsPuppet, ottoPuppet, pimPuppet } from "./models"
import { poseMags, poseOtto, posePim } from "./poses"
import { screen } from "./screen"
import { folkSolid } from "./solid"
import { forget, news, noticed, talkStore, talkTick, talkTo } from "./talk-store"

/** Sizes next to the explorer, and how high over their feet the words start. */
const SIZE: Record<FolkId, number> = { pim: 0.9, mags: 0.8, otto: 0.85 }
const HEAD: Record<FolkId, number> = { pim: 2.05, mags: 2.5, otto: 2.1 }
/** Past this far from the lens nobody can make them out, so they aren't drawn. */
const TOO_FAR = 60
/** Dots show from this close, and are looked at again this often, in seconds. */
const DOTS_WITHIN = 17
const DOTS_EVERY = 0.4
/** No frames for this long, in ms: another tab, or a game in front. The island had stopped, and they noticed. */
const AWAY = 8000

export type Spots = Record<FolkId, Vec2> & {
  /** Which way Otto climbs, as a heading. */
  ottoFaces?: number
}

/**
 * Pim, Mags and Otto (spec 41, stage 5): two draws each, one of them the shadow. What they do is in
 * lib/folk.ts, what they say in content/folk.ts, and when in lib/talk.ts. They read the world and never write to it.
 */
export function Folk({ ground, spots, shade }: { ground: (x: number, z: number) => number; spots: Spots; shade: (turn: number) => Vec2 }) {
  const puppets = useMemo(() => ({ pim: pimPuppet(), mags: magsPuppet(), otto: ottoPuppet() }), [])
  const material = useMemo(() => paintedPlastic(), [])
  useEffect(
    () => () => {
      FOLK_IDS.forEach((id) => puppets[id].geometry.dispose())
      material.dispose()
    },
    [puppets, material]
  )
  const meshes = useRef({} as Record<FolkId, THREE.Mesh>)
  // Leaving the island is leaving the conversation.
  useEffect(() => forget, [])

  const s = useRef<ReturnType<typeof begin> | null>(null)
  const places = useMemo(() => footprints(buildPlaces()), [])

  useFrame(({ camera, size }, delta) => {
    const mesh = meshes.current
    if (!FOLK_IDS.every((id) => mesh[id])) return
    const me = (s.current ??= begin(spots))
    const dt = Math.min(delta, 1 / 12)
    const { visitor, at, sees, bother } = me
    if (dt <= 0) return
    visitor.pos[0] = world.pos[0]
    visitor.pos[1] = world.pos[1]
    visitor.speed = world.speed
    visitor.height = world.height
    const landed = worldStore.get().landed
    const turn = timeOfDay.get()
    const talk = talkStore.get()

    const time = now()
    if (landed && time - me.lastFrame > AWAY) noticed("came-back")
    me.lastFrame = time
    if (landed) {
      me.scene.wet = world.wet
      me.scene.squash = world.ball?.squash ?? 0
      me.scene.turn = turn
      me.scene.byHand = timeOfDay.byHand()
      const saw = watch(me.watch, me.scene, dt)
      if (saw) noticed(saw)
    }
    const hit = me.hit
    for (const id of FOLK_IDS) {
      const [x, z] = at[id]
      hit[id] = landed && ballHit(bother[id], at[id], FOLK_RADIUS[id], world.ball, BALL_RADIUS, ground(x, z), dt)
      if (hit[id]) noticed("ball-hit-me", id)
      if (landed && ranPast(bother[id], at[id], visitor, dt)) noticed("ran-past", id)
      // The jaw, the claw and the head go while there is something being said.
      const speaking = talk.who === id && me.sinceLine < 1.5
      me.mouth[id] += ((speaking ? 1 : 0) - me.mouth[id]) * damp(12, dt)
    }
    me.sinceLine = talk.parts === me.parts ? me.sinceLine + dt : 0
    me.parts = talk.parts

    // Is anybody still there? `seen` is from the frame before, which is near enough.
    const { open, covered, part } = worldStore.get()
    const quiet = landed && visitor.speed < 0.1 && visitor.height < 0.05 && !talk.who && !open && !covered && !part && !(hit.pim || hit.mags || hit.otto)
    if (stare(me.stare, quiet, me.seen, dt)) noticed("stared")
    me.seen = false
    const all = me.stare.at >= 0 && me.stare.at < STARE
    sees.lens = all ? toLens(me.lens.pim, mesh.pim, "pim", me.pim.heading, camera) : null
    me.magsSees.lens = all ? toLens(me.lens.mags, mesh.mags, "mags", me.mags.heading, camera) : null
    me.ottoSees.lens = me.stare.at >= 0 ? toLens(me.lens.otto, mesh.otto, "otto", me.ottoSees.heading, camera) : null

    // The scenery is replaced whole when the island is built again.
    if (me.props !== world.props) {
      me.props = world.props
      sees.obstacles = places.concat(world.props, folkSolid[1], folkSolid[2])
    }
    const { offset } = skyLights.key
    const flat = Math.hypot(offset.x, offset.z)
    me.shadow[0] = -offset.x / (flat || 1)
    me.shadow[1] = -offset.z / (flat || 1)
    sees.shadow = flat > 0.1 && phaseAt(turn) !== "night" ? me.shadow : null
    sees.shade = shade(turn)
    sees.hit = hit.pim
    sees.talking = talk.who === "pim"
    stepPim(me.pim, sees, dt)

    me.magsSees.talking = talk.who === "mags"
    me.magsSees.finished = !talk.more && me.sinceLine > 1.2
    stepMags(me.mags, me.magsSees, dt)

    me.today = ottoToday(me.clock)
    me.clockT += dt
    if (me.clockT > 1) {
      me.clockT = 0
      me.clock.setTime(Date.now())
    }
    const along = (me.today - 0.5) * STAIR_RUN
    at.otto[0] = spots.otto[0] + Math.sin(me.ottoSees.heading) * along
    at.otto[1] = spots.otto[1] + Math.cos(me.ottoSees.heading) * along
    me.ottoSees.hit = hit.otto
    stepOtto(me.otto, me.ottoSees, dt)

    let near: FolkId | null = null
    let closest = TALK_REACH
    FOLK_IDS.forEach((id, i) => {
      const [x, z] = at[id]
      folkSolid[i].position[0] = x
      folkSolid[i].position[1] = z
      const away = dist(at[id], visitor.pos)
      if (landed && away < closest) {
        closest = away
        near = id
      }
      mesh[id].position.set(x, ground(x, z) + (id === "mags" ? me.mags.hop : 0), z)
      mesh[id].visible = camera.position.distanceTo(mesh[id].position) < TOO_FAR
    })
    mesh.pim.rotation.y = me.pim.heading
    mesh.mags.rotation.y = me.mags.heading
    mesh.otto.rotation.y = me.ottoSees.heading
    if (mesh.pim.visible) posePim(puppets.pim, me.pim, me.mouth.pim)
    if (mesh.mags.visible) poseMags(puppets.mags, me.mags, me.mouth.mags)
    if (mesh.otto.visible) poseOtto(puppets.otto, me.otto, me.mouth.otto, me.today)

    talkTick(near, !!talk.who && dist(at[talk.who], visitor.pos) < TALK_LEAVE)
    // Somebody was tapped from across the grass, and here we are.
    if (wish.id && near === wish.id) {
      talkTo(wish.id)
      wish.id = null
    } else if (!world.target) wish.id = null

    // The words. They hang over whoever is saying them, kept on the clear part of the screen.
    const who = talkStore.get().who
    if (who && screen.bubble) {
      const spot = onScreen(who, camera, size, mesh)
      const { offsetWidth: w, offsetHeight: h, style } = screen.bubble
      const { left, top, tail } = bubbleSpot(spot.x, spot.y, w, h, clearOf(size.width, size.height, screen.touch))
      style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
      style.setProperty("--tail", `${(tail ?? 0).toFixed(1)}px`)
      style.setProperty("--tail-shown", tail === null ? "0" : "1")
    }
    if (quiet) me.seen = FOLK_IDS.some((id) => dist(at[id], visitor.pos) < DOTS_WITHIN && onScreen(id, camera, size, mesh).ahead)
    me.dotsT += dt
    const look = me.dotsT > DOTS_EVERY
    if (look) me.dotsT = 0
    for (const id of FOLK_IDS) {
      const el = screen.dots.get(id)
      if (!el) continue
      if (look) me.bursting[id] = landed && !who && dist(at[id], visitor.pos) < DOTS_WITHIN && news(id)
      const spot = me.bursting[id] && !who ? onScreen(id, camera, size, mesh) : null
      const shown = !!spot && spot.ahead
      if (shown !== me.dotted[id]) el.style.opacity = (me.dotted[id] = shown) ? "1" : "0"
      if (shown) el.style.transform = `translate3d(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px, 0) translate(-50%, -100%)`
    }
  })

  const go = (id: FolkId) => (e: ThreeEvent<MouseEvent>) => {
    if (!tapAllowed()) return
    e.stopPropagation()
    if (talkStore.get().near === id) return talkTo(id)
    wish.id = id
    // Just this side of them.
    const { x, z } = meshes.current[id].position
    const stop = 1.7 / (dist(world.pos, [x, z]) || 1)
    walkToPoint([x + (world.pos[0] - x) * stop, z + (world.pos[1] - z) * stop])
  }
  return FOLK_IDS.map((id) => (
    <mesh
      key={id}
      ref={(mesh) => {
        if (mesh) meshes.current[id] = mesh
      }}
      name={`folk-${id}`}
      geometry={puppets[id].geometry}
      material={material}
      scale={SIZE[id]}
      castShadow
      receiveShadow
      // Small parts leave the shadow alone: it draws only the front of the list, where the big ones are.
      onBeforeShadow={() => puppets[id].geometry.setDrawRange(0, puppets[id].shadowCount)}
      onAfterShadow={() => puppets[id].geometry.setDrawRange(0, Infinity)}
      onClick={go(id)}
      // The ground would take the same tap as a walk.
      onPointerUp={(e: ThreeEvent<PointerEvent>) => e.stopPropagation()}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    />
  ))
}

/** Who a tap has sent the explorer over to. */
const wish = { id: null as FolkId | null }

const v = new THREE.Vector3()
const spot = { x: 0, y: 0, ahead: false }
function onScreen(id: FolkId, camera: THREE.Camera, { width, height }: { width: number; height: number }, mesh: Record<FolkId, THREE.Mesh>) {
  v.copy(mesh[id].position)
  v.y += HEAD[id]
  v.project(camera)
  spot.x = (v.x * 0.5 + 0.5) * width
  spot.y = (-v.y * 0.5 + 0.5) * height
  spot.ahead = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1
  return spot
}

/** How far round and up the camera is from where this one's head is. Written into `out`. */
function toLens(out: Lens, { position: p }: THREE.Mesh, id: FolkId, heading: number, { position: c }: THREE.Camera) {
  out.yaw = angleDelta(heading, Math.atan2(c.x - p.x, c.z - p.z))
  out.up = Math.atan2(c.y - p.y - HEAD[id] * 0.75, Math.hypot(c.x - p.x, c.z - p.z))
  return out
}

/** Everything that changes from frame to frame, made once. */
function begin(spots: Spots) {
  const visitor = newVisitor()
  const pim = newPim(spots.pim)
  const at: Record<FolkId, Vec2> = { pim: pim.pos, mags: [...spots.mags], otto: [...spots.otto] }
  const each = <T,>(make: () => T) => ({ pim: make(), mags: make(), otto: make() })
  return {
    visitor,
    pim,
    mags: newMags(),
    otto: newOtto(),
    at,
    watch: newWatch(),
    scene: { visitor, wet: 0, squash: 0, turn: timeOfDay.get(), byHand: false },
    bother: each(newBother),
    hit: each(() => false as boolean),
    mouth: each(() => 0),
    bursting: each(() => false as boolean),
    dotted: each(() => false as boolean),
    lastFrame: now(),
    stare: newStare(),
    lens: each((): Lens => ({ yaw: 0, up: 0 })),
    /** One of them is close and on the screen. */
    seen: false,
    shadow: [0, 0] as Vec2,
    sees: { visitor, shade: spots.pim, shadow: null, hit: false, talking: false, obstacles: [] } as PimSees,
    magsSees: { visitor, at: at.mags, talking: false, finished: false, lens: null as Lens | null },
    ottoSees: { visitor, at: at.otto, heading: spots.ottoFaces ?? 0.9, hit: false, lens: null as Lens | null },
    props: null as Obstacle[] | null,
    parts: null as readonly string[] | null,
    sinceLine: 9,
    dotsT: 0,
    clock: new Date(),
    clockT: 0,
    today: 0,
  }
}
