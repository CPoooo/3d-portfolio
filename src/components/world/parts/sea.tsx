"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { LAND_MIDDLE } from "@/lib/coast"
import { SKY_GLOW, skyGlowUniforms, skyUniforms } from "../sky/live"
import { CORNER, FACET, FACETS, heights } from "../land"
import { SEA_LEVEL, type Pad } from "../terrain"
import { useGroundTap } from "./use-ground-tap"

const seaVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
const seaFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uHorizon;
  uniform sampler2D uDepth;
  uniform vec3 uChart;
  uniform vec2 uMiddle;
  uniform float uGlint;
  ${SKY_GLOW}
  varying vec3 vWorld;
  void main() {
    float r = length(vWorld.xz - uMiddle);
    // How near the bottom is, from a chart of the ground: 1 at the beach, 0 out in the deep.
    float shore = texture2D(uDepth, (vWorld.xz - uChart.xy) / uChart.z).r;
    shore = shore * shore * (3.0 - 2.0 * shore);
    vec3 col = mix(uDeep, uShallow, shore);
    // Soft moving caustic sparkles.
    vec2 p = vWorld.xz * 0.35;
    float w = sin(p.x * 1.7 + uTime * 0.9) * sin(p.y * 1.9 - uTime * 0.7) + sin((p.x + p.y) * 2.3 + uTime * 1.3) * 0.5;
    col += smoothstep(1.05, 1.4, w) * uGlint * (0.4 + shore);
    // Fade into the sky at the horizon.
    float far = smoothstep(105.0, 290.0, r);
    // Most of the water on screen is near, and has no use for the sums below.
    if (far > 0.0) col = mix(col, skyGlow(uHorizon, normalize(vec3(vWorld.x - cameraPosition.x, 0.0, vWorld.z - cameraPosition.z))), far);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** The ground under the water, as a picture: white where it is shallow. */
function chart(pads: Pad[]) {
  const row = FACETS + 1
  const shallow = Uint8Array.from(heights(pads), (y) => 255 * Math.min(1, Math.max(0, (y + 3.2) / 2)))
  const map = new THREE.DataTexture(shallow, row, row, THREE.RedFormat)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return map
}

export function Sea({ pads }: { pads: Pad[] }) {
  const sea = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: seaVertex,
        fragmentShader: seaFragment,
        uniforms: {
          uTime: { value: 0 },
          uDeep: skyUniforms.seaDeep,
          uShallow: skyUniforms.seaShallow,
          uHorizon: skyUniforms.horizon,
          uGlint: skyUniforms.glint,
          ...skyGlowUniforms,
          uDepth: { value: chart(pads) },
          // Its corner and its side. Each height sits in the middle of its own dot.
          uChart: { value: new THREE.Vector3(CORNER[0] - FACET / 2, CORNER[1] - FACET / 2, FACET * (FACETS + 1)) },
          uMiddle: { value: new THREE.Vector2(...LAND_MIDDLE) },
        },
      }),
    [pads]
  )
  useFrame((_, dt) => {
    sea.uniforms.uTime.value += dt
  })
  const tap = useGroundTap()

  return (
    <mesh rotation-x={-Math.PI / 2} position={[LAND_MIDDLE[0], SEA_LEVEL, LAND_MIDDLE[1]]} material={sea} {...tap}>
      <circleGeometry args={[330, 96]} />
    </mesh>
  )
}
