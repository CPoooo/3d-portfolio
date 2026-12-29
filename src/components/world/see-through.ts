/**
 * Leaves that let the visitor see the explorer behind them (spec 42). The plaza has room for the lens. A wood
 * doesn't, so whatever stands between the two is drawn as a fine sieve there. Its shadow stays whole.
 */
import * as THREE from "three"

/** The explorer's chest as the camera sees it. */
const uChest = { value: new THREE.Vector3(0, 0, -1) }

/** Call once a frame. */
export function lookAtChest(camera: THREE.Camera, x: number, y: number, z: number) {
  uChest.value.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
}

export function seeThrough<T extends THREE.Material>(material: T): T {
  const { onBeforeCompile, customProgramCacheKey } = material
  const key = customProgramCacheKey.call(material)
  material.onBeforeCompile = (shader, renderer) => {
    // On top of whatever the wind does to it.
    onBeforeCompile.call(material, shader, renderer)
    shader.uniforms.uChest = uChest
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uChest;").replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `#include <clipping_planes_fragment>
      // How far along the line from the lens to the explorer this bit of leaf is, and how far off it.
      vec3 leaf = -vViewPosition;
      float along = dot(leaf, uChest) / dot(uChest, uChest);
      if (along < 0.94) {
        float solid = smoothstep(0.9, 2.1, length(leaf - uChest * along));
        // Interleaved gradient noise: an even sieve, with no pattern to notice.
        if (solid < 0.999 && max(solid, 0.12) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
      }`
    )
  }
  material.customProgramCacheKey = () => `see-through ${key}`
  return material
}
