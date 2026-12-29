"use client"

import { Component, lazy, Suspense, useRef, useState, type ReactNode } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { world, worldStore } from "../store"

/** The computer behind the screen, and the flight into it. Nobody downloads it before they have moved. */
const LiveScreen = lazy(() => import("./live-screen"))

/** From this far the screen is worth switching on. The landing spot is inside it. */
const SWITCH_ON = 30

/** The arcade's big screen: `still` until the real game is there to take its place. It looks along +z, with its middle at 0. */
export function BigScreen({ still }: { still: ReactNode }) {
  const at = useRef<THREE.Group>(null)
  const [asked, setAsked] = useState(false)
  const [live, setLive] = useState(false)
  const [spot] = useState(() => new THREE.Vector3())

  useFrame(() => {
    if (asked || !at.current || !worldStore.get().moved) return
    at.current.getWorldPosition(spot)
    if (Math.hypot(spot.x - world.pos[0], spot.z - world.pos[1]) < SWITCH_ON) setAsked(true)
  })

  return (
    <group ref={at}>
      {!live && still}
      {asked && (
        <Boundary onFail={() => setLive(false)}>
          <Suspense fallback={null}>
            <LiveScreen onLive={() => setLive(true)} />
          </Suspense>
        </Boundary>
      )}
    </group>
  )
}

/** A screen that can't be downloaded or breaks costs the game on it, not the island. */
class Boundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
