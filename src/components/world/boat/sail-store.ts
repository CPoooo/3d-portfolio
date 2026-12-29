/**
 * What the boat and the rest of the world share, changed every frame without
 * React, like `world` in ../store. No three.js.
 */
import { resolveCollisions, type Vec2 } from "@/lib/walk"
import { CHART_EDGE } from "../chart/isles"
import { atAnchor, clearDeck, deck } from "../deck/deck-state"
import { world, worldStore } from "../store"
import { floatOn, landingSpot, type Boat, type Float } from "./boat"
import { shoreAt, type Water } from "./sea"
import { takeOver, type SeaView } from "./sea-camera"

/** Where the boat waits: a stretch of the coast with nothing built on it, in the world's angles (0 is -z, clockwise). */
export const MOORING_ANGLE = 2.35
/** How close the explorer stands to be asked aboard. Far enough to reach the boat from the grass wherever you left it (see landingSpot). */
export const BOARD_REACH = 6.5

export const sea = {
  /** The explorer is in the boat: the boat steers, and carries them. */
  aboard: false,
  /** 0 on land, 1 at sea: blends the camera and raises the swell. */
  blend: 0,
  boat: { x: 0, z: 0, heading: 0, speed: 0, turn: 0 } as Boat,
  float: { y: 0, pitch: 0, roll: 0 } as Float,
  water: { coasts: [], edge: CHART_EDGE, t: 0, swell: 0 } as Water,
  view: null as SeaView | null,
  /** From where the explorer now stands back to where they were before stepping in or out. See viewPos. */
  hop: [0, 0] as Vec2,
  /** The camera yaw this module last set, so a different one means the visitor turned the view. */
  yaw: 0,
}

/** Put the boat in the water. Called once, when the island's shape is known. */
export function launch(boat: Boat, coasts: Water["coasts"]) {
  Object.assign(sea.boat, boat)
  sea.water.coasts = coasts
  sea.float = floatOn(sea.boat, sea.water)
}

/** How much of the hop between beach and boat is still to go: 1 just after stepping, then 0. */
export function hopShare() {
  return sea.aboard ? 1 - sea.blend : sea.blend
}

/** Where the camera takes the explorer to be: it glides across the hop instead of cutting. */
export function viewPos(): Vec2 {
  const k = hopShare()
  return [world.pos[0] + sea.hop[0] * k, world.pos[1] + sea.hop[1] * k]
}

/** Move the explorer between beach and boat, keeping the camera where it is this instant. */
function step(aboard: boolean, to: Vec2) {
  const from = viewPos()
  sea.aboard = aboard
  world.pos = to
  // Changing your mind halfway leaves part of the hop: scale what's left so nothing jumps.
  const k = Math.max(0.05, hopShare())
  sea.hop = [(from[0] - to[0]) / k, (from[1] - to[1]) / k]
  world.target = null
  world.goal = null
  world.pendingOpen = null
}

/** In the boat this instant, wherever it lies: for arriving by air, with nothing to hop across. */
export function putAboard() {
  sea.aboard = true
  settle(1)
  sea.view = takeOver(sea.boat, world.view.yaw)
  sea.yaw = world.view.yaw
}

export function putAshore() {
  sea.aboard = false
  settle(0)
}

function settle(blend: number) {
  clearDeck()
  sea.blend = blend
  sea.hop = [0, 0]
  sea.boat.speed = sea.boat.turn = 0
  sea.water.swell = blend
  sea.float = floatOn(sea.boat, sea.water)
}

/** Beaches with ground to walk on. For now that is the first, the home island. */
const landable = () => sea.water.coasts.slice(0, 1)

/** Is the explorer close enough to get in? */
export function canBoard() {
  return !sea.aboard && Math.hypot(world.pos[0] - sea.boat.x, world.pos[1] - sea.boat.z) <= BOARD_REACH
}

export function board() {
  if (!canBoard()) return
  step(true, [sea.boat.x, sea.boat.z])
  sea.view = takeOver(sea.boat, world.view.yaw)
  sea.yaw = world.view.yaw
  worldStore.setNear(null)
}

/** Step out onto the nearest beach. False if there is none in reach, or the boat is still moving. */
export function stepAshore() {
  const spot: Vec2 | null = sea.aboard ? landingSpot(sea.boat, landable()) : null
  if (!spot) return false
  // Beside a palm, never inside it.
  step(false, resolveCollisions(spot, world.props))
  sea.boat.speed = 0
  sea.boat.turn = 0
  return true
}

/** Room for the deck to fold out, and slow enough to stop. */
const ANCHOR = { room: 4.6, speed: 3.4 } as const

export function canAnchor() {
  const { boat, water } = sea
  if (!sea.aboard || !deck.run || sea.blend < 0.98 || Math.abs(boat.speed) > ANCHOR.speed) return false
  return water.coasts.every((c) => Math.hypot(boat.x - c.x, boat.z - c.z) - shoreAt(c, Math.atan2(boat.x - c.x, -(boat.z - c.z))) > ANCHOR.room)
}

/* ------------------------------------------------------------------ prompt */

/** What the visitor can do about the boat right now, for the button on screen. */
export type Offer = "board" | "ashore" | "anchor" | "deck" | null

let offer: Offer = null
const listeners = new Set<() => void>()

/** Called every frame; React only hears about it when the answer changes. */
export function refreshOffer(ready = true) {
  const next: Offer = !ready ? null : canBoard() ? "board" : !sea.aboard ? null : atAnchor() ? "deck" : landingSpot(sea.boat, landable()) ? "ashore" : canAnchor() ? "anchor" : null
  if (next === offer) return
  offer = next
  listeners.forEach((l) => l())
}

export const offerStore = {
  get: () => offer,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}
