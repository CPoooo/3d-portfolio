"use client"

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import type * as THREE from "three"

import type { LensPartId } from "@/content/lens"
import { MILL_TOUCH, partAtHeight } from "@/lib/code-lens"
import { tapAllowed, worldStore } from "../store"
import { makeLens, PIECES } from "./make-lens"

const { subscribe, get } = worldStore
const isPiece = (name: string): name is LensPartId => (PIECES as string[]).includes(name)
/** The finger is on the windmill, not on the ground behind it. */
const keep = (e: ThreeEvent<PointerEvent>) => e.stopPropagation()

/** The windmill as its own code (spec 40): what is touched, and the frame. The rest is in make-lens.ts. */
export default function CodeLens() {
  const { gl, scene } = useThree()
  const { lens: on, part, tuned } = useSyncExternalStore(subscribe, get, get)
  const [lens] = useState(() => makeLens(gl, scene.getObjectByName("windmill")!))
  const edge = useRef<THREE.Mesh>(null)

  // The windmill stands before this in the tree, so by now its pieces already have their new shapes.
  const open = !!part
  useLayoutEffect(() => lens.dress(open, tuned), [lens, open, tuned])
  useEffect(() => lens.undress, [lens])

  useFrame(({ camera, size }, delta) => {
    const height = lens.frame(camera as THREE.PerspectiveCamera, size, delta)
    if (!edge.current) return
    edge.current.visible = height !== null
    if (height !== null) edge.current.position.y = height
  })

  /** The piece under the finger, or else the nearest: the legs are too thin to ask for a hit. */
  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (!tapAllowed()) return
    const piece = e.intersections.map((hit) => hit.object.name).find(isPiece)
    worldStore.openPart(piece ?? partAtHeight(e.point.y - lens.foot.y))
  }

  return (
    <group position={lens.foot} rotation-y={lens.facing}>
      {on && (
        // Never drawn, only touched. It takes the whole tap, so the ground behind the windmill doesn't get it too.
        <mesh position-y={MILL_TOUCH.height / 2} visible={false} onClick={pick} onPointerDown={keep} onPointerUp={keep}>
          <cylinderGeometry args={[MILL_TOUCH.radius, MILL_TOUCH.radius, MILL_TOUCH.height, 12]} />
        </mesh>
      )}
      <mesh ref={edge} rotation-x={Math.PI / 2} visible={false}>
        <torusGeometry args={[1.6, 0.03, 6, 48]} />
        <meshBasicMaterial color="#ffd76b" toneMapped={false} />
      </mesh>
    </group>
  )
}
