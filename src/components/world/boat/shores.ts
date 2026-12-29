import * as THREE from "three"

import type { Coast } from "./sea"

/**
 * Every beach, for the shaders that draw water: the turquoise shallows follow
 * the real shape of each coast. One texture row per island, with the distance
 * to its waterline in every direction.
 */

/** Room for the home island and three more. Unused places stand far outside the sea. */
export const COASTS = 4
const AWAY = 1e5
const STEPS = 180
/** The shallows start this far inside the drawn waterline. */
const INSET = 1

const rows = new Uint16Array(STEPS * COASTS)
const texture = new THREE.DataTexture(rows, STEPS, COASTS, THREE.RedFormat, THREE.HalfFloatType)
texture.wrapS = THREE.RepeatWrapping
texture.minFilter = texture.magFilter = THREE.LinearFilter

export const shoreUniforms = {
  /** x, z and furthest reach of each coast. */
  uCoasts: { value: Array.from({ length: COASTS }, () => new THREE.Vector3(AWAY, AWAY, 0)) },
  uShores: { value: texture },
}

export function setShores(coasts: readonly Coast[]) {
  shoreUniforms.uCoasts.value.forEach((v, i) => {
    const c = coasts[i]
    v.set(c?.x ?? AWAY, c?.z ?? AWAY, c?.reach ?? 0)
    for (let k = 0; k < STEPS; k++) rows[i * STEPS + k] = THREE.DataUtils.toHalfFloat(c ? c.shore[k] + INSET : 0)
  })
  texture.needsUpdate = true
}

/** `shoreGlow(p)`: 1 at a beach, 0 in deep water. Needs `uniform vec3 uCoasts[...]` declared by whoever uses it. */
export const SHORES_GLSL = /* glsl */ `
  uniform sampler2D uShores;
  float shoreGlow(vec2 p) {
    float glow = 0.0;
    for (int i = 0; i < ${COASTS}; i++) {
      vec2 d = p - uCoasts[i].xy;
      float r = length(d);
      // Most of the sea is nowhere near a beach.
      if (r > uCoasts[i].z + 11.0) continue;
      float edge = texture2D(uShores, vec2(atan(d.x, -d.y) / 6.2831853, (float(i) + 0.5) / ${COASTS.toFixed(1)})).r;
      glow = max(glow, smoothstep(edge + 9.0, edge - 1.0, r));
    }
    return glow;
  }
`
