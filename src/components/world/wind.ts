/**
 * Shared wind clock and shader patches for foliage (WORLD.md `(motion :sway)`).
 * One uniform drives every swaying thing, so the whole meadow moves together
 * like one gust passing over it.
 */
import * as THREE from "three"

export const wind = { uTime: { value: 0 } }

/**
 * Bend an instanced mesh's vertices with the wind. `amount` is how far the tip
 * moves; vertices bend more the higher they are in the model (y from -0.5 up),
 * so bases stay planted. Each instance gets its own phase from where it stands.
 */
export function sway<T extends THREE.Material>(material: T, amount = 0.22, speed = 1.8): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 swayAt = instanceMatrix[3].xz;
        #else
          vec2 swayAt = vec2(0.0);
        #endif
        float bend = clamp(position.y + 0.5, 0.0, 1.5);
        bend *= bend;
        float gust = sin(uTime * ${speed.toFixed(2)} + swayAt.x * 0.35 + swayAt.y * 0.22)
                   + 0.45 * sin(uTime * ${(speed * 2.3).toFixed(2)} + swayAt.x * 0.9);
        transformed.x += gust * ${amount.toFixed(3)} * bend;
        transformed.z += gust * ${(amount * 0.4).toFixed(3)} * bend;`
      )
  }
  material.customProgramCacheKey = () => `sway-${amount}-${speed}`
  return material
}

/** A slow breathing scale for round canopies: they swell and settle a few percent. */
export function breathe<T extends THREE.Material>(material: T, amount = 0.03): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 breatheAt = instanceMatrix[3].xz;
        #else
          vec2 breatheAt = vec2(0.0);
        #endif
        float b = sin(uTime * 1.1 + breatheAt.x * 0.4 + breatheAt.y * 0.3);
        transformed *= 1.0 + b * ${amount.toFixed(3)};
        transformed.x += sin(uTime * 0.9 + breatheAt.y * 0.3) * ${(amount * 1.5).toFixed(3)} * (position.y + 1.0);`
      )
  }
  material.customProgramCacheKey = () => `breathe-${amount}`
  return material
}

/** A soft round contact-shadow texture (blob ambient occlusion), made once. */
let blob: THREE.Texture | null = null
export function blobTexture() {
  if (blob) return blob
  const size = 64
  const c = document.createElement("canvas")
  c.width = c.height = size
  const g = c.getContext("2d")!
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, "rgba(255,255,255,1)")
  grad.addColorStop(0.35, "rgba(255,255,255,0.6)")
  grad.addColorStop(0.7, "rgba(255,255,255,0.18)")
  grad.addColorStop(1, "rgba(255,255,255,0)")
  g.fillStyle = grad
  g.fillRect(0, 0, size, size)
  blob = new THREE.CanvasTexture(c)
  return blob
}
