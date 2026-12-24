/**
 * The game camera (spec 07), as pure functions. It is attached to the explorer:
 * its position is computed from theirs every frame, never chased, so it can't
 * trail behind or drift. Nothing here imports three.js.
 */
import { clampZoom, frameAim, viewToGround, type Vec2 } from "./walk"

export type Vec3 = [number, number, number]

const DEG = Math.PI / 180

/** Portrait phones sit a little higher and further back, so more of the island fits. */
export type Shot = "portrait" | "landscape"

type ShotSetup = {
  /** Vertical field of view in degrees. */
  fov: number
  /** Camera to explorer at zoom 1, in world units. */
  distance: number
  /** Resting angle above the ground, in radians. */
  pitch: number
  /** How far past the explorer the camera looks at the resting pitch, so there's more view ahead than behind. */
  ahead: number
}

export const SHOTS: Record<Shot, ShotSetup> = {
  portrait: { fov: 52, distance: 21.7, pitch: 37.5 * DEG, ahead: 6 },
  landscape: { fov: 42, distance: 18, pitch: 30.6 * DEG, ahead: 5.5 },
}

/** Screens narrower than this (width / height) get the portrait shot. */
const PORTRAIT_BELOW = 0.9

export function shotFor(width: number, height: number): Shot {
  return width / height < PORTRAIT_BELOW ? "portrait" : "landscape"
}

export function restingPitch(shot: Shot) {
  return SHOTS[shot].pitch
}

/** Low enough to see the sky, high enough to clear the trees. */
export const PITCH_MIN = 20 * DEG
/** Nearly overhead, but never so steep that "up" on the stick stops meaning anything. */
export const PITCH_MAX = 65 * DEG

/**
 * Radians of turn per pixel of swipe. A swipe always turns the view by the same amount, wherever the finger lands,
 * as phone games do. The direction is the inverted one, Cameron's pick after trying both: the world goes with the
 * finger, so swipe right looks left and swipe down looks up. Flip both signs to change it. The speeds are the ones
 * Roblox's own touch camera uses, which also circles the player.
 */
export const LOOK = { yawPerPx: 0.36 * DEG, pitchPerPx: -0.27 * DEG } as const

/** Where the visitor has turned the camera: yaw around the explorer, tilt up or down from the resting pitch. */
export type View = { yaw: number; tilt: number }

export function clampTilt(tilt: number, shot: Shot) {
  const rest = restingPitch(shot)
  return Math.min(PITCH_MAX - rest, Math.max(PITCH_MIN - rest, tilt))
}

/** Turn the view by a swipe of (dx, dy) screen pixels. */
export function turnView(view: View, dx: number, dy: number, shot: Shot): View {
  return { yaw: view.yaw + dx * LOOK.yawPerPx, tilt: clampTilt(view.tilt + dy * LOOK.pitchPerPx, shot) }
}

/* -------------------------------------------------------------------- lift */

/** Something tall enough to end up in front of the lens: an upright cylinder on the ground. */
export type Blocker = { position: Vec2; radius: number; height: number }

/** The part of the arm nearest the lens that must be clear of tall things. */
const LENS_SHARE = 0.15
/** Fully lifted within this many units of a blocker's side... */
const LIFT_FULL = 1
/** ...and not lifted at all this far from it. Wide, so the rise is slow enough not to notice. */
const LIFT_NONE = 6
/** Clearance above a blocker's top. */
const LIFT_OVER = 0.5
/** The camera may rise past PITCH_MAX to clear something, but never quite overhead. */
const LIFT_MAX = 78 * DEG

