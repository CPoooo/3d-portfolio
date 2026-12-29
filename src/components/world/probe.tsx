"use client"

import { useEffect, useRef } from "react"
import { advance, useFrame, useThree } from "@react-three/fiber"

import type { ArrivalStage } from "@/lib/arrival"
import type { Vec3 } from "@/lib/camera"
import { keepNear } from "@/lib/coast"
import { approachPoint, type Obstacle, type Vec2 } from "@/lib/walk"
import { OPEN_SEA } from "@/lib/water"
import type { Place } from "@/lib/world"
import { footprints } from "./blockers"
import { folkSolid } from "./folk/solid"
import { screenDial } from "./parts/clock"
import { setClock, walkTo, walkToPoint, world, worldStore } from "./store"

/** What a test sees and does through `window.__world` (spec 25). Reads are copies, never the live objects. */
export type Probe = {
  /** Advance the world by this many seconds in 1/60 s steps. Draws only the last step, and only if asked. */
  step(seconds: number, draw?: boolean): void
  read(): {
    pos: Vec2
    heading: number
    height: number
    /** How deep in the sea the explorer is: 0 dry, 1 floating. */
    wet: number
    ball: Vec3 | null
    speed: number
    near: string | null
    open: string | null
    landed: boolean
    stage: ArrivalStage
    camera: { yaw: number; pitch: number; distance: number }
  }
  /** The same path a tap on the ground takes. */
  walkTo(target: Vec2): void
  /** The same path a tap on the place takes. */
  openPlace(id: string): void
  /** Where a swipe would leave the camera, in radians round the explorer. */
  turnTo(yaw: number): void
  /** Every place's id. */
  places(): string[]
  /** Everything the explorer walks around. */
  obstacles(): Obstacle[]
  /** Where the thing of this name is on the island, or null while there is none or it is hidden. */
  find(name: string): Vec3 | null
  /** Where the face of the clock in the square is on the page, in pixels. */
  clockFace(): { x: number; y: number; radius: number }
  /** What the last drawn step cost. */
  draws(): { calls: number; triangles: number }
}

declare global {
  interface Window {
    __world?: Probe
  }
}

const STEP = 1 / 60

/**
 * Hands the world's clock to a test. It loads only at /play?probe=1, where the
 * canvas starts with its own loop off (world-scene.tsx), so nothing here costs
 * a visitor anything and every step the world takes is one the test asked for.
 */
export default function WorldProbe({ places }: { places: Place[] }) {
  const get = useThree((s) => s.get)
  const drawing = useRef(false)

  // A callback with a priority takes over drawing, so steps that don't draw cost nothing.
  useFrame(({ gl, scene, camera }) => {
    if (!drawing.current) return
    // Counted by hand: three.js can draw in several passes, and by itself reports only the last one.
    gl.info.autoReset = false
    gl.info.reset()
    gl.render(scene, camera)
  }, 1)

  useEffect(() => {
    const { clock } = get()
    setClock(() => clock.elapsedTime * 1000)

    window.__world = {
      step(seconds, draw = false) {
        const steps = Math.round(seconds / STEP)
        for (let i = 1; i <= steps; i++) {
          drawing.current = draw && i === steps
          // From the clock's own time, not 0: the first step would otherwise go backwards and fling the explorer away.
          advance(clock.elapsedTime + STEP, false)
        }
        drawing.current = false
      },
      read() {
        const { near, open, landed, stage } = worldStore.get()
        const { x, y, z } = get().camera.position
        const [dx, dy, dz] = [x - world.pos[0], y - world.base, z - world.pos[1]]
        const distance = Math.hypot(dx, dy, dz)
        return {
          pos: [...world.pos],
          heading: world.heading,
          height: world.height,
          wet: world.wet,
          ball: world.ball && [...world.ball.pos],
          speed: world.speed,
          near,
          open,
          landed,
          stage,
          camera: { yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / distance), distance },
        }
      },
      walkTo: (target) => walkToPoint(keepNear(target, OPEN_SEA)),
      openPlace(id) {
        const place = places.find((p) => p.id === id)
        if (!place) throw new Error(`No place called ${id}`)
        walkTo(id, approachPoint(place.position, place.landmark, world.pos))
      },
      turnTo: (yaw) => void (world.view = { ...world.view, yaw }),
      places: () => places.map((p) => p.id),
      obstacles: () => footprints(places).concat(world.props, folkSolid).map((o) => ({ position: [...o.position], radius: o.radius })),
      find(name) {
        const { scene } = get()
        scene.updateMatrixWorld()
        const e = scene.getObjectByName(name)
        return e?.visible ? [e.matrixWorld.elements[12], e.matrixWorld.elements[13], e.matrixWorld.elements[14]] : null
      },
      clockFace() {
        const { scene, camera, gl } = get()
        // Steps that draw nothing leave every object where it was when something last did.
        scene.updateMatrixWorld()
        return screenDial(scene.getObjectByName("clock-face")!, camera, gl.domElement)
      },
      draws() {
        const { calls, triangles } = get().gl.info.render
        return { calls, triangles }
      },
    }
    return () => {
      delete window.__world
      setClock()
    }
  }, [get, places])

  return null
}
