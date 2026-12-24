"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"

import { attend, BEAT_MS } from "@/lib/beats"
import type { Landmark } from "@/lib/world"
import { now, world, worldStore } from "../store"

/** What every place's model is given. */
export type PartProps = { id: string; accent: string }

type Fx = {
  /** Attention 0..1: eases up while the explorer is near or the card is open. */
  a: number
  /** Beat progress 0..1 while the arrival beat plays, else 0. */
  t: number
  beating: boolean
  /** True for the one frame a beat starts / ends. */
  started: boolean
  ended: boolean
  near: boolean
  open: boolean
  time: number
  dt: number
}

/**
 * How a landmark reads the explorer: attention and its arrival beat, updated once
 * a frame before the landmark's own frame callback (it registers first).
 */
export function usePlaceFx(id: string, landmark: Landmark) {
  const ref = useRef<Fx>({ a: 0, t: 0, beating: false, started: false, ended: false, near: false, open: false, time: 0, dt: 0 })
  useFrame((state, delta) => {
    const fx = ref.current
    const snap = worldStore.get()
    fx.dt = Math.min(delta, 0.1)
    fx.near = snap.near === id
    fx.open = snap.open === id
    fx.a = attend(fx.a, fx.near || fx.open, fx.dt)
    const b = world.beat
    const raw = b && b.id === id ? (now() - b.at) / BEAT_MS[landmark] : -1
    const beating = raw >= 0 && raw < 1
    fx.started = beating && !fx.beating
    fx.ended = fx.beating && !beating
    fx.beating = beating
    fx.t = beating ? raw : 0
    fx.time = state.clock.elapsedTime
  })
  return ref
}
