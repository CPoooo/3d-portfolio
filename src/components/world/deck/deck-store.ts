/**
 * Being on the deck: walking about, and using what stands there. It steps
 * every frame without React; the button and the overlay hear about it when
 * something they show has changed.
 */
import * as THREE from "three"

import { shotFor } from "@/lib/camera"
import { angleDelta, damp, inputVector, viewToGround, WALK_DECEL, type Vec2 } from "@/lib/walk"
import { placeOnBoat } from "../boat/boat-layer"
import { clampSeaTilt, takeOver } from "../boat/sea-camera"
import { SEA_LEVEL } from "../terrain"
import { busy, NAMES, openChart, sailTo, type Dest } from "../chart/chart-store"
import { ISLES } from "../chart/isles"
import type { Part } from "../boat/livery"
import { sea } from "../boat/sail-store"
import { skyUniforms } from "../sky/live"
import { world, worldStore } from "../store"
import { calm, flying } from "../travel/travel-store"
import { deckShape, FOLD_SECONDS, footing, SEATED, STATIONS, stationNear, steady, stepOnDeck, THINGS, TILLER, toWorld, type StationId } from "./deck"
import { deck } from "./deck-state"
import { enterCatch, newFishing, pull, readBook, stepFishing, type Catch } from "./fishing"
import { playTune, stopTune } from "./music-box"
import { bearing, GLASS, glassFov, sweep, turnGlass, type Aim } from "./spyglass"

/** Units per second. The deck is small, so nobody runs on it. */
const PACE = 3.6

export const kit = {
  fishing: newFishing(),
  /** The last thing landed, and whether it beat what was in the book. */
  news: null as (Catch & { best: boolean }) | null,
  book: {} as Record<string, number>,
  aim: { yaw: 0, pitch: 0 } as Aim,
  /** Where a tap on an arrow is swinging the glass. */
  swing: null as number | null,
  /** The paper whale: which way it lies and whether you've seen it. */
  whale: { yaw: 0, seen: false, spotted: 0 },
  /** The part of the boat under the brush. */
  part: "hull" as Part,
  /** Has the visitor turned the boat round themselves? Until then it turns by itself. */
  turned: false,
  /** 0 on their feet, 1 lying back in the chair. */
  sat: 0,
}

/* ------------------------------------------------------------------- react */

const listeners = new Set<() => void>()
let version = 0
let shown = ""
function tell() {
  version++
  listeners.forEach((l) => l())
}
export const deckStore = {
  get: () => version,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}

/* ------------------------------------------------------------------ memory */

const KEY = "cp-deck"
let read = false
function recall() {
  if (read) return
  read = true
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as { book?: unknown; whale?: unknown } | null
    kit.book = readBook(kept?.book)
    kit.whale.seen = kept?.whale === true
  } catch {}
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ book: kit.book, whale: kit.whale.seen }))
  } catch {}
}

/* ----------------------------------------------------------------- actions */

export function dropAnchor() {
  recall()
  Object.assign(deck, { down: true, pos: [...TILLER], heading: 0, target: null, doing: null })
  worldStore.markMoved()
}

export function setSail() {
  leave()
  deck.down = false
  deck.target = null
}

/** Stop whatever they're doing and stand up. */
function leave() {
  if (deck.doing === "rod") kit.fishing = newFishing()
  deck.doing = null
}

export function operate(id: StationId) {
  const s = STATIONS.find((x) => x.id === id)
  if (!s) return
  deck.target = null
  if (id !== "music") {
    // Turn to face it.
    deck.heading = Math.atan2(s.at[0] - deck.pos[0], s.at[1] - deck.pos[1])
  }
  if (id === "table") return openChart()
  if (id === "music") {
    if (deck.music) deck.music = false
    else deck.music = playTune(1 + Math.floor(Math.random() * 9999), () => (deck.music = false))
    return
  }
  deck.doing = id
  if (id === "rod") pull(kit.fishing, Math.random)
  if (id === "spyglass") pickUp()
  if (id === "chair") sunward = null
}

