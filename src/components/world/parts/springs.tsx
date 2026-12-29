"use client"

import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { SPRINGS } from "@/content/sparks"
import { landAt } from "../land"
import { PALETTE } from "../palette"
import { now, world } from "../store"
import type { Pad } from "../terrain"
import { fuse, paintedPlastic, type Piece } from "./toy-kit"

/** Seconds a pad takes to come to rest after it has thrown somebody. */
const RINGS_FOR = 0.7

/** A fat round cushion on a white foot, with a pale star of stripes on top. */
function pad() {
  const pieces: Piece[] = [
    { shape: new THREE.CylinderGeometry(1.02, 1.14, 0.3, 24), color: PALETTE.white, at: [0, 0.12, 0] },
    { shape: new THREE.SphereGeometry(1.2, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1), color: PALETTE.accent, at: [0, 0.27, 0] },
    { shape: new THREE.TorusGeometry(1.14, 0.09, 6, 28).rotateX(Math.PI / 2), color: "#ffd34d", at: [0, 0.29, 0] },
    { shape: new THREE.SphereGeometry(0.42, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.34, 1), color: PALETTE.white, at: [0, 0.7, 0] },
  ]
  return fuse(pieces)
}

/** Spring pads: step on one and up you go. Where they are is in content/sparks.ts, and the throw is in character.tsx. */
export function Springs({ pads }: { pads: Pad[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const g = useMemo(() => pad(), [])
  const m = useMemo(() => paintedPlastic(), [])
  const spots = useMemo(() => SPRINGS.map(({ at: [x, z] }) => new THREE.Vector3(x, landAt(x, z, pads) - 0.1, z)), [pads])
  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3() }), [])
  const moving = useRef<number | null>(null)

  const place = (i: number, squash: number) => {
    scratch.s.set(1 + squash * 0.35, 1 - squash, 1 + squash * 0.35)
    ref.current!.setMatrixAt(i, scratch.m.compose(spots[i], scratch.q, scratch.s))
    ref.current!.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    spots.forEach((_, i) => place(i, 0))
    ref.current!.computeBoundingSphere()
  })

  useFrame(() => {
    const { sprung } = world
    if (!sprung) return
    const t = (now() - sprung.at) / 1000 / RINGS_FOR
    if (t < 0 || t > 1) {
      if (moving.current !== null) place(moving.current, 0)
      moving.current = null
      return
    }
    if (moving.current !== null && moving.current !== sprung.spring) place(moving.current, 0)
    moving.current = sprung.spring
    place(sprung.spring, Math.cos(t * Math.PI * 5) * 0.55 * (1 - t) ** 2)
  })

  return <instancedMesh ref={ref} args={[g, m, SPRINGS.length]} castShadow receiveShadow />
}
