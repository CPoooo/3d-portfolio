/**
 * The camera at sea, as pure functions. Same promise as on land (spec 07): it
 * is attached. Its place is worked out from the boat every frame, never chased,
 * so it can't trail behind or drift. What rocks is the boat. The camera keeps a
 * level horizon and never rises or falls with a wave.
 *
 * Three rules:
 * 1. Sailing, it sits behind the boat, so one thumb is enough. It trails the
 *    bow by a fixed share of the turn (SHOW_TURN), which lets you see the boat
 *    lean in. When the turn stops, so does the camera, on the same frame.
 * 2. Look around with the other hand and it stays where you put it, still
 *    turning with nothing. Up on the stick then sails to where you're looking.
 * 3. Keep sailing without touching the view and it takes its place behind the
 *    boat again, once and smoothly.
 */
import { cameraPose, PITCH_MAX, restingPitch, type Blocker, type Pose, type Shot } from "@/lib/camera"
import { angleDelta, type Vec2 } from "@/lib/walk"
import type { Boat } from "./boat"

const DEG = Math.PI / 180

/** Resting angle above the water. Lower than on land: at sea the view is the horizon and what's on it. */
export const SEA_PITCH: Record<Shot, number> = { portrait: 27 * DEG, landscape: 22 * DEG }
/** On land the view can go right down to the grass. Out here that would put the camera in a wave. */
export const SEA_PITCH_MIN = 14 * DEG
/** Further back than on land by this much, because the boat is longer than the explorer. */
export const SEA_BACK = 1.12

/** Seconds of turn the camera trails the bow by: at most about 13 degrees. */
export const SHOW_TURN = 0.18
/** Seconds of sailing after you last looked around before the camera starts back. */
export const LOOK_HOLD = 1.4
/** Seconds it takes to pick up the boat's own turning again. */
const REGRIP = 0.7
/** How fast what is left of your look closes, per second. */
const RETURN = 2

export type SeaView = {
  /** How far you've turned the view from behind the boat. */
  offset: number
  /** 1 turns with the boat, 0 stays put in the world. */
  grip: number
  /** Seconds sailed since you last turned the view. */
  since: number
  /** Where "behind the boat" was last frame. */
  behind: number
}

/** Where the camera sits around the boat when nobody is looking elsewhere. */
export function behindBoat(boat: Boat) {
  return boat.heading + Math.PI - boat.turn * SHOW_TURN
}

const wrap = (a: number) => angleDelta(0, a)

/** Start from wherever the camera was on land. It comes round behind the boat while you step in, so the first push on the stick goes forward. */
export function takeOver(boat: Boat, yaw: number): SeaView {
  const behind = behindBoat(boat)
  return { offset: wrap(yaw - behind), grip: 0, since: LOOK_HOLD, behind }
}

/** The visitor turned the view to `yaw`: hold it there. */
export function lookTo(view: SeaView, yaw: number) {
  view.offset = wrap(yaw - view.behind)
  view.grip = 0
  view.since = 0
}

/** Move the view on by `dt` and return the camera's yaw around the boat. `moving` is true while sailing or stepping in. */
export function followBoat(view: SeaView, boat: Boat, moving: boolean, dt: number) {
  const behind = behindBoat(boat)
  const turned = wrap(behind - view.behind)
  view.behind = behind
  if (moving) {
    view.since += dt
    if (view.since > LOOK_HOLD) view.grip = Math.min(1, view.grip + dt / REGRIP)
  }
  view.offset = wrap(view.offset - (1 - view.grip) * turned) * Math.exp(-RETURN * view.grip * dt)
  return behind + view.offset
}

/** Keep the tilt inside the camera's range, so swiping back always answers at once. */
export function clampSeaTilt(tilt: number, shot: Shot) {
  return Math.min(PITCH_MAX - SEA_PITCH[shot], Math.max(SEA_PITCH_MIN - SEA_PITCH[shot], tilt))
}

/** The camera for a boat here. `aboard` runs from 0 (exactly the land camera) to 1 while you step in or out. */
export function seaPose(input: { pos: Vec2; yaw: number; tilt: number; zoom: number; aboard: number; /** Height of the ground the land camera stands on. */ base?: number; shot: Shot; blockers: readonly Blocker[] }): Pose {
  const { aboard, shot, tilt, base = 0, ...rest } = input
  return cameraPose({
    ...rest,
    shot,
    tilt: tilt + (SEA_PITCH[shot] - restingPitch(shot)) * aboard,
    base: base * (1 - aboard),
    lean: 1 + (SEA_BACK - 1) * aboard,
    intro: 1,
    frame: NO_SHIFT,
  })
}

const NO_SHIFT: Vec2 = [0, 0]
