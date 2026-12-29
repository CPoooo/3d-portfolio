import * as THREE from "three"

import type { View } from "@/games/gate/dive"

/** The game's picture: how many of its pixels there are, and how wide it is on the big screen. */
export const PICTURE = { across: 128, down: 96, width: 2.06 } as const

const [right, up, out, middle, scale] = Array.from({ length: 5 }, () => new THREE.Vector3())
const turned = new THREE.Matrix4()

export type Pose = { position: THREE.Vector3; quaternion: THREE.Quaternion }

/**
 * Where a camera has to be, square in front of the screen, for the game's pixels to fall exactly where
 * `view` puts them on a page `height` pixels high. Then the page can take over from the island unseen.
 */
export function facing(screen: THREE.Matrix4, view: View, height: number, fov: number, pose: Pose): Pose {
  screen.extractBasis(right, up, out)
  scale.set(right.length(), up.length(), out.length())
  right.divideScalar(scale.x)
  up.divideScalar(scale.y)
  out.divideScalar(scale.z)
  const pixel = (PICTURE.width * scale.x) / PICTURE.across
  const away = (height / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2) / view.scale) * pixel
  pose.position
    .copy(middle.setFromMatrixPosition(screen))
    .addScaledVector(right, (view.x - PICTURE.across / 2) * pixel)
    .addScaledVector(up, (PICTURE.down / 2 - view.y) * pixel)
    .addScaledVector(out, away)
  pose.quaternion.setFromRotationMatrix(turned.makeBasis(right, up, out))
  return pose
}

/** Slow, fast, slow: from 0 to 1. */
export const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10)
