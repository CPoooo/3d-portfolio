"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { BALL_RADIUS, ballFrame, restingBall } from "@/lib/ball"
import { say } from "@/lib/sound"
import { keepNear, LAND_MIDDLE } from "@/lib/coast"
import { SWIM_OUT } from "@/lib/water"
import type { Place } from "@/lib/world"
import { footprints } from "../blockers"
import { folkSolid } from "../folk/solid"
import { PALETTE } from "../palette"
import { world, worldStore } from "../store"
import { landAt } from "../land"
import { SEA_LEVEL, type Pad } from "../terrain"
import { paintedPlastic } from "./toy-kit"

const GORES = [PALETTE.white, PALETTE.accent, PALETTE.white, PALETTE.seaShallow, PALETTE.white, "#ffd34d"]
/** Softer than this, a touch makes no sound. */
const HEARD = 2.5
/** Back this close to the plaza, a ball this far from it is lost. */
const HOME = 12
const LOST = 48

/** A sphere in six painted strips, with a white cap at each end. */
function ballShape() {
  const [round, tall] = [36, 20]
  const g = new THREE.SphereGeometry(BALL_RADIUS, round, tall).toNonIndexed()
  const { position, uv } = g.attributes
  const colors = new Float32Array(position.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < position.count; i += 3) {
    // By the middle of each triangle, so a strip's edge is sharp.
    const mid = (get: (k: number) => number) => (get(i) + get(i + 1) + get(i + 2)) / 3
    const cap = Math.abs(mid((k) => position.getY(k))) > BALL_RADIUS * 0.955
    c.set(cap ? PALETTE.white : GORES[Math.floor(mid((k) => uv.getX(k)) * GORES.length) % GORES.length])
    for (let k = i; k < i + 3; k++) c.toArray(colors, k * 3)
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3))
  g.deleteAttribute("uv")
  return g
}

/**
 * The beach ball: kick it, chase it, bounce on it, lose it in the sea and wait for the tide to bring it back.
 * The rules are in lib/ball.ts. A landing on top of it is in character.tsx, because that moves the explorer.
 */
export function BeachBall({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const mesh = useRef<THREE.Mesh>(null)
  const squash = useRef<THREE.Group>(null)
  const g = useMemo(() => ballShape(), [])
  const m = useMemo(() => paintedPlastic(), [])
  const obstacles = useMemo(() => footprints(places), [places])
  const last = useRef({ x: 0, z: 0, axis: new THREE.Vector3(), roll: new THREE.Quaternion() })

  useEffect(() => {
    world.ball = { ...restingBall((x, z) => landAt(x, z, pads)), squash: 0 }
    ;[last.current.x, last.current.z] = world.pos
    return () => void (world.ball = null)
  }, [pads])

  useFrame((_, delta) => {
    const { ball } = world
    if (!ball || !mesh.current || !squash.current) return
    const dt = Math.min(delta, 1 / 12)
    const l = last.current
    const [x, z] = world.pos
    const vel: [number, number] = dt > 0 ? [(x - l.x) / dt, (z - l.z) / dt] : [0, 0]
    ;[l.x, l.z] = [x, z]
    if (worldStore.get().landed && dt > 0) {
      const { kicked, ...next } = ballFrame(
        ball,
        { pos: [x, z], vel, feet: world.feet + world.height },
        {
          ground: (x, z) => landAt(x, z, pads),
          sea: SEA_LEVEL,
          obstacles: obstacles.concat(world.props, folkSolid),
          home: LAND_MIDDLE,
          hold: (at) => keepNear(at, SWIM_OUT),
        },
        dt
      )
      world.ball = { ...next, squash: Math.max(0, ball.squash - dt * 4) }
      if (kicked > HEARD) say("ball")
      // Left behind somewhere on the big land, it drops back in beside the plaza for whoever comes home.
      if (Math.hypot(x, z) < HOME && Math.hypot(next.pos[0], next.pos[2]) > LOST) {
        const again = restingBall((x, z) => landAt(x, z, pads))
        world.ball = { ...again, pos: [again.pos[0], again.pos[1] + 14, again.pos[2]], squash: 0 }
      }
    }
    const { pos, vel: v, squash: pressed } = world.ball!
    // It turns as far as it has rolled.
    const speed = Math.hypot(v[0], v[2])
    if (speed > 0.01) mesh.current.quaternion.premultiply(l.roll.setFromAxisAngle(l.axis.set(v[2] / speed, 0, -v[0] / speed), (speed * dt) / BALL_RADIUS))
    const flat = Math.sin(pressed * Math.PI) * 0.3
    squash.current.position.set(pos[0], pos[1] - flat * BALL_RADIUS, pos[2])
    squash.current.scale.set(1 + flat * 0.5, 1 - flat, 1 + flat * 0.5)
  })

  return (
    <group ref={squash}>
      {/* Tipped over, so its strips show from the front. */}
      <mesh ref={mesh} geometry={g} material={m} rotation={[0.5, 0.4, 0.7]} castShadow receiveShadow />
    </group>
  )
}
