/** What the deck is doing, changed every frame without React. On its own here so that the boat can read it before the deck has been downloaded. */
import type { Vec2 } from "@/lib/walk"
import type * as THREE from "three"
import type { Shape } from "../travel/flight"
import type { StationId } from "./deck"

export type Doing = "spyglass" | "rod" | "chair" | "paint" | null

/** What the deck does for the boat each frame, once it is here. */
export type DeckRun = {
  /** Walk, fold, fish and all the rest. Call it after the boat has moved and floated. */
  step: (dt: number) => void
  /** Stand the figure where it is on the deck. */
  place: (figure: THREE.Object3D) => void
  /** Take the camera while the spyglass is up. False if it isn't. */
  lens: (camera: THREE.PerspectiveCamera, size: { width: number; height: number }) => boolean
  /** The deck as a sheet for the paper plane. */
  shape: Shape
}

export const deck = {
  /** At anchor, or on the way there. */
  down: false,
  /** 0 is the boat, 1 the whole deck. */
  open: 0,
  pos: [0, 0] as Vec2,
  /** Which way the explorer faces, from the bow. */
  heading: 0,
  /** Where a tap sent them, and what to use there. */
  target: null as { pos: Vec2; use: StationId | null } | null,
  doing: null as Doing,
  music: false,
  /** Pinched in the spyglass: 1 is as it was picked up. */
  power: 1,
  /** 0 is the usual camera, 1 is the spyglass. They swap at the half, behind a closed iris. */
  look: 0,
  /** 0 is the sea, 1 is the paint table: the camera makes room for it. */
  shop: 0,
  /** Set when the deck has been downloaded. */
  run: null as DeckRun | null,
}

/** Is the spyglass what you see through right now? */
export const peering = () => deck.look >= 0.5

/** Nobody steers while any of the deck is out. */
export const atAnchor = () => deck.down || deck.open > 0 || deck.doing === "paint"

/** The deck put away at once: for flying off, or stepping out of the world. */
export function clearDeck() {
  Object.assign(deck, { down: false, open: 0, target: null, doing: null, music: false, look: 0, shop: 0 })
}