/** The one button: carry on with what they're doing. */
export function carryOn() {
  if (deck.doing === "paint") return closeShop()
  if (deck.doing === "rod") {
    if (kit.fishing.phase === "landed") kit.news = null
    return pull(kit.fishing, Math.random)
  }
  leave()
}

export function setCourse(to: Dest) {
  setSail()
  deck.look = 0
  sailTo(to)
}

/* ------------------------------------------------------------- paint table */

let zoomWas = 1
/** Fold the deck away and stand back, to paint the boat or cut it a sail. */
export function openShop() {
  leave()
  zoomWas = world.zoom
  Object.assign(deck, { doing: "paint", down: false, target: null })
  world.zoom = SHOP_ZOOM
  kit.turned = false
}
/** Closer than usual, because the boat is what there is to see. */
const SHOP_ZOOM = 0.78

export function closeShop() {
  if (deck.doing !== "paint") return
  world.zoom = zoomWas
  Object.assign(deck, { doing: null, down: true, pos: [...TILLER], heading: 0 })
}

export function pickPart(part: Part) {
  kit.part = part
  tell()
}

/* ---------------------------------------------------------------- spyglass */

const marks = () => [
  { id: "home" as Dest, at: [sea.water.coasts[0].x, sea.water.coasts[0].z] as Vec2 },
  ...ISLES.map((i) => ({ id: i.id as Dest, at: [i.x, i.z] as Vec2 })),
]
const here = (): Vec2 => [sea.boat.x, sea.boat.z]

export const sight = () => {
  const s = sweep(here(), kit.aim.yaw, marks())
  return { on: s.on && { id: s.on, name: NAMES[s.on] }, left: { id: s.left, name: NAMES[s.left] }, right: { id: s.right, name: NAMES[s.right] } }
}

export function swingTo(id: Dest) {
  const m = marks().find((x) => x.id === id)
  if (m) kit.swing = bearing(here(), m.at)
}

/** Seconds between two breaths, and how long the whale is up. */
export const WHALE = { every: 9, up: 4.2, far: 95 } as const
export const whaleUp = (t: number) => Math.max(0, Math.sin(((t % WHALE.every) / WHALE.up) * Math.PI) * (t % WHALE.every < WHALE.up ? 1 : 0))

function pickUp() {
  kit.aim = { yaw: world.view.yaw + Math.PI, pitch: 0.035 }
  kit.swing = null
  deck.power = 1
  held = { ...world.view }
  // Somewhere there are no islands behind it.
  const at = here()
  const free = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((yaw) => ({ yaw, gap: Math.min(...marks().map((m) => Math.abs(angleDelta(yaw, bearing(at, m.at))))) }))
  kit.whale.yaw = free.reduce((a, b) => (b.gap > a.gap ? b : a)).yaw
}

/** The view as it was when the glass went up. A swipe moves it, and the glass takes the difference. */
let held = { yaw: 0, tilt: 0 }

function stepGlass(dt: number, input: Vec2) {
  const dyaw = angleDelta(held.yaw, world.view.yaw)
  const dtilt = world.view.tilt - held.tilt
  world.view = { ...held }
  const pan = GLASS.pan * dt * deck.power
  if (dyaw || dtilt || input[0] || input[1]) {
    kit.swing = null
    kit.aim = turnGlass(kit.aim, dyaw * GLASS.swipe * deck.power - input[0] * pan, -dtilt * GLASS.swipe * deck.power - input[1] * pan)
  } else if (kit.swing !== null) {
    const off = angleDelta(kit.aim.yaw, kit.swing)
    const move = Math.sign(off) * Math.min(Math.abs(off), Math.max(Math.abs(off) * damp(5, dt), 0.05 * dt))
    kit.aim = turnGlass(kit.aim, move, (0.035 - kit.aim.pitch) * damp(5, dt))
    if (Math.abs(off) < 1e-3) kit.swing = null
  }
  const w = kit.whale
  if (deck.look === 1 && whaleUp(sea.water.t) > 0.5 && Math.abs(angleDelta(kit.aim.yaw, w.yaw)) < GLASS.half * 0.8) {
    if (!w.spotted) w.spotted = sea.water.t
    if (!w.seen) {
      w.seen = true
      save()
    }
  } else if (w.spotted && sea.water.t - w.spotted > 6) w.spotted = 0
}

