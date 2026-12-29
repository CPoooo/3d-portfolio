"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import {
  angleDelta,
  approachSpeed,
  arrivalSpeed,
  damp,
  dist,
  idlePose,
  inputVector,
  isMoveKey,
  nearestPlace,
  reach,
  resolveCollisions,
  RUN,
  viewToGround,
  walkFrame,
  WALK_SPEED,
  type Vec2,
  type Walk,
} from "@/lib/walk"
import { nearlyOver, over, pressed, SPRING, SPRING_TIMED } from "@/lib/ball"
import { footing } from "@/lib/footing"
import { GLIDE_FROM, GLIDE_SPEED, glideFrame, glideTurn, windHome } from "@/lib/glide"
import { inland } from "@/lib/coast"
import { GRAVITY, jumpFrame } from "@/lib/jump"
import { findRoute } from "@/lib/route"
import { FAR, walkable, wayAcross } from "@/lib/wayfinder"
import type { Place } from "@/lib/world"
import { SPRINGS } from "@/content/sparks"
import { openDelay } from "@/lib/beats"
import { beatEvent, groundUnder, say } from "@/lib/sound"
import { againstCurrent, feetAt, OPEN_SEA, SWIM_FROM, swimHand, tide, waterPace, wetness } from "@/lib/water"
import { footprints } from "./blockers"
import { folkSolid } from "./folk/solid"
import { noticed } from "./folk/talk-store"
import { arrive, askToJump, now, openIfDue, world, worldStore } from "./store"
import { Glider } from "./glider"
import { landAt, landWeights, onNeedle, sandAt, streamAt, wayUp } from "./land"
import { PALETTE, SEA_LEVEL, type Pad } from "./terrain"
import { Wake } from "./wake"

const DROP_HEIGHT = 16
/** Seconds the opening shot has the island to itself. */
const DROP_AFTER = 0.5
const DUST = { pale: "#fff7ea", red: "#f1b98c", water: "#eafcff" }
const PUFFS = 18
/** Drops thrown up by a jump into the sea. */
const SPLASH_DROPS = 8
/** Wet enough for a splash and not a footprint. */
const WADING = 0.12
/** How close to the middle of a spring counts as standing on it. */
const SPRING_REACH = 1.15
/** The stream carries whoever stands in it along at this speed. */
const STREAM_PACE = 5.5
/** A walk to somewhere further than this is a run. */
const HURRY = 14
/** Seconds a walk leans on a cliff before it gives up. */
const LEANS = 0.6
/** A short walk looks for a way round at most this much longer than the straight one. */
const DETOUR = 16
/** How far round the explorer things are close enough to walk into. */
const CLOSE = 12
/** What has no height of its own reaches this far over the ground. */
const HOUSE_HIGH = 8

/**
 * The visitor's explorer: a small, faceless astronaut-ish figure, built from
 * primitives. Movement, collisions, arrival and the walk cycle all live here.
 */
