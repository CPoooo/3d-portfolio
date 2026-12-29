"use client"

import { useEffect } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"

import type { ToySpot } from "@/content/toys"
import { besideToy, toyReach } from "@/lib/toys"
import { dist } from "@/lib/walk"
import { goToToy, tapAllowed, world, worldStore } from "../store"

/** Close enough to where the explorer stands to use it. A pebble in the way shouldn't matter. */
const ARRIVED = 0.6

/**
 * What every toy with a place shares: the button when the explorer is near, the walk to it after a tap,
 * and letting go of it when they walk off. Answers what goes on the model.
 */
export function useToy(toy: ToySpot) {
  const { id } = toy
  useEffect(
    () => () => {
      if (worldStore.get().nearToy === id) worldStore.setNearToy(null)
      if (worldStore.get().toy === id) worldStore.useToy(null)
    },
    [id]
  )

  useFrame(() => {
    const { nearToy, toy: using, open } = worldStore.get()
    const near = !open && dist(world.pos, toy.position) < toyReach(toy)
    if (near !== (nearToy === id)) worldStore.setNearToy(near ? id : null)

    // A tap somewhere else, the stick or a walking key: they have had enough of it.
    if (using === id && (world.target || world.stick.speed > 0 || world.held.size > 0 || open)) worldStore.useToy(null)

    if (world.toyGoal?.id !== id) return
    if (world.target === world.toyGoal.stand) return
    const there = !world.target && dist(world.pos, world.toyGoal.stand) < ARRIVED
    world.toyGoal = null
    if (!there) return
    world.heading = Math.atan2(toy.position[0] - world.pos[0], toy.position[1] - world.pos[1])
    worldStore.useToy(id)
  })

  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (tapAllowed() && worldStore.get().toy !== id) goToToy(id, besideToy(toy, toy.stand))
    },
    onPointerOver: () => void (document.body.style.cursor = "pointer"),
    onPointerOut: () => void (document.body.style.cursor = ""),
  }
}