/** Seconds for the iris to close on one view and open on the other. */
const IRIS = 0.55

function lens(camera: THREE.PerspectiveCamera, { width, height }: { width: number; height: number }) {
  if (deck.look < 0.5) return false
  const [x, z] = here()
  const y = SEA_LEVEL + 2.5
  const { yaw, pitch } = kit.aim
  camera.fov = glassFov(width, height, deck.power)
  camera.updateProjectionMatrix()
  camera.position.set(x, y, z)
  camera.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch))
  camera.updateMatrixWorld()
  return true
}

/* ------------------------------------------------------------------- chair */

/** The view this module last set while turning to the sun, so a swipe takes it back. */
let sunward: { yaw: number } | null = null

function faceTheSun(dt: number, shot: ReturnType<typeof shotFor>) {
  if (sunward && sunward.yaw !== world.view.yaw) return
  const sun = skyUniforms.sun.value.y > -0.06 ? skyUniforms.sun.value : skyUniforms.moonAt.value
  const goal = Math.atan2(sun.x, sun.z) + Math.PI
  const k = damp(1.6, dt)
  world.view = { yaw: world.view.yaw + angleDelta(world.view.yaw, goal) * k, tilt: world.view.tilt + (clampSeaTilt(-9, shot) - world.view.tilt) * k }
  sunward = { yaw: world.view.yaw }
}

/* ------------------------------------------------------------------- frame */

/** Radians a second the boat shows itself off at the paint table, and where that left the view. */
const SPIN = 0.16
let spun: number | null = null

const NONE: Vec2 = [0, 0]
const walked = { pos: [0, 0] as Vec2, still: 0 }

