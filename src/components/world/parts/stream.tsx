"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { landAt, STREAM, STREAM_HALF } from "../land"
import { skyUniforms } from "../sky/live"
import { SEA_LEVEL, type Pad } from "../terrain"

/** Strips across the water, and how high it stands over its bed. */
const ACROSS = 4
const DEEP = 0.2
/** It fills its bed from bank to bank. */
const HALF = STREAM_HALF + 0.35

/** Water running from the Needle's foot down to the west bay. Whoever steps in rides along (character.tsx). */
export function Stream({ pads }: { pads: Pad[] }) {
  const { g, m } = useMemo(() => {
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    let gone = 0
    STREAM.forEach(([x, z], i) => {
      const [a, b] = [STREAM[Math.max(0, i - 1)], STREAM[Math.min(STREAM.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const [sx, sz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
      if (i) gone += Math.hypot(x - STREAM[i - 1][0], z - STREAM[i - 1][1])
      const y = Math.max(landAt(x, z, pads) + DEEP, SEA_LEVEL + 0.03)
      for (let k = 0; k <= ACROSS; k++) {
        const s = (k / ACROSS) * 2 - 1
        pos.push(x + sx * s * HALF, y, z + sz * s * HALF)
        uv.push(s, gone)
      }
      if (i) for (let k = 0; k < ACROSS; k++) {
        const [n, o] = [i * (ACROSS + 1) + k, (i - 1) * (ACROSS + 1) + k]
        idx.push(o, n, o + 1, o + 1, n, n + 1)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uWater: skyUniforms.seaShallow, uFoam: skyUniforms.foam, uHorizon: skyUniforms.horizon },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `varying vec2 vUv; varying float vFar; void main(){ vUv = uv; vec4 e = modelViewMatrix * vec4(position,1.0); vFar = -e.z; gl_Position = projectionMatrix * e; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uWater; uniform vec3 uFoam; uniform vec3 uHorizon;
        varying vec2 vUv; varying float vFar;
        void main() {
          float run = vUv.y - uTime * 5.0;
          // Long streaks that slide past each other, and foam along both banks.
          float streak = sin(run * 0.9 + sin(vUv.x * 5.0) * 2.0) * sin(vUv.x * 9.0 + run * 0.23);
          float bank = smoothstep(0.7, 0.92, abs(vUv.x) + sin(run * 1.7 + vUv.x * 3.0) * 0.06);
          vec3 col = mix(uWater, uFoam, max(smoothstep(0.55, 0.8, streak) * 0.7, bank * 0.9));
          col = mix(col, uHorizon, smoothstep(70.0, 240.0, vFar));
          gl_FragColor = vec4(col, 0.9 * (1.0 - smoothstep(0.96, 1.0, abs(vUv.x))));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    return { g, m }
  }, [pads])
  useFrame((_, dt) => {
    m.uniforms.uTime.value += Math.min(dt, 0.1)
  })
  return <mesh geometry={g} material={m} renderOrder={1} />
}
