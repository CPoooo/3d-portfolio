/**
 * Tiny store shared by the DOM and the WebGL world.
 * The scene mutates the hot fields every frame without React; the DOM subscribes
 * only to the few fields it shows (who you're standing next to, which card is open).
 * No three.js imports, so DOM components can use it cheaply.
 */
import type { LensPartId } from "@/content/lens"
import type { ArrivalStage } from "@/lib/arrival"
import type { Ball } from "@/lib/ball"
import type { Blocker, View } from "@/lib/camera"
import { JUMP_BUFFER } from "@/lib/jump"
import type { Obstacle, Vec2 } from "@/lib/walk"

type Snapshot = {
  near: string | null
  open: string | null
  /** The toy the explorer is beside, and the one they are using (content/toys.ts). */
  nearToy: string | null
  toy: string | null
  moved: boolean
  landed: boolean
  /** Something fills the screen in front of the world (the big map, a game), so the scene stops rendering behind it. */
  covered: boolean
  /** The piano is open: the island's own music makes way for it. */
  hushed: boolean
  /** The piano floats over the island, which stays alive behind it, so every button and name over the world steps aside. */
  bare: boolean
  /** How far the world has loaded, for the arrival screen (spec 11). */
  stage: ArrivalStage
  /** The code lens is on (spec 40): the windmill can be opened up. */
  lens: boolean
  /** It couldn't be downloaded, so its button goes. */
  lensFailed: boolean
  /** The part of the windmill whose code is open. */
  part: LensPartId | null
  /** Numbers the visitor has changed in that code, by name. Gone when the lens closes. */
  tuned: Readonly<Record<string, number>>
  /** High enough up for the glider to open, or already gliding. */
  aloft: boolean
  /** They have opened the glider in this visit, so nobody needs to be told how. */
  glided: boolean
}

const UNTUNED = {}
const realClock = () => performance.now()
let readClock = realClock

/** The world's time in ms. Beats, cards and taps all read this, so a test that steps the world steps them too. */
export const now = () => readClock()

/** Run the world on another clock (the probe's), or on the real one again with no argument. */
export function setClock(read = realClock) {
  readClock = read
}

const listeners = new Set<() => void>()
let snapshot: Snapshot = { near: null, open: null, nearToy: null, toy: null, moved: false, landed: false, covered: false, hushed: false, bare: false, stage: "page", lens: false, lensFailed: false, part: null, tuned: UNTUNED, aloft: false, glided: false }

export const world = {
  /** Character position on the ground. */
  pos: [0, 0] as Vec2,
  heading: 0,
  /** How far off the ground a jump, or the drop from the sky, has the explorer. */
  height: 0,
  /** The height the feet stand at: the ground's, or a little under the surface where the explorer floats. */
  feet: 0,
  /** How deep in the sea they are: 0 dry, 1 floating (lib/water.ts). */
  wet: 0,
  /** The height the camera stands on. It follows `feet`, eased. */
  base: 0,
  /** Seconds a press of jump is still good for. See jumpFrame. */
  jump: 0,
  /** The beach ball, once it is on the island. `squash` is 1 as someone lands on it. */
  ball: null as (Ball & { squash: number }) | null,
  /** The glider is open. */
  gliding: false,
  /** The last spring they stood on (content/sparks.ts), and when it threw them (now(), in ms). */
  sprung: null as { spring: number; at: number } | null,
  /** Where a tap asked the character to go. */
  target: null as Vec2 | null,
  /** A place to open on arrival. */
  goal: null as string | null,
  /** A toy to use on arrival, and where to stand for it. */
  toyGoal: null as { id: string; stand: Vec2 } | null,
  held: new Set<string>(),
  speed: 0,
  /** Camera zoom from pinch or wheel (1 = default). See clampZoom. */
  zoom: 1,
  /** Where a swipe has turned the camera. See turnView. */
  view: { yaw: 0, tilt: 0 } as View,
  /** When a finger last turned or zoomed the camera, so lifting it doesn't count as a tap. A real tap clears it. See tapAllowed. */
  dragAt: -Infinity,
  /** Scenery the explorer walks around (trees, mesas, palms), filled in by the scatter. */
  props: [] as Obstacle[],
  /** Scenery tall enough to block the lens, also from the scatter (spec 07 lift). */
  tall: [] as Blocker[],
  /** The place playing its arrival beat and when it started (now(), in ms). Spec 08. */
  beat: null as { id: string; at: number } | null,
  /** A card waiting for its beat to finish, and when it is due. */
  pendingOpen: null as { id: string; at: number } | null,
  /** Touch joystick (spec 17): unit direction on screen and speed as a multiple of WALK_SPEED. */
  stick: { dir: [0, 0] as Vec2, speed: 0 },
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
  setNearToy: (nearToy: string | null) => set({ nearToy }),
  useToy: (toy: string | null) => set({ toy }),
  markMoved: () => set({ moved: true }),
  markLanded: () => set({ landed: true }),
  setAloft: (aloft: boolean) => set({ aloft }),
  markGlided: () => set({ glided: true }),
  setCovered: (covered: boolean) => set({ covered }),
  /** What an open game asks of the world behind it. Nothing at all once it has closed. */
  setGame: ({ covered = false, hushed = false, bare = false } = {}) => set({ covered, hushed, bare }),
  setStage: (stage: ArrivalStage) => set({ stage }),
  /** Turn the code lens on or off. Off puts everything back, whatever was open or changed. On is a first move too, so the hint makes room. */
  setLens(lens: boolean) {
    // The explorer stops where it is, if the lens had sent it walking.
    if (snapshot.part) world.target = null
    set({ lens, part: null, tuned: UNTUNED, moved: snapshot.moved || lens })
  },
  failLens: () => set({ lens: false, lensFailed: true, part: null, tuned: UNTUNED }),
  /** Show a part's code. The explorer stops where it is: the view is about to leave it. */
  openPart(part: LensPartId) {
    if (!snapshot.part) {
      world.held.clear()
      world.target = world.goal = world.pendingOpen = null
    }
    set({ lens: true, part })
  },
  tune: (name: string, value: number) => set({ tuned: { ...snapshot.tuned, [name]: value } }),
}

/** With a part's code open, a tap anywhere else closes it and does nothing more. */
export function closeLens() {
  if (!snapshot.part) return false
  worldStore.setLens(false)
  // The ground answers when the finger lifts and a place answers the click after it. That click is the same tap.
  world.dragAt = now()
  return true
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

/** Ask for a jump: the space bar, or the button on a phone. */
export function askToJump() {
  if (!snapshot.open) world.jump = JUMP_BUFFER
}

/** Ask the character to walk to a place and open it on arrival. */
export function walkTo(id: string, target: Vec2) {
  if (closeLens()) return
  if (world.pendingOpen) {
    // Picking the place whose beat is playing skips to its card; picking another cancels it.
    if (world.pendingOpen.id === id) return void skipBeat()
    world.pendingOpen = null
  }
  world.goal = id
  world.target = target
  worldStore.markMoved()
}

/** Walk somewhere with no place to open. */
export function walkToPoint(target: Vec2) {
  if (closeLens()) return
  // A tap during a beat means "show me now", not "walk away".
  if (skipBeat()) return
  world.goal = null
  world.target = target
  worldStore.markMoved()
}

/** Walk over to a toy and use it. See useToy (toys/use-toy.ts) for what happens there. */
export function goToToy(id: string, stand: Vec2) {
  walkToPoint(stand)
  // The tap may have closed something else instead.
  if (world.target === stand) world.toyGoal = { id, stand }
}