function step(dt: number) {
  if (!deck.music) stopTune()
  if (!sea.aboard || flying()) return
  const painting = deck.doing === "paint"
  if (!deck.down && deck.open === 0 && !painting && deck.shop === 0) return
  const { boat } = sea

  const was = deck.open
  const quick = calm()
  deck.open = Math.min(1, Math.max(0, deck.open + (deck.down ? dt / FOLD_SECONDS.out : -dt / FOLD_SECONDS.away) * (quick ? 20 : 1)))
  boat.speed *= Math.exp(-5 * dt)
  boat.turn *= Math.exp(-5 * dt)

  const free = deck.down && deck.open > 0.92 && !busy() && !worldStore.get().open
  const keys = free ? inputVector(world.held) : NONE
  const useKeys = !!(keys[0] || keys[1])
  const input: Vec2 = useKeys ? keys : free && world.stick.speed > 0 ? world.stick.dir : NONE
  const pushing = !!(input[0] || input[1])

  const looking = deck.doing === "spyglass"
  deck.look = Math.min(1, Math.max(0, deck.look + ((looking ? 1 : -1) * dt) / (quick ? 0.02 : IRIS)))
  let pace = 0
  if (looking) stepGlass(dt, input)
  else if (free) {
    if (pushing) {
      if (deck.doing) leave()
      deck.target = null
      const [gx, gz] = viewToGround(input, world.view.yaw)
      const [s, c] = [Math.sin(boat.heading), Math.cos(boat.heading)]
      pace = walk([gx * c - gz * s, gx * s + gz * c], PACE * (useKeys ? 1 : Math.min(1, world.stick.speed)), dt)
    } else if (deck.target) {
      const { pos, use: then } = deck.target
      const [dx, dz] = [pos[0] - deck.pos[0], pos[1] - deck.pos[1]]
      const d = Math.hypot(dx, dz)
      walked.still = Math.hypot(deck.pos[0] - walked.pos[0], deck.pos[1] - walked.pos[1]) < 0.3 * dt ? walked.still + dt : 0
      walked.pos = [...deck.pos]
      if (d < 0.1 || walked.still > 0.35) {
        const near = stationNear(deck.pos)
        deck.target = null
        walked.still = 0
        if (then && near?.id === then) operate(then)
      } else pace = walk([dx / d, dz / d], Math.min(PACE, d / dt), dt)
    }
  }
  deck.shop += ((painting ? 1 : 0) - deck.shop) * damp(5, dt)
  if (deck.shop < 0.002) deck.shop = 0
  if (painting && !kit.turned) {
    if (spun !== null && spun !== world.view.yaw) kit.turned = true
    else world.view = { ...world.view, yaw: (spun = world.view.yaw + SPIN * dt) }
  } else spun = null
  if (deck.doing === "chair") faceTheSun(dt, shotFor(window.innerWidth, window.innerHeight))
  kit.sat += ((deck.doing === "chair" ? 1 : 0) - kit.sat) * damp(9, dt)
  if (kit.sat < 0.002) kit.sat = 0

  if (deck.doing === "rod") {
    const landed = stepFishing(kit.fishing, dt)
    if (landed) {
      kit.news = { ...landed, best: enterCatch(kit.book, landed) }
      save()
    }
  }
  if (kit.news && (deck.doing !== "rod" || kit.fishing.phase === "cast" || kit.fishing.phase === "ready")) kit.news = null

  // The Character eases this toward standing still before it swings the legs, so hand it that much more.
  world.speed = pace * 1.35 + (pace > 0 ? WALK_DECEL * dt : 0)
  const [x, , z] = footing(deck.pos, deck.open)
  const back = footing(TILLER, 0)[2]
  // Folded up, the camera's middle is the boat's; out on the deck it is the explorer.
  const out = Math.min(1, deck.open * 1.4)
  world.pos = toWorld([x, z - back * (1 - out * out * (3 - 2 * out))], boat)
  world.heading = boat.heading + deck.heading
  sea.float = steady(sea.float, sea.water.t, deck.open)

  if (was > 0 && deck.open === 0 && !painting) {
    deck.music = false
    sea.view = takeOver(boat, world.view.yaw)
    sea.yaw = world.view.yaw
    world.pos = [boat.x, boat.z]
  }
  const now = [deck.down, deck.open > 0.92, deck.doing, free && stationNear(deck.pos)?.id, kit.fishing.phase, deck.music, kit.news?.cm, !!kit.whale.spotted].join()
  if (now !== shown) {
    shown = now
    tell()
  }
}

/** One step across the deck. Returns the pace made. */
function walk(dir: Vec2, pace: number, dt: number) {
  const to = stepOnDeck(deck.pos, [dir[0] * pace * dt, dir[1] * pace * dt], THINGS)
  deck.heading += angleDelta(deck.heading, Math.atan2(dir[0], dir[1])) * damp(14, dt)
  const made = Math.hypot(to[0] - deck.pos[0], to[1] - deck.pos[1])
  deck.pos = to
  return dt > 0 ? Math.min(pace, made / dt) : 0
}

/* ------------------------------------------------------------------ figure */

const turn = new THREE.Quaternion()
const lie = new THREE.Euler()

function place(figure: THREE.Object3D) {
  const [x, y, z] = footing(deck.pos, deck.open)
  const { sat } = kit
  const mix = (a: number, b: number) => a + (b - a) * sat
  placeOnBoat(figure, mix(y, SEATED.up) + Math.sin(sat * Math.PI) * 0.35, mix(z, SEATED.at[1]), mix(x, SEATED.at[0]))
  const chair = STATIONS[4].turn
  const out = Math.min(1, deck.open * 1.4)
  lie.set(SEATED.lean * sat, angleDelta(0, deck.heading) * out * (1 - sat) + chair * sat, 0, "YXZ")
  figure.quaternion.multiply(turn.setFromEuler(lie))
}

deck.run = { step, place, lens, shape: deckShape }
