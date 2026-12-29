"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { Computer, PICTURE as GAME } from "@/games/gate/computer"
import { COLOURS } from "@/games/gate/colours"
import { tapAllowed, world } from "../store"
import { door } from "./door"
import { makeFlight } from "./flight"
import { PICTURE } from "./pose"

const PICTURES_A_SECOND = 60
/** Further off than this it stands still, and so it does when it is out of view. */
const PLAYS_WITHIN = 34
/** The explorer's own jumps press the game's button from here. */
const COPIES_WITHIN = 9
/** A picture that takes this many ms to work out is too much for this device while the island is drawn too. */
const TOO_SLOW = 6

/** The game's picture as a texture, and the way to bring it up to date. */
function makePicture(computer: Computer) {
  const pixels = new Uint8Array(GAME.width * GAME.height * 4).fill(255)
  const texture = new THREE.DataTexture(pixels, GAME.width, GAME.height)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.NearestFilter
  // From across the island one pixel of ours is many of the game's.
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  const inks = COLOURS.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  const memory = computer.engine.ram.subarray(GAME.at, GAME.at + GAME.width * GAME.height)
  const paint = () => {
    memory.forEach((v, i) => pixels.set(inks[v & 15], 4 * i))
    texture.needsUpdate = true
  }
  return { texture, paint }
}

/** A plane whose top row is the picture's first. */
function makePlane() {
  const plane = new THREE.PlaneGeometry(PICTURE.width, (PICTURE.width * PICTURE.down) / PICTURE.across)
  const uv = plane.getAttribute("uv")
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
  return plane
}

/** The arcade's big screen with the real game on it, worked out gate by gate (spec 45). A tap flies into it. */
export default function LiveScreen({ onLive }: { onLive: () => void }) {
  const get = useThree((s) => s.get)
  /** Pictures that should have been drawn by now, and the ms one takes, on average. */
  const spent = useRef({ owed: 0, cost: 0 })
  const [on] = useState(() => {
    const computer = new Computer()
    // It opens on a drawn picture, not a black one.
    for (let i = 0; i < 3; i++) computer.picture()
    const picture = makePicture(computer)
    picture.paint()
    const mesh = new THREE.Mesh(makePlane(), new THREE.MeshBasicMaterial({ map: picture.texture, toneMapped: false }))
    mesh.name = "big-screen"
    const flight = makeFlight({ computer, paint: picture.paint, get, screen: mesh })
    return { ...picture, computer, flight, mesh, v: new THREE.Vector3(), out: new THREE.Vector3() }
  })

  useLayoutEffect(onLive, [onLive])
  useEffect(() => {
    door.flyIn = on.flight.start
    return () => {
      delete door.flyIn
      on.flight.end()
      on.texture.dispose()
      on.mesh.geometry.dispose()
      on.mesh.material.dispose()
    }
  }, [on])

  // Mounted after the camera rig, so this runs after it and can move the camera on from where the rig put it.
  useFrame(({ camera }, delta) => {
    const { computer, flight, v, out } = on
    const screen = on.mesh
    const s = spent.current
    flight.frame(camera as THREE.PerspectiveCamera, delta)

    screen.getWorldPosition(v)
    const away = Math.hypot(v.x - world.pos[0], v.z - world.pos[1])
    const inFront = screen.getWorldDirection(out).dot(v.sub(camera.position)) < 0
    screen.getWorldPosition(v).project(camera)
    const seen = inFront && v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2
    if (!flight.flying && (!seen || away > PLAYS_WITHIN || (s.cost > TOO_SLOW && away > COPIES_WITHIN))) return

    s.owed = Math.min(s.owed + Math.min(delta, 0.1) * PICTURES_A_SECOND, 2)
    if (s.owed < 1) return
    s.owed -= 1
    computer.press(!flight.flying && away < COPIES_WITHIN && world.height > 0.05)
    const started = performance.now()
    computer.picture()
    s.cost += (performance.now() - started - s.cost) * 0.05
    on.paint()
  })

  const tap = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (tapAllowed()) on.flight.start()
  }

  return <primitive object={on.mesh} onClick={tap} />
}
