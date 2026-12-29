/**
 * Going somewhere at once, from anywhere. `fly` takes a spot; the plane, the
 * camera and the cloud follow from it. It knows nothing about boats: whoever
 * has something else to move does it in `swap`, which runs behind the cloud.
 */
import type { Vec2 } from "@/lib/walk"
import { world, worldStore } from "../store"
import { CUT, FLIGHT_SECONDS, momentAt, PLAIN, SHEET, SKIP_TO, type Moment, type Shape } from "./flight"

/** Somewhere to stand, and which way to face. `up` is how far above the ground or the still water. */
export type Spot = { pos: Vec2; heading: number; up?: number }

type Trip = {
  t: number
  from: Spot
  to: Spot
  /** No motion: a short fade in place of the flight. */
  plain: boolean
  cut: boolean
  /** What the sheet is before it folds, and after it lands. */
  before: Shape
  after: Shape
  swap?: () => void
  done?: () => void
}

export type Plan = { to: Spot; /** Height above the still water it leaves from. */ up?: number; before?: Shape; after?: Shape; swap?: () => void; done?: () => void }

export const travel = {
  trip: null as Trip | null,
  moment: momentAt(0) as Moment,
}

const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

/** For React: whether a trip is under way. */
export const travelStore = {
  get: () => travel.trip !== null,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

/** They asked their device for less motion. */
export const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches

/** Leave for a spot. Does nothing while already on the way. */
export function fly({ to, up, before = SHEET, after = SHEET, swap, done }: Plan, plain = calm()) {
  if (travel.trip) return false
  worldStore.open(null)
  world.target = null
  world.goal = null
  world.pendingOpen = null
  // Away from the camera, so the plane flies into the picture.
  travel.trip = { t: 0, from: { pos: [...world.pos], heading: world.view.yaw + Math.PI, up }, to, plain, cut: false, before, after, swap, done }
  travel.moment = momentAt(0, plain)
  tell()
  return true
}

/** Straight to the landing. */
export function skip() {
  const { trip } = travel
  if (trip && !trip.plain && trip.t < SKIP_TO) trip.t = Math.max(trip.t, SKIP_TO - 1e-4)
}

/** Move the trip on by `dt` and put the explorer on the plane. Call it before anything that follows the explorer. */
export function stepTrip(dt: number) {
  const { trip } = travel
  if (!trip) return
  trip.t += dt
  if (!trip.cut && trip.t >= (trip.plain ? PLAIN.cut : CUT)) {
    trip.cut = true
    // A slow frame must not land it before anyone has seen it arrive.
    trip.t = Math.min(trip.t, trip.plain ? PLAIN.cut : Math.max(CUT, Math.min(trip.t, SKIP_TO)))
    world.heading = trip.to.heading
    world.view = { ...world.view, yaw: trip.to.heading + Math.PI }
    world.height = 0
    trip.swap?.()
  }
  travel.moment = momentAt(trip.t, trip.plain)
  const spot = trip.cut ? trip.to : trip.from
  world.pos = [spot.pos[0] + Math.sin(spot.heading) * travel.moment.along, spot.pos[1] + Math.cos(spot.heading) * travel.moment.along]
  if (!trip.cut) world.heading = trip.from.heading
  if (trip.t < (trip.plain ? PLAIN.seconds : FLIGHT_SECONDS)) return
  world.pos = [...trip.to.pos]
  travel.trip = null
  trip.done?.()
  tell()
}

/** The card the plane is folded from. Whoever has colours of their own hands them over. */
export const sheetCard = { main: null as string | null, stripe: null as string | null, edge: null as string | null, version: 0 }
export function dressPlane(card: { main: string; stripe: string; edge: string }) {
  Object.assign(sheetCard, card, { version: sheetCard.version + 1 })
}

/** True while the plane has the explorer, so nobody walks. */
export const flying = () => travel.trip !== null

/* -------------------------------------------------------------------- home */

let home: Spot = { pos: [0, 3.4], heading: 0 }
/** Extra things to do when going home, such as parking the boat. They run behind the cloud. */
const homeward = new Set<() => void>()

/** Where home is. The island that owns the front door sets it once. */
export function setHome(spot: Spot) {
  home = spot
}

export function onGoingHome(swap: () => void) {
  homeward.add(swap)
  return () => void homeward.delete(swap)
}

/** Home, from anywhere: on foot, at sea, on another island. */
export function flyHome(craft: Pick<Plan, "before" | "up"> = {}) {
  return fly({ ...craft, to: home, swap: () => homeward.forEach((f) => f()) })
}
