import * as THREE from "three"

import { LENS_PARTS, type LensPartId } from "@/content/lens"
import { easeInOutCubic } from "@/lib/beats"
import type { View } from "@/lib/camera"
import { cutCode, lensFrame, MILL_SIZE, withNumbers } from "@/lib/code-lens"
import { damp } from "@/lib/walk"
import source from "../parts/windmill.tsx?raw"
import { labelEls } from "../labels"
import { world, worldStore } from "../store"
import { makeCoat } from "./coat"
import { lensEls } from "./lens-els"

/** Seconds the code takes to climb the windmill, and the camera to go there or back. */
const CLIMB_S = 0.6
const MOVE_S = 0.8
/** Where the edge of the code starts and ends, above the windmill's foot: clear of it both ways, at any blade length. */
const FROM = -0.6
const TO = 8.4
/** Easing rates (per second): from one part's view to the next, and after a finger that turns the view. */
const EASE = { next: 5, turn: 14 } as const
/** The page's header, in pixels: the picture keeps clear of it. */
const HEADER = 68
/** The camera's resting angle above the ground, how far a drag may tilt it, and how low it may go. */
const PITCH = { rest: 0.17, min: 0.05, max: 1.1, floor: 0.6 } as const
const ZOOM = { min: 0.55, max: 1.8 } as const
/** Longest step the easing takes in one frame, so a slow frame can't jump. */
const MAX_STEP = 1 / 20
/** How often the speed is read off the rotor, in seconds. */
const SPEED_EVERY = 0.15
const LIT = new THREE.Color("#ffffff")
const DIM = new THREE.Color("#8a96b0")
const UP = new THREE.Vector3(0, 1, 0)

/** The speed is the blades', so it has no piece of its own to cover or to light. */
const LIT_BY: Partial<Record<LensPartId, LensPartId>> = { speed: "blades" }
/** The parts with a piece of their own on the windmill. */
export const PIECES = LENS_PARTS.map((p) => p.id).filter((id) => !LIT_BY[id])
const CODE = new Map<string, string[]>(LENS_PARTS.map((p) => [p.id, cutCode(source, p).map((l) => l.text.trim())]))

const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step))

/**
 * Spec 40, in the scene: turns the windmill into the code that draws it, and takes the camera there. `frame` runs
 * after the camera rig, which has already put the camera where it belongs, and moves it on from there. So letting go
 * is all it takes to give the view back.
 */
