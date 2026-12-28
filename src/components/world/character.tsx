"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import {
  angleDelta,
  approachSpeed,
  arrivalSpeed,
  clampToIsland,
  damp,
  dist,
  idlePose,
  inputVector,
  isMoveKey,
  nearestPlace,
  reach,
  resolveCollisions,
  viewToGround,
  walkFrame,
  WALK_SPEED,
  type Vec2,
  type Walk,
} from "@/lib/walk"
import { GRAVITY, JUMP_BUFFER, jumpFrame } from "@/lib/jump"
import { findRoute } from "@/lib/route"
import { WALK_RADIUS, type Place } from "@/lib/world"
import { openDelay } from "@/lib/beats"
import { beatEvent, groundUnder, say } from "@/lib/sound"
import { footprints } from "./blockers"
import { arrive, openIfDue, world, worldStore } from "./store"
import { beachAt, biomeWeights, heightAt, PALETTE, type Pad } from "./terrain"

const DROP_HEIGHT = 16
const PUFFS = 10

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
  const shadow = useRef<THREE.Mesh>(null)
  const marker = useRef<THREE.Mesh>(null)
  const puff = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const dust = useRef<THREE.InstancedMesh>(null)
  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), c: new THREE.Color() }), [])

  const state = useRef({
    y: reduced ? 0 : DROP_HEIGHT,
    vy: 0,
    landed: reduced,
    /** Seconds a press of the space bar is still good for. See jumpFrame. */
    wanted: 0,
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
    puffs: Array.from({ length: PUFFS }, () => ({ t: 1, x: 0, y: 0, z: 0, dark: false })),
    nextPuff: 0,
  })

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

  // Keyboard: held keys go into the store; the frame loop reads them.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (worldStore.get().open || worldStore.get().part || e.target !== document.body || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === " ") {
        e.preventDefault()
        // Held down is one jump, not many.
        if (!e.repeat) state.current.wanted = JUMP_BUFFER
        return
      }
      if (!isMoveKey(e.key)) return
      e.preventDefault()
      world.held.add(e.key.toLowerCase())
    }
    const up = (e: KeyboardEvent) => world.held.delete(e.key.toLowerCase())
    const clear = () => world.held.clear()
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
    if (!s.landed && worldStore.get().stage === "ready") {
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
      const jump = jumpFrame(s, dt)
      ;({ y: s.y, vy: s.vy, wanted: s.wanted } = jump)
      touchedDown = jump.landed
      if (jump.left) {
        s.stretch = 1
        worldStore.markMoved()
      }
      if (jump.landed) s.settle = 1
    }
    const inAir = s.landed && s.y > 0
    world.height = s.y

    let moving = false
    let want = 0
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
        s.dir = viewToGround(input, world.view.yaw)
        want = useKeys ? WALK_SPEED : WALK_SPEED * world.stick.speed
      } else if (world.target) {
        want = arrivalSpeed(dist(world.pos, world.target))
      }
    }
    // Speed eases up and down (spec 07): a quick start, a slightly quicker stop.
    world.speed = approachSpeed(world.speed, want, dt)

    if (s.landed && !worldStore.get().open) {
      const solid = obstacles.concat(world.props)
      const slide = (step: number) =>
        clampToIsland(resolveCollisions([world.pos[0] + s.dir[0] * step, world.pos[1] + s.dir[1] * step], solid), WALK_RADIUS)
      let next: Vec2 = world.pos
      if (want > 0 && !world.target) {
        next = slide(world.speed * dt)
        moving = true
      } else if (world.target) {
        if (world.target !== s.target) {
          s.target = world.target
          s.walk = { route: findRoute(world.pos, world.target, solid, WALK_RADIUS), stuck: 0 }
        }
        const step = walkFrame(world.pos, s.walk, world.speed, solid, WALK_RADIUS, dt)
        const dx = step.toward[0] - world.pos[0]
        const dz = step.toward[1] - world.pos[1]
        const l = Math.hypot(dx, dz)
        if (l > 1e-6) s.dir = [dx / l, dz / l]
        next = step.pos
        s.walk = step.walk
        moving = !step.done
        if (step.done) world.target = null
      } else if (world.speed > 0.05) {
        // Coasting to a stop after the keys are released.
        next = slide(world.speed * dt)
      }

      if (next !== world.pos) {
        const dx = next[0] - world.pos[0]
        const dz = next[1] - world.pos[1]
        if (Math.hypot(dx, dz) > 1e-4) world.heading += angleDelta(world.heading, Math.atan2(dx, dz)) * damp(14, dt)
        world.pos = next
      }

      const near = nearestPlace(world.pos, places)
      worldStore.setNear(near?.id ?? null)

      if (world.goal && !world.target) {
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

    const ground = heightAt(world.pos[0], world.pos[1], pads)
    g.position.set(world.pos[0], ground + s.y + idle.hop, world.pos[1])
    g.rotation.y = world.heading
    if (head.current) {
      head.current.rotation.y += (idle.look - head.current.rotation.y) * damp(6, dt)
      // Glance up at the card's landmark while waving.
      head.current.rotation.x += ((s.wave > 0 ? -0.18 : 0) - head.current.rotation.x) * damp(6, dt)
    }
    if (body.current) {
      body.current.position.y = bob + breath
      body.current.rotation.x = speed01 * 0.16 + run * 0.12
      body.current.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6)
    }
    if (footL.current) footL.current.position.z = swing * 0.28
    if (footR.current) footR.current.position.z = -swing * 0.28
    if (footL.current) footL.current.position.y = Math.max(0, lift)
    if (footR.current) footR.current.position.y = Math.max(0, -lift)
    if (handL.current) handL.current.position.z = -swing * 0.25
    if (handR.current) {
      handR.current.position.z = swing * 0.25
      // A little wave on arrival: the hand rises, waggles, and drops back.
      const up = Math.sin(Math.min(1, s.wave * 1.4) * Math.PI * 0.5)
      handR.current.position.y = 0.78 + up * 0.85
      handR.current.position.x = -0.44 - up * 0.12 + (s.wave > 0 ? Math.sin(s.wave * 40) * 0.08 * up : 0)
    }

    // Dust puffs at each footfall while walking briskly, and on landing from a jump; red dust on the mesa.
    if ((planted && speed01 > 0.55 && s.landed) || touchedDown) {
      const p = s.puffs[s.nextPuff]
      s.nextPuff = (s.nextPuff + 1) % PUFFS
      s.stepSide = 1 - s.stepSide
      const side = s.stepSide ? 0.18 : -0.18
      p.t = 0
      p.x = world.pos[0] + Math.cos(world.heading) * side - Math.sin(world.heading) * 0.15
      p.z = world.pos[1] - Math.sin(world.heading) * side - Math.cos(world.heading) * 0.15
      p.y = ground + 0.08
      const land = biomeWeights(p.x, p.z)
      p.dark = land.mesa > 0.5
      say("step", groundUnder(land, beachAt(p.x, p.z)))
    }
    if (dust.current) {
      const { m, c } = scratch
      for (let i = 0; i < PUFFS; i++) {
        const p = s.puffs[i]
        p.t = Math.min(1, p.t + dt * 1.9)
        const k = p.t < 1 ? (1 - p.t) * (0.12 + p.t * 0.28) : 0
        m.makeScale(k, k * 0.8, k).setPosition(p.x, p.y + p.t * 0.35, p.z)
        dust.current.setMatrixAt(i, m)
        dust.current.setColorAt(i, c.set(p.dark ? "#f1b98c" : "#fff7ea"))
      }
      dust.current.instanceMatrix.needsUpdate = true
      if (dust.current.instanceColor) dust.current.instanceColor.needsUpdate = true
    }

    if (shadow.current) {
      shadow.current.position.set(world.pos[0], ground + 0.03, world.pos[1])
      const k = 1 / (1 + s.y * 0.12)
      shadow.current.scale.setScalar(k)
      ;(shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.32 * k
    }

    if (marker.current) {
      const t = world.target
      marker.current.visible = !!t
      if (t) {
        marker.current.position.set(t[0], heightAt(t[0], t[1], pads) + 0.05, t[1])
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
      <group ref={root} scale={1.18}>
        <group ref={body}>
          {/* Suit */}
          <mesh position-y={0.78} material={mats.suit} castShadow>
            <capsuleGeometry args={[0.34, 0.38, 10, 24]} />
          </mesh>
          {/* Belt */}
          <mesh position-y={0.74} rotation-x={Math.PI / 2} material={mats.accent}>
            <torusGeometry args={[0.345, 0.05, 10, 32]} />
          </mesh>
          {/* Backpack */}
          <mesh position={[0, 0.88, -0.32]} material={mats.suit} castShadow>
            <boxGeometry args={[0.46, 0.5, 0.2]} />
          </mesh>
          <mesh position={[0, 1.04, -0.43]} material={mats.accent}>
            <boxGeometry args={[0.3, 0.08, 0.04]} />
          </mesh>
          {/* Helmet and visor turn together as the head. */}
          <group ref={head} position-y={1.2}>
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
          <mesh position={[0, 0.1, 0.04]} scale={[1, 0.75, 1.35]} material={mats.boot} castShadow>
            <sphereGeometry args={[0.13, 16, 12]} />
          </mesh>
        </group>
        <group ref={footR} position-x={-0.16}>
          <mesh position={[0, 0.1, 0.04]} scale={[1, 0.75, 1.35]} material={mats.boot} castShadow>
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
