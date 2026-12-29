"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import type { Instance } from "./scatter"
import { world } from "./store"

/** Within this of the explorer a thing is drawn whichever way the camera looks, because its shadow may fall into view. */
const NEAR = 26
/** The camera sees this far past the edges of the screen, so nothing pops up when it turns. */
const MARGIN = 9
/** Looked through again once the explorer has gone this far or the camera has turned this much (as a cosine). */
const MOVED = 2
const TURNED = Math.cos(0.05)

/**
 * Many copies of one thing spread over the big land: only those in view are drawn, the near ones with a shadow.
 * Two draw calls and a shadow at most, however many there are.
 */
export function Herd({
  items,
  geometry,
  far: simple,
  material,
  reach,
}: {
  items: Instance[]
  geometry: THREE.BufferGeometry
  /** A plainer one for those far off. Without it all are drawn alike, in one go, and none throws a shadow. */
  far?: THREE.BufferGeometry
  material: THREE.Material
  /** Further from the camera than this, they are too small to draw. */
  reach: number
}) {
  const near = useRef<THREE.InstancedMesh>(null)
  const far = useRef<THREE.InstancedMesh>(null)
  const baked = useMemo(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    return items.map((it) => ({
      at: new THREE.Vector3(...it.p),
      matrix: m.compose(new THREE.Vector3(...it.p), q.setFromEuler(e.set(it.lean ?? 0, it.r ?? 0, 0, "YXZ")), new THREE.Vector3(...it.s)).clone(),
      color: new THREE.Color(it.color ?? "#ffffff"),
    }))
  }, [items])
  const last = useRef({ at: new THREE.Vector3(Infinity, 0, 0), way: new THREE.Vector3(), of: null as unknown })
  const scratch = useMemo(() => ({ way: new THREE.Vector3(), view: new THREE.Frustum(), m: new THREE.Matrix4(), ball: new THREE.Sphere() }), [])

  useFrame(({ camera }) => {
    if (!near.current) return
    const { way, view, m, ball } = scratch
    const l = last.current
    camera.getWorldDirection(way)
    if (l.of === baked && l.at.distanceToSquared(camera.position) < MOVED * MOVED && l.way.dot(way) > TURNED) return
    l.at.copy(camera.position)
    l.way.copy(way)
    l.of = baked
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const [x, z] = world.pos
    let [n, f] = [0, 0]
    for (const { at, matrix, color } of baked) {
      const close = Math.hypot(at.x - x, at.z - z) < NEAR
      if (!close) {
        if (at.distanceToSquared(camera.position) > reach * reach) continue
        ball.center.copy(at)
        ball.radius = MARGIN
        if (!view.intersectsSphere(ball)) continue
      }
      const beside = close || !far.current
      const mesh = beside ? near.current : far.current!
      const i = beside ? n++ : f++
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    }
    for (const [mesh, count] of [[near.current, n], [far.current, f]] as const) {
      if (!mesh) continue
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh ref={near} args={[geometry, material, items.length]} castShadow={!!simple} receiveShadow frustumCulled={false} />
      {simple && <instancedMesh ref={far} args={[simple, material, items.length]} frustumCulled={false} />}
    </>
  )
}