export function makeLens(gl: THREE.WebGLRenderer, mill: THREE.Object3D) {
  mill.updateWorldMatrix(true, false)
  const foot = mill.getWorldPosition(new THREE.Vector3())
  const facing = new THREE.Euler().setFromQuaternion(mill.getWorldQuaternion(new THREE.Quaternion()), "YXZ").y

  const solid = new THREE.Plane(UP.clone(), 1)
  const coded = new THREE.Plane(UP.clone().negate(), -1)
  let coat: ReturnType<typeof makeCoat> | null = null

  /** How far the code has climbed and the camera has moved, 0 to 1. */
  let climb = 0
  let move = 0
  /** The view the visitor had when they opened the first part. They get it back. */
  let home: { view: View; zoom: number } | null = null
  /** Where the camera is, or was last, for a part. */
  const at = { look: new THREE.Vector3(), slide: new THREE.Vector2(), distance: 0, turn: 0, pitch: 0 }
  let spun = { seconds: 0, angle: 0 }

  // Used again every frame, so none of them makes anything new.
  const v = new THREE.Vector3()
  const v2 = new THREE.Vector2()
  const eye = new THREE.Vector3()
  const matrix = new THREE.Matrix4()
  const turned = new THREE.Quaternion()

  function aim(part: (typeof LENS_PARTS)[number], from: { view: View; zoom: number }, size: { width: number; height: number }, fov: number, dt: number) {
    const { panel } = lensEls
    // The panel stands beside the windmill on a wide screen, and under it on a tall one.
    const beside = !!panel && panel.offsetWidth < size.width * 0.75
    const free = { top: HEADER, right: panel && beside ? size.width - panel.offsetLeft : 0, bottom: panel && !beside ? panel.offsetHeight : 0 }
    const want = lensFrame({ ...size, fov }, free, part)
    const k = move === 0 ? 1 : damp(EASE.next, dt)
    at.look.lerp(v.set(...want.look), k)
    at.slide.lerp(v2.set(...want.slide), k)
    at.distance += (want.distance * THREE.MathUtils.clamp(world.zoom / from.zoom, ZOOM.min, ZOOM.max) - at.distance) * k
    // A drag turns this view the same way, and as far, as it turns the island's.
    at.turn += (part.turn + world.view.yaw - from.view.yaw - at.turn) * (move === 0 ? 1 : damp(EASE.turn, dt))
    at.pitch = THREE.MathUtils.clamp(PITCH.rest + world.view.tilt - from.view.tilt, PITCH.min, PITCH.max)
  }

  function moveCamera(camera: THREE.PerspectiveCamera, { width, height }: { width: number; height: number }) {
    if (move === 0) {
      if (camera.view?.enabled) camera.clearViewOffset()
      return
    }
    const w = easeInOutCubic(move)
    const look = v.copy(at.look).applyAxisAngle(UP, facing).add(foot)
    const flat = Math.cos(at.pitch) * at.distance
    eye.set(Math.sin(facing + at.turn) * flat, Math.sin(at.pitch) * at.distance, Math.cos(facing + at.turn) * flat).add(look)
    eye.y = Math.max(eye.y, foot.y + PITCH.floor)
    camera.position.lerp(eye, w)
    camera.quaternion.slerp(turned.setFromRotationMatrix(matrix.lookAt(eye, look, UP)), w)
    camera.setViewOffset(width, height, at.slide.x * w, at.slide.y * w, width, height)
    camera.updateMatrixWorld()
    // They were placed for where the camera would be without this, so they wait until it is back.
    for (const el of labelEls.values()) el.style.opacity = "0"
  }

  /** The dotted edge round what can be opened, wherever that is on the page. */
  function drawEdge(camera: THREE.Camera, { width, height }: { width: number; height: number }) {
    const el = lensEls.edge
    if (!el) return
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity]
    let inFront = true
    for (const x of [-MILL_SIZE.half, MILL_SIZE.half])
      for (const y of [0, MILL_SIZE.height]) {
        v.set(x, y, 0).applyAxisAngle(UP, facing).add(foot).project(camera)
        inFront &&= v.z < 1
        const [px, py] = [(v.x * 0.5 + 0.5) * width, (0.5 - v.y * 0.5) * height]
        left = Math.min(left, px)
        right = Math.max(right, px)
        top = Math.min(top, py)
        bottom = Math.max(bottom, py)
      }
    el.style.visibility = inFront ? "visible" : "hidden"
    el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`
    el.style.width = `${(right - left).toFixed(1)}px`
    el.style.height = `${(bottom - top).toFixed(1)}px`
  }

  function readSpeed(dt: number) {
    const rotor = mill.getObjectByName("blades")?.parent?.parent
    spun.seconds += dt
    if (!rotor || !lensEls.speed || spun.seconds < SPEED_EVERY) return
    lensEls.speed.textContent = ((rotor.rotation.z - spun.angle) / spun.seconds).toFixed(2)
    spun = { seconds: 0, angle: rotor.rotation.z }
  }

  const undress = () => {
    coat?.remove()
    coat = null
    gl.localClippingEnabled = false
  }

  return {
    foot,
    facing,
    /** Put the coat on when a part opens, and fit it again whenever the windmill has taken a new number. */
    dress(open: boolean, tuned: Readonly<Record<string, number>>) {
      if (!open && !coat) return
      gl.localClippingEnabled = true
      coat ??= makeCoat(mill, solid, coded, PIECES)
      coat.fit((id) => CODE.get(id)!.map((line) => withNumbers(line, tuned)).join("  "))
    },
    undress,
    /** Returns how high the edge of the code is while it climbs or falls, or null while it does neither. */
    frame(camera: THREE.PerspectiveCamera, size: { width: number; height: number }, delta: number) {
      const dt = Math.min(delta, MAX_STEP)
      const part = LENS_PARTS.find((p) => p.id === worldStore.get().part)
      if (part) {
        home ??= { view: { ...world.view }, zoom: world.zoom }
        aim(part, home, size, camera.fov, dt)
      } else if (home) {
        world.view = home.view
        world.zoom = home.zoom
        home = null
      }

      climb = toward(climb, part ? 1 : 0, dt / CLIMB_S)
      const height = FROM + easeInOutCubic(climb) * (TO - FROM)
      solid.constant = -(foot.y + height)
      coded.constant = foot.y + height
      const lit = part && (LIT_BY[part.id] ?? part.id)
      for (const [id, material] of coat?.materials ?? []) material.color.lerp(!lit || lit === id ? LIT : DIM, damp(EASE.next, dt))
      if (coat && !part && climb === 0) undress()

      move = toward(move, part ? 1 : 0, dt / MOVE_S)
      moveCamera(camera, size)
      drawEdge(camera, size)
      readSpeed(dt)
      return climb > 0 && climb < 1 ? height : null
    },
  }
}