export function Character({ places, pads, reduced }: { places: Place[]; pads: Pad[]; reduced: boolean }) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const footL = useRef<THREE.Group>(null)
  const footR = useRef<THREE.Group>(null)
  const handL = useRef<THREE.Group>(null)
  const handR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Mesh>(null)
  const armR = useRef<THREE.Mesh>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const marker = useRef<THREE.Mesh>(null)
  const puff = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const dust = useRef<THREE.InstancedMesh>(null)
  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), c: new THREE.Color(), shoulder: new THREE.Vector3(), reach: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), [])

  const state = useRef({
    y: reduced ? 0 : DROP_HEIGHT,
    vy: 0,
    waited: 0,
    landed: reduced,
    squash: 0,
    phase: 0,
    /** The walk to `target`, planned once when a tap sets it. */
    walk: { route: [], stuck: 0 } as Walk,
    target: null as Vec2 | null,
    puffT: reduced ? 1 : 0,
    /** Last direction of travel, so the explorer coasts to a stop instead of halting dead. */
    dir: [0, 1] as Vec2,
    idleT: 0,
    /** Stretch when setting off, squash when stopping (0..1, decaying). */
    stretch: 0,
    settle: 0,
    wasMoving: false,
    wave: 0,
    wasOpen: false,
    stepSide: 0,
    puffs: Array.from({ length: PUFFS }, () => ({ t: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0, up: 0.35, color: DUST.pale })),
    /** 0 on foot, 1 swimming, eased. */
    swim: 0,
    /** Seconds of waves gone by, for bobbing on them. */
    waves: 0,
    nextPuff: 0,
    /** Seconds a walk has made no headway against a cliff. */
    walled: 0,
    /** They stood on top of the Needle a frame ago. */
    onTop: false,
    /** Corners of a long walk still to plan the last steps to: route.ts finds the way round trees to each in turn. */
    legs: [] as Vec2[],
  })
  /** What the feet stand on: the ground, or the water where it is deep. */
  const floor = useMemo(() => (x: number, z: number) => feetAt(landAt(x, z, pads), SEA_LEVEL), [pads])

  const obstacles = useMemo(() => footprints(places), [places])

  const mats = useMemo(
    () => ({
      suit: new THREE.MeshPhysicalMaterial({ color: PALETTE.suit, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.25 }),
      accent: new THREE.MeshPhysicalMaterial({ color: PALETTE.accent, roughness: 0.35, clearcoat: 0.7 }),
      visor: new THREE.MeshPhysicalMaterial({ color: PALETTE.visor, roughness: 0.05, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02 }),
      boot: new THREE.MeshPhysicalMaterial({ color: "#3a4760", roughness: 0.5, clearcoat: 0.4 }),
    }),
    []
  )

  const shapes = useMemo(
    () => ({
      suit: mergeGeometries([
        new THREE.CapsuleGeometry(0.34, 0.38, 10, 24).toNonIndexed().translate(0, 0.78, 0),
        new THREE.BoxGeometry(0.46, 0.5, 0.2).toNonIndexed().translate(0, 0.88, -0.32),
      ]),
    }),
    []
  )

  // Keyboard: held keys go into the store; the frame loop reads them.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (worldStore.get().open || worldStore.get().part || e.target !== document.body || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === " ") {
        e.preventDefault()
        // Held down is one jump, not many.
        if (!e.repeat) askToJump()
        return
      }
      if (e.key !== "Shift" && !isMoveKey(e.key)) return
      e.preventDefault()
      world.held.add(e.key.toLowerCase())
    }
    const clear = () => world.held.clear()
    // A Mac never says that a key came up while Command was down.
    const up = (e: KeyboardEvent) => (e.key === "Meta" ? clear() : world.held.delete(e.key.toLowerCase()))
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", clear)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", clear)
    }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 12)
    const s = state.current
    const g = root.current
    if (!g) return

    // Arrival: a drop from the sky with a squash and a dust ring on landing.
    // It waits for the arrival screen to clear, so nobody misses it (spec 11).
    // The first moment is the island's: the whole of it, before the camera comes in (openingPose).
    if (!s.landed && worldStore.get().stage === "ready") s.waited += Math.min(delta, 1 / 4) // the opening shot's own time, so a slow phone waits no longer
    if (!s.landed && s.waited > DROP_AFTER) {
      s.vy -= GRAVITY * dt
      s.y += s.vy * dt
      if (s.y <= 0) {
        s.y = 0
        s.vy = 0
        s.landed = true
        s.squash = 1
        s.puffT = 0
        worldStore.markLanded()
        say("land")
      }
    }

    // The jump keeps its own time: a card that opens half way up doesn't leave the explorer hanging.
    let touchedDown = false
    if (s.landed) {
      // High enough up, a press of jump is the glider: open, and closed again.
      const onBall = !world.gliding && world.ball && nearlyOver(world.ball, world.pos, world.feet + s.y, s.vy)
      if (world.jump > 0 && s.y > GLIDE_FROM && !onBall) {
        world.gliding = !world.gliding
        world.jump = 0
        if (world.gliding) {
          s.dir = [Math.sin(world.heading), Math.cos(world.heading)]
          worldStore.markGlided()
          noticed("glided")
          say("glide")
        }
      }
      const jump = world.gliding
        ? { ...glideFrame({ y: s.y, vy: s.vy }, dt), wanted: 0, left: false, landed: false }
        : jumpFrame({ y: s.y, vy: s.vy, wanted: world.jump }, dt)
      if (world.gliding && jump.y === 0) {
        jump.landed = true
        jump.vy = 0
        world.gliding = false
      }
      ;({ y: s.y, vy: s.vy } = jump)
      world.jump = jump.wanted
      touchedDown = jump.landed
      if (jump.left) {
        s.stretch = 1
        worldStore.markMoved()
      }
      if (jump.landed) s.settle = 1
      // The beach ball is a springboard. A jump pressed on the way down goes higher.
      if (world.ball && s.vy < 0 && over(world.ball, world.pos, world.feet + s.y)) {
        s.vy = world.jump > 0 ? SPRING_TIMED : SPRING
        world.jump = 0
        s.stretch = 1
        world.ball = { ...pressed(world.ball), squash: 1 }
        say("ball")
      }
      const spring = s.y === 0 ? SPRINGS.findIndex(({ at }) => Math.hypot(world.pos[0] - at[0], world.pos[1] - at[1]) < SPRING_REACH) : -1
      if (spring >= 0) {
        s.y = 0.01
        s.vy = SPRINGS[spring].up
        s.stretch = 1
        world.jump = 0
        world.sprung = { spring, at: now() }
        say("spring")
      }
    }
    const inAir = s.landed && s.y > 0
    // The next tap is a new walk, also one to the same spot.
    if (!world.target) s.target = null
    let moving = false
    let want = 0
    let steer: Vec2 | null = null
    if (s.landed && !worldStore.get().open) {
      // Keys win over the touch joystick; either one steers directly.
      const keys = inputVector(world.held)
      const useKeys = !!(keys[0] || keys[1])
      const input = useKeys ? keys : world.stick.speed > 0 ? world.stick.dir : keys
      if (input[0] || input[1]) {
        world.target = null
        world.goal = null
        // Walking off cancels a card that was waiting for its beat.
        world.pendingOpen = null
        worldStore.markMoved()
        // Up is always away from the camera, also while the other hand is turning it.
        steer = viewToGround(input, world.view.yaw)
        if (!world.gliding) s.dir = steer
        want = WALK_SPEED * (useKeys ? (world.held.has("shift") ? RUN : 1) : world.stick.speed)
      } else if (world.target) {
        const left = dist(world.pos, world.target)
        want = arrivalSpeed(left, WALK_SPEED * (left > HURRY ? RUN : 1))
        if (world.gliding) {
          // From wherever they come down, the way is planned afresh.
          s.target = null
          steer = [world.target[0] - world.pos[0], world.target[1] - world.pos[1]]
          // Over it: fold up and drop in.
          if (left < 1.5) world.gliding = false
        }
      }
    }
    if (world.gliding) {
      s.dir = glideTurn(s.dir, windHome(world.pos) ?? steer, dt)
      want = GLIDE_SPEED
    }
    // Speed eases up and down (spec 07): a quick start, a slightly quicker stop.
    world.speed = approachSpeed(world.speed, want, dt)

    if (s.landed && !worldStore.get().open) {
      const feet = world.feet + s.y
      const everything = obstacles.concat(world.props, folkSolid)
      const solid = everything.filter(
        ({ position: [x, z], top }) => Math.abs(x - world.pos[0]) < CLOSE && Math.abs(z - world.pos[1]) < CLOSE && feet < (top ?? world.feet + HOUSE_HIGH)
      )
      // Water slows them down, unless they are jumping over it.
      const pace = world.speed * (inAir ? 1 : waterPace(world.wet))
      const slide = (step: number) => {
        const to = resolveCollisions([world.pos[0] + s.dir[0] * step, world.pos[1] + s.dir[1] * step], solid)
        // Up in the air there is no current. The wind looks after that (windHome).
        return world.gliding ? to : againstCurrent(world.pos, to)
      }
      let next: Vec2 = world.pos
      if (world.gliding || (want > 0 && !world.target)) {
        next = slide(pace * dt)
        moving = true
      } else if (world.target) {
        // A new target, or the next corner on the way to it.
        if (world.target !== s.target || !s.walk.route.length) {
          s.walled = 0
          const { pos, target } = world
          // By land where it can: the sea is only searched as far as the walk's own two ends.
          const out = Math.max(0, -inland(pos), -inland(target)) + 1.5
          const inside = (at: Vec2) => -inland(at) < Math.min(out, OPEN_SEA) || (-inland(pos) > OPEN_SEA && dist(at, pos) < -inland(pos) + 3)
          const near = (to: Vec2) => {
            const away = dist(pos, to)
            const about = (at: Vec2) => dist(at, pos) + dist(at, to) < away + DETOUR
            return findRoute(pos, to, everything.filter((o) => about(o.position)), (at) => about(at) && inside(at))
          }
          if (world.target !== s.target) {
            s.target = target
            const up = wayUp(pos, target)
            const start = up ? up[0] : target
            s.legs = [...(dist(pos, start) > FAR || !walkable(pos, start, floor) ? wayAcross(pos, start, floor, everything, inside) : [start]), ...(up ?? []).slice(1)]
          }
          const [leg = target] = s.legs
          s.walk = { route: onNeedle(...leg) === null ? near(leg) : [leg], stuck: 0 }
          s.legs = s.legs.slice(1)
        }
        const step = walkFrame(world.pos, s.walk, pace, solid, Infinity, dt)
        const dx = step.toward[0] - world.pos[0]
        const dz = step.toward[1] - world.pos[1]
        const l = Math.hypot(dx, dz)
        if (l > 1e-6) s.dir = [dx / l, dz / l]
        next = againstCurrent(world.pos, step.pos)
        s.walk = step.walk
        const there = step.done && !s.legs.length
        // Stuck on the way to a corner: make for the one after it.
        if (step.done) s.walk = { route: [], stuck: 0 }
        moving = !there
        if (there) world.target = null
      } else if (world.speed > 0.05) {
        // Coasting to a stop after the keys are released.
        next = slide(pace * dt)
      } else if (inAir) next = slide(0) // straight down on to a roof is beside the house

      if (next !== world.pos) {
        const dx = next[0] - world.pos[0]
        const dz = next[1] - world.pos[1]
        if (Math.hypot(dx, dz) > 1e-4) world.heading += angleDelta(world.heading, Math.atan2(dx, dz)) * damp(14, dt)
      }
      // In the stream they never quite stand on it: close is there.
      if (world.target && !inAir && streamAt(...world.pos) && dist(world.pos, world.target) < 1.2) world.target = null
      // The stream takes them along, standing or walking, and the sea brings them back.
      const flow = inAir ? null : streamAt(...world.pos)
      if (flow) next = [next[0] + flow[0] * STREAM_PACE * dt, next[1] + flow[1] * STREAM_PACE * dt]
      const home = inAir ? null : tide(world.pos)
      if (home) next = [next[0] + home[0] * dt, next[1] + home[1] * dt]

      if (next !== world.pos) {
        // Uphill, along a wall, or off an edge.
        const stood = footing(world.pos, next, s.y, floor)
        const got = dist(stood.pos, world.pos)
        if (world.target) {
          s.walled = stood.walled && got < dist(next, world.pos) * 0.5 ? s.walled + dt : Math.max(0, s.walled - dt)
          if (s.walled > LEANS) world.target = null
        }
        if (s.y > 0 && stood.y === 0) {
          // The ground came up to meet them.
          touchedDown = true
          s.vy = 0
          s.settle = 1
          world.gliding = false
        }
        s.y = stood.y
        world.pos = stood.pos
      }

      const onTop = s.y === 0 && onNeedle(...world.pos) === 1
      if (onTop && !s.onTop) noticed("reached-top")
      s.onTop = onTop

      const near = nearestPlace(world.pos, places)
      worldStore.setNear(near?.id ?? null)

      if (world.goal && !world.target && s.y === 0) {
        const goal = places.find((p) => p.id === world.goal)
        world.goal = null
        // Forgiving on purpose: if a prop stopped the explorer a step short, still open the place.
        if (goal && dist(world.pos, goal.position) <= reach(goal.landmark) + 1.5) {
          world.heading = Math.atan2(goal.position[0] - world.pos[0], goal.position[1] - world.pos[1])
          arrive(goal.id, openDelay(goal.landmark, reduced))
          say(beatEvent(goal.landmark))
        }
      }
      openIfDue()
    }

    // Stretch on setting off, squash on stopping, a wave when a card opens.
    if (moving && !s.wasMoving) s.stretch = 1
    if (!moving && s.wasMoving && world.speed < WALK_SPEED * 0.9) s.settle = 1
    s.wasMoving = moving
    // The wave starts with the place's beat, not when the card finally appears.
    const isOpen = !!worldStore.get().open || !!world.pendingOpen
    if (isOpen && !s.wasOpen) s.wave = 1
    s.wasOpen = isOpen
    s.stretch = Math.max(0, s.stretch - dt * 4)
    s.settle = Math.max(0, s.settle - dt * 3.2)
    s.wave = Math.max(0, s.wave - dt * 0.7)
    s.idleT = moving || world.speed > 0.1 || !s.landed || inAir ? 0 : s.idleT + dt
    const idle = idlePose(s.idleT)

    const speed01 = Math.min(1, world.speed / WALK_SPEED)
    // Past walking speed (the joystick's edge) the explorer runs: quicker steps, more lean.
    const run = Math.max(0, Math.min(1, (world.speed / WALK_SPEED - 1) / 0.35))

    // Walk cycle. A foot is up while it swings forward and down while it goes back, so a step lands with that foot
    // out in front, and the body is lowest then.
    const steps = () => Math.floor(s.phase / Math.PI + 0.5)
    const before = steps()
    s.phase += dt * (4 + speed01 * 7 + run * 4)
    const planted = steps() !== before && !inAir
    const swing = Math.sin(s.phase) * speed01
    const lift = Math.cos(s.phase) * 0.12 * speed01
    const bob = Math.abs(lift)
    const breath = Math.sin(s.phase * 0.35) * 0.02 * (1 - speed01)
    s.squash = Math.max(0, s.squash - dt * 3.5)
    const sq =
      Math.sin(s.squash * Math.PI) * 0.28 + Math.sin(s.settle * Math.PI) * 0.1 - Math.sin(s.stretch * Math.PI) * 0.08

    world.height = s.y
    worldStore.setAloft(s.landed && (world.gliding || s.y > GLIDE_FROM))
    const bottom = landAt(world.pos[0], world.pos[1], pads)
    const ground = feetAt(bottom, SEA_LEVEL)
    world.feet = ground
    world.wet = wetness(bottom, SEA_LEVEL)
    const inWater = world.wet > WADING && !inAir
    s.swim += ((world.wet > SWIM_FROM && !inAir ? 1 : 0) - s.swim) * damp(7, dt)
    s.waves += dt
    const float = s.swim * (0.1 + Math.sin(s.waves * 1.9) * 0.07)
    g.position.set(world.pos[0], ground + s.y + idle.hop * (1 - s.swim) + float, world.pos[1])
    g.rotation.y = world.heading
    if (head.current) {
      head.current.rotation.y += (idle.look - head.current.rotation.y) * damp(6, dt)
      // Glance up at the card's landmark while waving.
      head.current.rotation.x += ((s.wave > 0 ? -0.18 : 0) - head.current.rotation.x) * damp(6, dt)
    }
    if (body.current) {
      // Swimming, they lie flat on the water with their back out of it, and sit up again when they stop.
      const flat = s.swim * speed01
      body.current.position.y = bob * (1 - s.swim) + breath + flat * 0.62
      body.current.position.z = -flat * 0.6
      body.current.rotation.x = (speed01 * 0.16 + run * 0.12) * (1 - s.swim) + flat * 1.05
      body.current.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6)
    }
    if (footL.current) footL.current.position.z = swing * 0.28
    if (footR.current) footR.current.position.z = -swing * 0.28
    if (footL.current) footL.current.position.y = Math.max(0, lift)
    if (footR.current) footR.current.position.y = Math.max(0, -lift)
    // On foot the hands swing. In deep water they pull the explorer along in turn, on arms that show only there.
    const up = Math.sin(Math.min(1, s.wave * 1.4) * Math.PI * 0.5)
    for (const [hand, arm, side] of [[handL, armL, 1], [handR, armR, -1]] as const) {
      if (!hand.current || !arm.current) continue
      const [out, high, ahead] = swimHand(s.phase * 0.55 + (side > 0 ? 0 : Math.PI), speed01)
      // A little wave on arrival: the right hand rises, waggles, and drops back.
      const lifted = side < 0 ? up * (1 - s.swim) : 0
      const waggle = lifted && s.wave > 0 ? Math.sin(s.wave * 40) * 0.08 * lifted : 0
      hand.current.position.set(
        side * (0.44 + lifted * 0.12) + waggle + s.swim * side * (out - 0.44),
        0.78 + lifted * 0.85 + s.swim * (high - 0.78),
        -side * swing * 0.25 * (1 - s.swim) + s.swim * ahead
      )
      arm.current.visible = s.swim > 0.05
      if (arm.current.visible) {
        const { shoulder, reach, up } = scratch
        shoulder.set(side * 0.27, 1.02, 0)
        reach.subVectors(hand.current.position, shoulder)
        arm.current.position.copy(shoulder).addScaledVector(reach, 0.5)
        arm.current.scale.set(s.swim, reach.length(), s.swim)
        arm.current.quaternion.setFromUnitVectors(up, reach.normalize())
      }
    }

    // Dust puffs at each footfall while walking briskly, and on landing from a jump; red dust on the mesa.
    // In the sea they are drops, and a jump into it throws up a ring of them.
    const puffAt = (x: number, y: number, z: number, color: string, up = 0.35, vx = 0, vz = 0) => {
      Object.assign(s.puffs[s.nextPuff], { t: 0, x, y, z, color, up, vx, vz })
      s.nextPuff = (s.nextPuff + 1) % PUFFS
    }
    if (touchedDown && world.wet > WADING) {
      for (let i = 0; i < SPLASH_DROPS; i++) {
        const a = (i / SPLASH_DROPS) * Math.PI * 2 + s.phase
        puffAt(world.pos[0] + Math.sin(a) * 0.4, SEA_LEVEL, world.pos[1] + Math.cos(a) * 0.4, DUST.water, 1 + (i % 3) * 0.3, Math.sin(a) * 1.5, Math.cos(a) * 1.5)
      }
      say("splash")
    } else if ((planted && speed01 > 0.55 && s.landed) || touchedDown) {
      s.stepSide = 1 - s.stepSide
      const side = s.stepSide ? 0.18 : -0.18
      const x = world.pos[0] + Math.cos(world.heading) * side - Math.sin(world.heading) * 0.15
      const z = world.pos[1] - Math.sin(world.heading) * side - Math.cos(world.heading) * 0.15
      if (inWater) {
        puffAt(x, SEA_LEVEL, z, DUST.water, 0.7, Math.sin(world.heading) * 0.8, Math.cos(world.heading) * 0.8)
        // A stroke takes two kicks.
        if (s.swim < 0.5 || s.stepSide) say("step", "water")
      } else {
        const land = landWeights(x, z)
        puffAt(x, ground + 0.08, z, land.mesa > 0.5 ? DUST.red : DUST.pale)
        say("step", groundUnder(land, sandAt(x, z)))
      }
    }
    if (dust.current) {
      const { m, c } = scratch
      for (let i = 0; i < PUFFS; i++) {
        const p = s.puffs[i]
        p.t = Math.min(1, p.t + dt * 1.9)
        const k = p.t < 1 ? (1 - p.t) * (0.12 + p.t * 0.28) : 0
        p.x += p.vx * dt * (1 - p.t)
        p.z += p.vz * dt * (1 - p.t)
        // Dust hangs in the air. Water comes down again.
        const rise = p.color === DUST.water ? 4 * p.t * (1 - p.t) : p.t
        m.makeScale(k, k * 0.8, k).setPosition(p.x, p.y + rise * p.up, p.z)
        dust.current.setMatrixAt(i, m)
        dust.current.setColorAt(i, c.set(p.color))
      }
      dust.current.instanceMatrix.needsUpdate = true
      if (dust.current.instanceColor) dust.current.instanceColor.needsUpdate = true
    }

    if (shadow.current) {
      shadow.current.position.set(world.pos[0], ground + 0.03, world.pos[1])
      const k = 1 / (1 + s.y * 0.12)
      shadow.current.scale.setScalar(k)
      ;(shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.32 * k * (1 - Math.min(1, world.wet / WADING))
    }

    if (marker.current) {
      const t = world.target
      marker.current.visible = !!t
      if (t) {
        marker.current.position.set(t[0], Math.max(landAt(t[0], t[1], pads), SEA_LEVEL) + 0.05, t[1])
        marker.current.scale.setScalar(0.85 + Math.sin(s.phase * 1.4) * 0.1)
      }
    }

    if (puff.current) {
      s.puffT = Math.min(1, s.puffT + dt * 1.6)
      puff.current.visible = s.puffT < 1
      puff.current.position.set(world.pos[0], ground + 0.06, world.pos[1])
      puff.current.scale.setScalar(0.5 + s.puffT * 2.6)
      ;(puff.current.material as THREE.MeshBasicMaterial).opacity = (1 - s.puffT) * 0.7
    }
  })

  return (
    <>
      <Wake />
      <group ref={root} scale={1.18}>
        <Glider />
        <group ref={body}>
          {/* Suit and backpack in one, the belt, and the pack's stripe. */}
          <mesh geometry={shapes.suit} material={mats.suit} castShadow />
          <mesh position-y={0.74} rotation-x={Math.PI / 2} material={mats.accent}>
            <torusGeometry args={[0.345, 0.05, 10, 32]} />
          </mesh>
          <mesh position={[0, 1.04, -0.43]} material={mats.accent}>
            <boxGeometry args={[0.3, 0.08, 0.04]} />
          </mesh>
          {/* Helmet and visor turn together as the head. */}
          <group ref={head} name="explorer-head" position-y={1.2}>
          <group position-y={-1.2}>
          <mesh position-y={1.45} material={mats.suit} castShadow>
            <sphereGeometry args={[0.36, 32, 24]} />
          </mesh>
          <mesh position={[0, 1.44, 0.12]} rotation-x={Math.PI / 2 - 0.08} scale={[1, 0.85, 0.78]} material={mats.visor}>
            <sphereGeometry args={[0.31, 32, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh position={[0.29, 1.62, 0]} material={mats.accent}>
            <sphereGeometry args={[0.06, 12, 10]} />
          </mesh>
          </group>
          </group>
          {/* Arms, for swimming only. A hand by itself on the water looks like something lost. */}
          <mesh ref={armL} material={mats.suit} visible={false}>
            <cylinderGeometry args={[0.085, 0.11, 1, 12]} />
          </mesh>
          <mesh ref={armR} material={mats.suit} visible={false}>
            <cylinderGeometry args={[0.085, 0.11, 1, 12]} />
          </mesh>
          {/* Hands */}
          <group ref={handL} position={[0.44, 0.78, 0]}>
            <mesh material={mats.suit} castShadow>
              <sphereGeometry args={[0.11, 16, 12]} />
            </mesh>
          </group>
          <group ref={handR} position={[-0.44, 0.78, 0]}>
            <mesh material={mats.suit} castShadow>
              <sphereGeometry args={[0.11, 16, 12]} />
            </mesh>
          </group>
        </group>
        {/* Boots */}
        <group ref={footL} position-x={0.16}>
          <mesh position={[0, 0.1, 0.04]} scale={[1, 0.75, 1.35]} material={mats.boot}>
            <sphereGeometry args={[0.13, 16, 12]} />
          </mesh>
        </group>
        <group ref={footR} position-x={-0.16}>
          <mesh position={[0, 0.1, 0.04]} scale={[1, 0.75, 1.35]} material={mats.boot}>
            <sphereGeometry args={[0.13, 16, 12]} />
          </mesh>
        </group>
      </group>

      <mesh ref={shadow} rotation-x={-Math.PI / 2} renderOrder={3}>
        <circleGeometry args={[0.55, 32]} />
        <meshBasicMaterial color="#1b2a44" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false} renderOrder={3}>
        <ringGeometry args={[0.32, 0.46, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={dust} args={[undefined, undefined, PUFFS]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={1} transparent opacity={0.85} depthWrite={false} />
      </instancedMesh>
      <mesh ref={puff} rotation-x={-Math.PI / 2} visible={false} renderOrder={3}>
        <ringGeometry args={[0.5, 0.75, 48]} />
        <meshBasicMaterial color="#fff6e6" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  )
}
