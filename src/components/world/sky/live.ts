/**
 * The sky's colours as the scene uses them right now. Like the wind, there is
 * one copy: the sky, the clouds, the sea and the lights all hold these same
 * objects, so changing them here changes everything at once with no React.
 *
 * It starts as the day, and stays the day if nothing ever calls setSky.
 */
import * as THREE from "three"

import { LIGHT } from "../palette"
import { lookAt } from "./looks"

const color = () => ({ value: new THREE.Color() })
const amount = () => ({ value: 0 })

/** Shader uniforms: put these very objects into a material's `uniforms`. */
export const skyUniforms = {
  top: color(),
  mid: color(),
  horizon: color(),
  disc: color(),
  glow: color(),
  halo: amount(),
  spread: amount(),
  band: amount(),
  sun: { value: new THREE.Vector3() },
  moon: amount(),
  moonAt: { value: new THREE.Vector3() },
  stars: amount(),
  cloudTop: color(),
  cloudBelly: color(),
  cloudSun: amount(),
  seaDeep: color(),
  seaShallow: color(),
  foam: color(),
  glint: amount(),
}

/**
 * The low sun's warmth on whatever is far off, as shader code. The sky and the
 * edge of the sea both use it, so the horizon between them has no seam.
 * `d` points from the middle of the island.
 */
export const SKY_GLOW = /* glsl */ `
  uniform vec3 uGlow; uniform vec3 uSun; uniform vec3 uMoonAt;
  uniform float uHalo; uniform float uSpread; uniform float uBand; uniform float uMoon;
  vec3 skyGlow(vec3 col, vec3 d) {
    float s = max(dot(d, uSun), 0.0);
    col = mix(col, uGlow, uBand * pow(s, 3.0) * (1.0 - smoothstep(0.0, 0.3, d.y)));
    float m = max(dot(d, uMoonAt), 0.0);
    return col + uGlow * (pow(s, 90.0) * uHalo + pow(s, 10.0) * uSpread + (pow(m, 900.0) * 0.3 + pow(m, 60.0) * 0.12) * uMoon);
  }
`

/** What SKY_GLOW reads. Spread these into the uniforms of a material that uses it. */
export const skyGlowUniforms = {
  uGlow: skyUniforms.glow,
  uSun: skyUniforms.sun,
  uMoonAt: skyUniforms.moonAt,
  uHalo: skyUniforms.halo,
  uSpread: skyUniforms.spread,
  uBand: skyUniforms.band,
  uMoon: skyUniforms.moon,
}

/** The lights, for the scene to copy from. `offset` is where the key light stands from the explorer. */
export const skyLights = {
  key: { color: new THREE.Color(), intensity: 0, offset: new THREE.Vector3() },
  rim: { color: new THREE.Color(), intensity: 0 },
  hemi: { sky: new THREE.Color(), ground: new THREE.Color(), intensity: 0 },
  reflections: 1,
  lamps: 0,
}

/** How far away the key light stands: the length of the day's own offset, so its shadow box fits the same. */
const KEY_DISTANCE = Math.hypot(...LIGHT.sunOffset)

/** Set the whole sky to one place on the wheel (sky-time.ts). */
export function setSky(turn: number) {
  const now = lookAt(turn)
  const u = skyUniforms
  for (const k of ["top", "mid", "horizon", "disc", "glow", "cloudTop", "cloudBelly", "seaDeep", "seaShallow", "foam"] as const)
    u[k].value.set(now[k])
  for (const k of ["halo", "spread", "band", "moon", "stars", "cloudSun", "glint"] as const) u[k].value = now[k]
  u.sun.value.set(...now.sun)
  u.moonAt.value.set(...now.moonAt)

  const { key, rim, hemi } = skyLights
  key.color.set(now.keyColor)
  key.intensity = now.keyIntensity
  key.offset.set(...now.key).multiplyScalar(KEY_DISTANCE)
  rim.color.set(now.rimColor)
  rim.intensity = now.rimIntensity
  hemi.sky.set(now.hemiSky)
  hemi.ground.set(now.hemiGround)
  hemi.intensity = now.hemiIntensity
  skyLights.reflections = now.reflections
  skyLights.lamps = now.lamps
}

setSky(0)
