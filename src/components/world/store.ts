/**
 * Tiny store shared by the DOM and the WebGL world.
 * The scene mutates the hot fields every frame without React; the DOM subscribes
 * only to the few fields it shows (who you're standing next to, which card is open).
 * No three.js imports, so DOM components can use it cheaply.
 */
import type { ArrivalStage } from "@/lib/arrival"
import type { Blocker, View } from "@/lib/camera"
import type { Vec2 } from "@/lib/walk"
import { CLOCK } from "./blockers"

type Snapshot = {
  near: string | null
  open: string | null
  moved: boolean
  landed: boolean
  /** Something fills the screen in front of the world (the big map, a game), so the scene stops rendering behind it. */
  covered: boolean
  /** How far the world has loaded, for the arrival screen (spec 11). */
  stage: ArrivalStage
}

const realClock = () => performance.now()
let readClock = realClock

/** The world's time in ms. Beats, cards and taps all read this, so a test that steps the world steps them too. */
export const now = () => readClock()

/** Run the world on another clock (the probe's), or on the real one again with no argument. */
export function setClock(read = realClock) {
  readClock = read
}

const listeners = new Set<() => void>()
let snapshot: Snapshot = { near: null, open: null, moved: false, landed: false, covered: false, stage: "page" }

export const world = {
  /** Character position on the ground. */
  pos: [0, 0] as Vec2,
  heading: 0,
  /** Where a tap asked the character to go. */
  target: null as Vec2 | null,
  /** A place to open on arrival. */
  goal: null as string | null,
  held: new Set<string>(),
  speed: 0,
  /** Camera zoom from pinch or wheel (1 = default). See clampZoom. */
  zoom: 1,
  /** Where a swipe has turned the camera. See turnView. */
  view: { yaw: 0, tilt: 0 } as View,
  /** When a finger last turned or zoomed the camera, so lifting it doesn't count as a tap. A real tap clears it. See tapAllowed. */
  dragAt: -Infinity,
  /** Scenery the explorer walks around (trees, mesas, palms), filled in by the scatter. */
  props: [] as { position: Vec2; radius: number }[],
  /** Scenery tall enough to block the lens, also from the scatter (spec 07 lift). */
  tall: [] as Blocker[],
  /** The place playing its arrival beat and when it started (now(), in ms). Spec 08. */
  beat: null as { id: string; at: number } | null,
  /** A card waiting for its beat to finish, and when it is due. */
  pendingOpen: null as { id: string; at: number } | null,
  /** Touch joystick (spec 17): unit direction on screen and speed as a multiple of WALK_SPEED. */
  stick: { dir: [0, 0] as Vec2, speed: 0 },
  /** The finger on the face of the clock in the square. It turns the day, so it doesn't turn the camera. */
  dialFinger: null as number | null,
  /** The explorer went to the clock in the square, so the camera leans in while they stand there. Setting off ends it. */
  atClock: false,
}

/** How long after a camera drag a tap is still taken for its fingers lifting. */
const TAP_GUARD_MS = 350

/** Is this tap a real one, not a finger lifting after it turned or zoomed the camera? */
export function tapAllowed(at = now()) {
  return at - world.dragAt >= TAP_GUARD_MS
}

function set(patch: Partial<Snapshot>) {
  const next = { ...snapshot, ...patch }
  if (Object.keys(next).every((k) => next[k as keyof Snapshot] === snapshot[k as keyof Snapshot])) return
  snapshot = next
  listeners.forEach((l) => l())
}

export const worldStore = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  get: () => snapshot,
  setNear: (id: string | null) => set({ near: id }),
  open: (id: string | null) => set({ open: id }),
  markMoved: () => set({ moved: true }),
  markLanded: () => set({ landed: true }),
  setCovered: (covered: boolean) => set({ covered }),
  setStage: (stage: ArrivalStage) => set({ stage }),
}

/**
 * Arrive at a place: play its beat, then open its card after `delayMs`.
 * With no delay the card opens at once and the beat plays behind it.
 */
export function arrive(id: string, delayMs: number, at = now()) {
  // Asking again for a card that's already waiting just skips to it.
  if (world.pendingOpen?.id === id) return void skipBeat()
  world.beat = { id, at }
  if (delayMs > 0) {
    world.pendingOpen = { id, at: at + delayMs }
  } else {
    world.pendingOpen = null
    worldStore.open(id)
  }
}

/** Open a card that is waiting for its beat right now (a tap during the beat). */
export function skipBeat() {
  const p = world.pendingOpen
  if (!p) return false
  world.pendingOpen = null
  worldStore.open(p.id)
  return true
}

/** Open the waiting card if its beat is over. Called every frame. */
export function openIfDue(at = now()) {
  if (world.pendingOpen && at >= world.pendingOpen.at) skipBeat()
}

/** Ask the character to walk to a place and open it on arrival. */
export function walkTo(id: string, target: Vec2) {
  if (world.pendingOpen) {
    // Picking the place whose beat is playing skips to its card; picking another cancels it.
    if (world.pendingOpen.id === id) return void skipBeat()
    world.pendingOpen = null
  }
  world.goal = id
  world.target = target
  world.atClock = false
  worldStore.markMoved()
}

/** Go and stand by the clock in the square. */
export function visitClock() {
  walkToPoint(CLOCK.stand)
  world.atClock = world.target === CLOCK.stand
}

/** Walk somewhere with no place to open. */
export function walkToPoint(target: Vec2) {
  // A tap during a beat means "show me now", not "walk away".
  if (skipBeat()) return
  world.goal = null
  world.target = target
  world.atClock = false
  worldStore.markMoved()
}
