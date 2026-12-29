"use client"

import { Component, lazy, Suspense, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react"
import { useFrame } from "@react-three/fiber"

import { ROAMING_TOYS, TOYS, type RoamingToyId, type SpotToyId, type ToySpot } from "@/content/toys"
import { dist } from "@/lib/walk"
import type { Instance } from "../scatter"
import { world, worldStore } from "../store"
import type { Pad } from "../terrain"

export type ToyProps = { flowers: Instance[]; pads: Pad[] }

const SPOT_TOYS: Record<SpotToyId, ComponentType<ToyProps & { toy: ToySpot }>> = {
  "soft-serve": lazy(() => import("./soft-serve")),
  anthill: lazy(() => import("./anthill")),
}
const FREE_TOYS: Record<RoamingToyId, ComponentType<ToyProps>> = {
  butterfly: lazy(() => import("./butterfly")),
}

/** A toy is built when the explorer comes this near (or its own `near`), and taken away a little farther out, so a step back and forth isn't a rebuild. */
const [NEAR, AWAY] = [30, 4]

/** The island's toys (content/toys.ts). None of them is downloaded before the explorer has landed, nor before it is near. */
export function Toys(props: ToyProps) {
  const landed = useSyncExternalStore(worldStore.subscribe, hasLanded, hasLanded)
  if (!landed) return null
  return (
    <>
      {ROAMING_TOYS.map((id) => {
        const Toy = FREE_TOYS[id]
        return (
          <ToyBoundary key={id}>
            <Toy {...props} />
          </ToyBoundary>
        )
      })}
      {TOYS.map((toy) => (
        <WhenNear key={toy.id} toy={toy} {...props} />
      ))}
    </>
  )
}
const hasLanded = () => worldStore.get().landed

function WhenNear({ toy, ...props }: ToyProps & { toy: (typeof TOYS)[number] }) {
  const [near, setNear] = useState(false)
  useFrame(() => {
    const r = (toy as ToySpot).near ?? NEAR
    const now = dist(world.pos, toy.position) < (near ? r + AWAY : r)
    if (now !== near) setNear(now)
  })
  const Toy = SPOT_TOYS[toy.id]
  return (
    near && (
      <ToyBoundary>
        <Toy toy={toy} {...props} />
      </ToyBoundary>
    )
  )
}

/** A toy that can't be downloaded, or breaks, is a toy less. The island carries on. */
class ToyBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : <Suspense fallback={null}>{this.props.children}</Suspense>
  }
}
