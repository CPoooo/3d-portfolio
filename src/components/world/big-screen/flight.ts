import type { RootState } from "@react-three/fiber"
import * as THREE from "three"

import { arcade } from "@/content/arcade"
import type { Inside } from "@/games/gate"
import type { Computer } from "@/games/gate/computer"
import type { View } from "@/games/gate/dive"
import { closeLens, world, worldStore } from "../store"
import { ease, facing, type Pose } from "./pose"

/** Seconds the camera takes to the screen, longer from further off, and back to the explorer. */
const IN = { least: 1.1, each: 0.035, most: 2 } as const
const BACK = 1.1

/** While it flies, only the island is on the page. */
const ONLY_THE_ISLAND = `.world-page>:not([data-testid=world-canvas]),.world-label{visibility:hidden!important}`

type Stage = "island" | "loading" | "in" | "inside" | "rising" | "out"

/**
 * From the island into the arcade's big screen, and back (spec 45). The camera flies until the game's
 * picture lies exactly where the page's own drawing of it will, and then the page takes over, with a
 * picture of the island round it. So there is no cut, and the way down goes on from there.
 */
export function makeFlight({ computer, paint, get, screen }: { computer: Computer; paint: () => void; get: () => RootState; screen: THREE.Mesh }) {
  let stage: Stage = "island"
  /** 0 with the explorer, 1 at the screen. */
  let at = 0
  /** Frames drawn since the island came back, under the page. */
  let shown = 0
  let page: { el: HTMLElement; style: HTMLElement; inside: Inside; from: Element | null } | undefined
  const pose: Pose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }
  const middle = new THREE.Vector3()

  /** The island as the page needs it behind the game's picture. */
  function backdrop(view: View) {
    const { gl, scene, camera } = get()
    const { clientWidth: width, clientHeight: height } = page!.el
    const cam = camera as THREE.PerspectiveCamera
    // When a phone is turned, this can come before the island has heard of it.
    const size = gl.getSize(new THREE.Vector2())
    if (size.x !== width || size.y !== height) gl.setSize(width, height)
    cam.aspect = width / height
    cam.updateProjectionMatrix()
    square(cam, view, height)
    cam.updateMatrixWorld()
    paint()
    // Copied in the same breath as it is drawn: the browser clears the canvas once it has shown it.
    gl.render(scene, cam)
    const copy = document.createElement("canvas")
    copy.width = gl.domElement.width
    copy.height = gl.domElement.height
    copy.getContext("2d")!.drawImage(gl.domElement, 0, 0)
    return copy
  }
  function square(camera: THREE.PerspectiveCamera, view: View, height: number) {
    facing(screen.matrixWorld, view, height, camera.fov, pose)
    camera.position.copy(pose.position)
    camera.quaternion.copy(pose.quaternion)
  }

  function stopTheExplorer() {
    world.held.clear()
    world.target = world.goal = world.pendingOpen = null
    world.stick.speed = 0
  }
  const pauseWhenHidden = () => page?.inside.setPaused(document.hidden)
  /** A key pressed on the way isn't for the explorer. Escape turns back. */
  const keys = (e: KeyboardEvent) => {
    if (stage === "inside") return
    e.stopPropagation()
    if (e.key === "Escape" && stage === "in") stage = "out"
  }

  async function open() {
    const { enter } = await import("@/games/gate")
    if (stage !== "loading") return end()
    const el = document.createElement("div")
    el.dataset.testid = "big-screen"
    el.setAttribute("role", "dialog")
    el.setAttribute("aria-modal", "true")
    el.setAttribute("aria-label", arcade.games.gate.title)
    el.style.cssText = "position:fixed;inset:0 0 auto;height:100dvh;z-index:100;visibility:hidden"
    const style = document.createElement("style")
    style.textContent = ONLY_THE_ISLAND
    document.body.append(el)
    const inside = enter(el, { sound: false, reducedMotion: false, storagePrefix: "cp-arcade:gate:", exit: leave }, { computer, backdrop })
    page = { el, style, inside, from: document.activeElement }
    inside.setPaused(true)
    await inside.ready
    if (stage !== "loading" || !page) return end()
    document.head.append(style)
    document.querySelector(".world-page")?.setAttribute("inert", "")
    window.addEventListener("keydown", keys, true)
    document.addEventListener("visibilitychange", pauseWhenHidden)
    at = 0
    stage = "in"
  }

  function arrive() {
    if (!page) return end()
    stage = "inside"
    page.el.style.visibility = "visible"
    page.inside.arrive()
    page.inside.setPaused(document.hidden)
    worldStore.setCovered(true)
  }

  async function leave() {
    if (stage !== "inside" || !page) return
    stage = "rising"
    await page.inside.rise()
    page?.inside.setPaused(true)
    paint()
    at = 1
    shown = 0
    stage = "out"
    worldStore.setCovered(false)
  }

  /** Everything as it was before the flight. */
  function end() {
    window.removeEventListener("keydown", keys, true)
    document.removeEventListener("visibilitychange", pauseWhenHidden)
    if (page) {
      page.inside.destroy()
      page.el.remove()
      page.style.remove()
      document.querySelector(".world-page")?.removeAttribute("inert")
      if (page.from?.isConnected) (page.from as HTMLElement).focus({ preventScroll: true })
      page = undefined
      worldStore.setCovered(false)
    }
    stage = "island"
  }

  return {
    get flying() {
      return stage === "in" || stage === "out"
    },
    /** Sets off, and says that the tap was for this. */
    start() {
      if (stage !== "island" || closeLens()) return true
      stage = "loading"
      worldStore.open(null)
      stopTheExplorer()
      open().catch((error) => {
        console.error("The big screen didn't open", error)
        end()
      })
      return true
    },
    frame(camera: THREE.PerspectiveCamera, delta: number) {
      if (stage !== "in" && stage !== "out") return
      stopTheExplorer()
      const dt = Math.min(delta, 0.05)
      if (stage === "in") {
        screen.getWorldPosition(middle)
        const time = Math.min(IN.most, IN.least + IN.each * middle.distanceTo(camera.position))
        at = Math.min(1, at + dt / time)
        if (at === 1) return arrive()
      } else {
        // The island has been drawn again under the page, so the page can go.
        if (++shown === 3 && page) page.el.style.visibility = "hidden"
        if (shown > 3) at = Math.max(0, at - dt / BACK)
        if (at === 0) return end()
      }
      const w = ease(at)
      facing(screen.matrixWorld, page!.inside.view(), get().size.height, camera.fov, pose)
      camera.position.lerp(pose.position, w)
      camera.quaternion.slerp(pose.quaternion, w)
      camera.updateMatrixWorld()
    },
    end,
  }
}