/** The pitch needed for the lens to clear anything tall near it: at least `pitch`, easing up as the lens gets close. */
export function liftOver(pos: Vec2, yaw: number, pitch: number, distance: number, blockers: readonly Blocker[]) {
  const ux = Math.sin(yaw)
  const uz = Math.cos(yaw)
  const reach = distance * Math.cos(pitch)
  let lifted = pitch
  for (const b of blockers) {
    const need = Math.min(LIFT_MAX, Math.asin(Math.min(1, (b.height + LIFT_OVER) / (distance * (1 - LENS_SHARE)))))
    if (need <= lifted) continue
    // Distance on the ground from the blocker's side to the stretch the lens can sweep while rising.
    const ox = b.position[0] - pos[0]
    const oz = b.position[1] - pos[1]
    const near = Math.min(distance * Math.cos(need), reach * (1 - LENS_SHARE))
    const along = Math.min(reach, Math.max(near, ox * ux + oz * uz))
    const gap = Math.hypot(ox - ux * along, oz - uz * along) - b.radius
    const t = Math.min(1, Math.max(0, (LIFT_NONE - gap) / (LIFT_NONE - LIFT_FULL)))
    lifted = Math.max(lifted, pitch + (need - pitch) * t * t * (3 - 2 * t))
  }
  return lifted
}

/* -------------------------------------------------------------------- pose */

/** Height of the point the camera looks at: about the explorer's chest. */
const AIM_HEIGHT = 1.5
/** The opening shot starts this much further out and higher, then settles as the explorer lands. */
const INTRO_FAR = 1.3
const INTRO_LIFT = 5 * DEG
/** Seconds the opening shot takes to settle. */
export const INTRO_SECONDS = 2.6

/** How settled the opening shot is after this many seconds: 0 wide, 1 at rest for good, easing out. */
export function openingShot(seconds: number) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, seconds / INTRO_SECONDS)), 3)
}

/**
 * How far to shift the aim toward a place you asked to go to, so it slides into
 * frame. The scene eases this shift; the follow itself never eases.
 */
export function frameShift(pos: Vec2, focus: Vec2 | null, yaw: number, shot: Shot): Vec2 {
  const { ahead } = SHOTS[shot]
  const plain = frameAim(pos, null, ahead, yaw)
  const framed = frameAim(pos, focus, ahead, yaw)
  return [framed[0] - plain[0], framed[1] - plain[1]]
}

/**
 * How far past the explorer to look from this pitch and distance. A fixed
 * look-ahead would push the explorer down behind the places rail as the camera
 * rises, so this keeps the angle between them constant instead: the explorer
 * holds the same spot on screen at every pitch and zoom.
 */
function leadAt(pitch: number, arm: number, ahead: number, rest: number, distance: number) {
  const angle = Math.atan2(ahead * Math.sin(rest), distance + ahead * Math.cos(rest))
  return (arm * Math.sin(angle)) / Math.sin(pitch - angle)
}

export type PoseInput = {
  pos: Vec2
  yaw: number
  /** Radians above or below the shot's resting pitch. */
  tilt: number
  zoom: number
  /** Below 1 leans in, for an open card. */
  lean: number
  /** 0 at the start of the opening shot, 1 once it has settled. */
  intro: number
  shot: Shot
  /** Sideways shift of the aim toward a place being approached (see frameShift). */
  frame: Vec2
  blockers: readonly Blocker[]
}

export type Pose = { position: Vec3; aim: Vec3; fov: number }

/** Where the camera is and what it looks at, for this explorer position and view. */
export function cameraPose({ pos, yaw, tilt, zoom, lean, intro, shot, frame, blockers }: PoseInput): Pose {
  const { fov, distance, pitch: rest, ahead } = SHOTS[shot]
  const scale = clampZoom(zoom) * lean
  const opening = 1 - intro
  const arm = distance * scale * (1 + opening * INTRO_FAR)
  const pitch = liftOver(pos, yaw, rest + clampTilt(tilt, shot) + opening * INTRO_LIFT, arm, blockers)
  const [bx, bz] = viewToGround([0, 1], yaw)
  const flat = arm * Math.cos(pitch)
  const lead = leadAt(pitch, arm, ahead, rest, distance)
  return {
    position: [pos[0] + bx * flat, arm * Math.sin(pitch), pos[1] + bz * flat],
    aim: [pos[0] - bx * lead + frame[0], AIM_HEIGHT, pos[1] - bz * lead + frame[1]],
    fov,
  }
}
