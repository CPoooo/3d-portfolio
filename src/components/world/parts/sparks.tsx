"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { SPARKS } from "@/content/sparks"
import { say } from "@/lib/sound"
import { sparks } from "@/lib/sparks"
import { landAt } from "../land"
import { now, world } from "../store"
import type { Pad } from "../terrain"
import { blobTexture, wind } from "../wind"

const GOLD = "#ffc531"
/** How near the explorer's chest has to come, and seconds a found one takes to fly up and go out. */
const TOUCH = 1.9
const CHEST = 1
const GOES_IN = 0.6

/** The sparks to find: small gold lights that turn in the air. Where they hang is in content/sparks.ts. */
export function Sparks({ pads }: { pads: Pad[] }) {
  const core = useRef<THREE.InstancedMesh>(null)
  const halo = useRef<THREE.InstancedMesh>(null)
  const spots = useMemo(() => SPARKS.map(([x, z, up]) => new THREE.Vector3(x, landAt(x, z, pads) + up, z)), [pads])
  const shape = useMemo(() => ({ core: new THREE.OctahedronGeometry(0.34, 0).scale(0.8, 1.25, 0.8), halo: new THREE.PlaneGeometry(2.3, 2.3) }), [])
  const mats = useMemo(
    () => ({
      core: new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }),
      halo: new THREE.MeshBasicMaterial({ color: "#ffb52e", alphaMap: blobTexture(), transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, fog: false }),
    }),
    []
  )
  const went = useRef(new Map<number, number>())
  const scratch = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), p: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), [])

  useFrame(({ camera }) => {
    if (!core.current || !halo.current) return
    const { m, q, s, p, up } = scratch
    const [x, z] = world.pos
    const chest = world.feet + world.height + CHEST
    const time = wind.uTime.value
    const found = sparks.get()
    let n = 0
    spots.forEach((at, i) => {
      if (!found.has(i) && Math.hypot(at.x - x, at.z - z, at.y - chest) < TOUCH) {
        went.current.set(i, now())
        sparks.find(i)
        say("spark")
      }
      const gone = went.current.has(i) ? (now() - went.current.get(i)!) / 1000 / GOES_IN : 1
      if (sparks.get().has(i) && gone >= 1) return
      const going = sparks.get().has(i) ? gone : 0
      p.copy(at)
      p.y += Math.sin(time * 1.6 + i) * 0.14 + going * 2.4
      const k = (1 + going * 0.7) * (1 - going ** 3)
      core.current!.setMatrixAt(n, m.compose(p, q.setFromAxisAngle(up, time * 1.8 + i + going * 14), s.setScalar(k)))
      halo.current!.setMatrixAt(n, m.compose(p, camera.quaternion, s.setScalar(k * (0.92 + Math.sin(time * 3 + i) * 0.08))))
      n++
    })
    for (const mesh of [core.current, halo.current]) {
      mesh.count = n
      mesh.visible = n > 0
      mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh ref={core} args={[shape.core, mats.core, SPARKS.length]} frustumCulled={false} />
      <instancedMesh ref={halo} args={[shape.halo, mats.halo, SPARKS.length]} frustumCulled={false} renderOrder={4} />
    </>
  )
}
