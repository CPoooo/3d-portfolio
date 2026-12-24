"use client"

import { useRef } from "react"
import type { ThreeEvent } from "@react-three/fiber"

import { clampToIsland } from "@/lib/walk"
import { WALK_RADIUS } from "@/lib/world"
import { now, tapAllowed, walkToPoint } from "../store"

/** A tap (not a drag) on the ground walks the character there. */
export function useGroundTap() {
  const down = useRef<{ x: number; y: number; t: number } | null>(null)
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      down.current = { x: e.clientX, y: e.clientY, t: now() }
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const d = down.current
      down.current = null
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || now() - d.t > 600) return
      if (!tapAllowed()) return
      e.stopPropagation()
      walkToPoint(clampToIsland([e.point.x, e.point.z], WALK_RADIUS))
    },
  }
}
