"use client"

import { useRef, type ComponentType } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { approachPoint, FOOTPRINT } from "@/lib/walk"
import type { Landmark, Place } from "@/lib/world"
import { Arcade } from "./parts/arcade"
import { BigTree } from "./parts/big-tree"
import { Cactus } from "./parts/cactus"
import { House } from "./parts/house"
import { Lighthouse } from "./parts/lighthouse"
import { Mailbox } from "./parts/mailbox"
import type { PartProps } from "./parts/place-fx"
import { Piano } from "./parts/piano"
import { Pole } from "./parts/pole"
import { Printer } from "./parts/printer"
import { Windmill } from "./parts/windmill"
import { tapAllowed, walkTo, world, worldStore } from "./store"
import { heightAt, type Pad } from "./terrain"

/** Every landmark is built facing +z; this turns it to face the landing spot. */
function faceCentre([x, z]: [number, number]) {
  return Math.atan2(-x, -z)
}

const MODEL: Record<Landmark, ComponentType<PartProps>> = {
  pole: Pole,
  printer: Printer,
  mailbox: Mailbox,
  house: House,
  tree: BigTree,
  cactus: Cactus,
  windmill: Windmill,
  lighthouse: Lighthouse,
  arcade: Arcade,
  piano: Piano,
}

export function Places({ places, pads }: { places: Place[]; pads: Pad[] }) {
  return (
    <>
      {places.map((p) => (
        <PlaceMarker key={p.id} place={p} y={heightAt(p.position[0], p.position[1], pads)} />
      ))}
    </>
  )
}

function PlaceMarker({ place, y }: { place: Place; y: number }) {
  const Model = MODEL[place.landmark]
  const ring = useRef<THREE.Mesh>(null)
  const lift = useRef<THREE.Group>(null)
  const go = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    // A finger lifting after turning the camera isn't a tap on the place under it.
    if (!tapAllowed()) return
    walkTo(place.id, approachPoint(place.position, place.landmark, world.pos))
  }

  useFrame((state, dt) => {
    const near = worldStore.get().near === place.id
    const m = ring.current?.material as THREE.MeshBasicMaterial | undefined
    if (m) {
      const target = near ? 0.85 : 0.28
      m.opacity += (target - m.opacity) * Math.min(1, dt * 6)
      const s = 1 + (near ? Math.sin(state.clock.elapsedTime * 4) * 0.04 : 0)
      ring.current!.scale.setScalar(s)
    }
    if (lift.current) {
      const target = near ? 1.04 : 1
      lift.current.scale.setScalar(lift.current.scale.x + (target - lift.current.scale.x) * Math.min(1, dt * 8))
    }
  })

  const r = FOOTPRINT[place.landmark] + 0.9

  return (
    <group position={[place.position[0], y, place.position[1]]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.04} renderOrder={2}>
        <ringGeometry args={[r - 0.18, r, 64]} />
        <meshBasicMaterial color={place.accent} transparent opacity={0.28} depthWrite={false} toneMapped={false} />
      </mesh>
      <group
        ref={lift}
        rotation-y={faceCentre(place.position)}
        onClick={go}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <Model id={place.id} accent={place.accent} />
      </group>
    </group>
  )
}
