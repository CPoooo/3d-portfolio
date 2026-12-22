/**
 * Tiny store shared by the DOM and the WebGL world.
 * The scene mutates the hot fields every frame without React; the DOM subscribes
 * only to the few fields it shows (who you're standing next to, which card is open).
 * No three.js imports, so DOM components can use it cheaply.
 */
import type { Vec2 } from "@/lib/walk"

type Snapshot = { near: string | null; open: string | null; moved: boolean; landed: boolean }

const listeners = new Set<() => void>()
let snapshot: Snapshot = { near: null, open: null, moved: false, landed: false }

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
  /** When the last pinch ended, so the lifted fingers don't count as a tap. */
  pinchAt: 0,
  /** Scenery the explorer walks around (trees, mesas, palms), filled in by the scatter. */
  props: [] as { position: Vec2; radius: number }[],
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
}

/** Ask the character to walk to a place and open it on arrival. */
export function walkTo(id: string, target: Vec2) {
  world.goal = id
  world.target = target
  worldStore.markMoved()
}

/** Walk somewhere with no place to open. */
export function walkToPoint(target: Vec2) {
  world.goal = null
  world.target = target
  worldStore.markMoved()
}
