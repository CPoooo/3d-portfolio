"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { ISLAND_RADIUS } from "@/lib/world"
import { PALETTE } from "../palette"
import { SEA_LEVEL } from "../terrain"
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
  uniform float uIsland;
  varying vec3 vWorld;
  void main() {
    float r = length(vWorld.xz);
    float shore = smoothstep(uIsland + 9.0, uIsland - 1.0, r);
    vec3 col = mix(uDeep, uShallow, shore);
    // Soft moving caustic sparkles.
    vec2 p = vWorld.xz * 0.35;
    float w = sin(p.x * 1.7 + uTime * 0.9) * sin(p.y * 1.9 - uTime * 0.7) + sin((p.x + p.y) * 2.3 + uTime * 1.3) * 0.5;
    col += smoothstep(1.05, 1.4, w) * 0.22 * (0.4 + shore);
    // Fade into the sky at the horizon.
    float far = smoothstep(40.0, 190.0, r);
    col = mix(col, uHorizon, far);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function Sea() {
  const sea = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: seaVertex,
        fragmentShader: seaFragment,
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new THREE.Color(PALETTE.seaDeep) },
          uShallow: { value: new THREE.Color(PALETTE.seaShallow) },
          uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
          uIsland: { value: ISLAND_RADIUS },
        },
      }),
    []
  )
  useFrame((_, dt) => {
    sea.uniforms.uTime.value += dt
  })
  const tap = useGroundTap()

  return (
    <mesh rotation-x={-Math.PI / 2} position-y={SEA_LEVEL} material={sea} {...tap}>
      <circleGeometry args={[260, 96]} />
    </mesh>
  )
}
