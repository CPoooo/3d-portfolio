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

/** Where the visitor has turned the camera: yaw around the explorer, tilt up or down from the resting pitch. */
export type View = { yaw: number; tilt: number }

export function clampTilt(tilt: number, shot: Shot) {
  const rest = restingPitch(shot)
  return Math.min(PITCH_MAX - rest, Math.max(PITCH_MIN - rest, tilt))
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

export type Pose = { position: Vec3; aim: Vec3; fov: number; lens: Lens }

/** The camera's arm as drawn: how far from the explorer, and how steeply it looks down after any lift. */
export type Lens = { arm: number; pitch: number }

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
    lens: { arm, pitch },
  }
}

/* -------------------------------------------------------------------- grab */

/**
 * Dragging the island. The camera orbits the explorer, so one fixed turn per
 * pixel can only feel right on half the screen: ground beyond the explorer
 * slides one way and ground in front of them the other. Instead a drag takes
 * hold of the spot of ground under the finger and turns the view so the spot
 * stays there, like a hand on a turntable.
 */

/** Least and most radians per pixel: right beside the explorer, or out at the horizon, an exact grip would spin or stall. */
const TURN = [0.12 * DEG, 0.6 * DEG] as const
const TILT = [0.1 * DEG, 0.6 * DEG] as const
/** The sky, and ground further off than this, is taken as ground this far past the explorer. */
const GRAB_REACH = 40
/** A spot is held at least this far beyond the explorer, or in front of them, so a drag always has a side. */
const GRAB_MIN = 0.5

export type Screen = { width: number; height: number }

export type Grab = {
  /** Where the finger is, in screen pixels, and the view it has made. */
  x: number
  y: number
  view: View
  lens: Lens
  screen: Screen
  /** The spot held, as seen from the camera: to the right of the explorer, and past them (negative is in front). */
  across: number
  along: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** The camera's sight lines at this pitch, with the explorer at the origin. Pixels are from the middle of the screen. */
function sightAt(arm: number, pitch: number, { width, height }: Screen) {
  const { fov, distance, pitch: rest, ahead } = SHOTS[shotFor(width, height)]
  const px = height / 2 / Math.tan((fov / 2) * DEG)
  const up = arm * Math.sin(pitch)
  const back = arm * Math.cos(pitch)
  const fall = up - AIM_HEIGHT
  const reach = back + leadAt(pitch, arm, ahead, rest, distance)
  const n = Math.hypot(fall, reach)
  const down = fall / n
  const forward = reach / n
  /** How far into the screen the ground this far past the explorer is. */
  const depth = (along: number) => up * down + (back + along) * forward
  return {
    px,
    forward,
    depth,
    x: (across: number, along: number) => (across / depth(along)) * px,
    y: (along: number) => ((up * forward - (back + along) * down) / depth(along)) * px,
    ground(x: number, y: number) {
      const drop = down + (forward * y) / px
      const hit = drop > 0 ? (up / drop) * (forward - (down * y) / px) - back : Infinity
      const along = Math.min(hit, GRAB_REACH)
      return { across: (x / px) * depth(along), along }
    },
  }
}

/** Take hold of the ground under a finger. Pass a side to stay on it: 1 beyond the explorer, -1 in front. */
export function grabGround(x: number, y: number, view: View, lens: Lens, screen: Screen, side?: 1 | -1): Grab {
  const spot = sightAt(lens.arm, lens.pitch, screen).ground(x - screen.width / 2, y - screen.height / 2)
  const s = side ?? (spot.along < 0 ? -1 : 1)
  return { x, y, view, lens, screen, across: spot.across, along: s * Math.max(GRAB_MIN, s * spot.along) }
}

/**
 * Move the finger to (x, y): the grab to carry on with, whose view keeps the
 * held spot under it. Where the spot can't follow (it has swung round beside
 * the explorer, or the tilt has run out) the finger slips and takes a fresh
 * hold, always on the side it started on, so one sweep never turns back on itself.
 */
export function dragGround(grab: Grab, x: number, y: number): Grab {
  const { view, lens, screen, across, along } = grab
  const side = along < 0 ? -1 : 1
  const before = sightAt(lens.arm, lens.pitch, screen)
  const dx = x - grab.x
  const dy = y - grab.y

  // Tilt: the pitch at which the spot is as far down the screen as the finger. Steeper spreads the ground away
  // from the explorer, so beyond them it climbs and in front of them it drops.
  const wantY = before.y(along) + dy
  let [low, high] = [PITCH_MIN, LIFT_MAX]
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2
    if ((sightAt(lens.arm, mid, screen).y(along) - wantY) * side > 0) low = mid
    else high = mid
  }
  const tipping = -side * Math.sign(dy)
  const tip = tipping * (low - lens.pitch)
  const tipped = clamp(tip, TILT[0] * Math.abs(dy), TILT[1] * Math.abs(dy))
  const tilt = clampTilt(view.tilt + tipping * tipped, shotFor(screen.width, screen.height))
  const pitch = lens.pitch + tilt - view.tilt

  // Turn: the spot goes round the explorer on a circle. Find where on it the spot is as far across as the finger.
  const after = sightAt(lens.arm, pitch, screen)
  const wantX = before.x(across, along) + dx
  const radius = Math.hypot(across, along)
  const a = after.px * radius
  const b = wantX * side * radius * after.forward
  const angle = Math.atan2(b, a) + Math.asin(clamp((wantX * after.depth(0)) / Math.hypot(a, b), -1, 1))
  const from = Math.atan2(across, Math.abs(along))
  const turning = Math.sign(dx)
  const turn = turning * (angle - from)
  const turned = clamp(turn, TURN[0] * Math.abs(dx), TURN[1] * Math.abs(dx))

  const now = from + turning * turned
  const beside = radius * Math.cos(now) < GRAB_MIN
  const next = { yaw: view.yaw + side * turning * turned, tilt }
  const kept = { arm: lens.arm, pitch }
  const slipped = beside || (dx !== 0 && turned !== turn) || (dy !== 0 && tipped !== tip) || tilt !== view.tilt + tipping * tipped
  if (slipped) return grabGround(x, y, next, kept, screen, side)
  return { x, y, view: next, lens: kept, screen, across: radius * Math.sin(now), along: side * radius * Math.cos(now) }
}
