"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { skyUniforms } from "../sky/live"
import { shorelines } from "../shoreline"
import { SEA_LEVEL, type Pad } from "../terrain"

const foamFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFoam;
  varying vec2 vUv;
  void main() {
    // vUv.y runs across the surf band: 0 a little up the beach, ~0.21 the waterline, 1 out at sea.
    float t = vUv.y;
    float wobble = sin(vUv.x * 210.0 + uTime * 0.8) * 0.012 + sin(vUv.x * 57.0 - uTime * 0.5) * 0.018;
    // A crisp lip of foam that laps up and down the sand.
    float lap = 0.2 + sin(uTime * 0.9 + vUv.x * 6.283 * 3.0) * 0.035 + wobble;
    float lip = smoothstep(lap - 0.07, lap - 0.01, t) * (1.0 - smoothstep(lap + 0.02, lap + 0.09, t));
    // Bands that roll in toward the shore and fade.
    float band = fract(t * 2.2 + uTime * 0.18 + wobble * 3.0);
    float roll = smoothstep(0.0, 0.18, band) * (1.0 - smoothstep(0.26, 0.5, band));
    roll *= smoothstep(lap, lap + 0.15, t) * (1.0 - smoothstep(0.55, 1.0, t)) * 0.6;
    float a = max(lip, roll);
    gl_FragColor = vec4(uFoam, a * 0.92);
    #include <colorspace_fragment>
  }
`

/** Foam along the real coastline, the cove and its islet included. */
export function Surf({ pads }: { pads: Pad[] }) {
  const foam = useMemo(() => {
    const across = 5
    const inner = -0.7
    const outer = 2.6
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (const shore of shorelines(pads)) {
      const n = shore.length
      const first = pos.length / 3
      // Once round to its own start, so the last strip closes on the first.
      for (let j = 0; j <= n; j++) {
        const [x, z] = shore[j % n]
        const [a, b] = [shore[(j + n - 2) % n], shore[(j + 2) % n]]
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        const [ox, oz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
        for (let i = 0; i <= across; i++) {
          const t = i / across
          const r = inner + (outer - inner) * t
          pos.push(x + ox * r, 0, z + oz * r)
          // The foam's pattern was drawn for a shore of 143, and fits into this one a whole number of times.
          uv.push((j / n) * Math.max(1, Math.round((n * 1.3) / 143)), t)
        }
      }
      for (let j = 0; j < n; j++)
        for (let i = 0; i < across; i++) {
          const a0 = first + j * (across + 1) + i
          const b0 = first + (j + 1) * (across + 1) + i
          idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1)
        }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    const m = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: foamFragment,
      uniforms: { uTime: { value: 0 }, uFoam: skyUniforms.foam },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    return { g, m }
  }, [pads])

  useFrame((_, dt) => {
    foam.m.uniforms.uTime.value += dt
  })

  return <mesh position-y={SEA_LEVEL + 0.02} geometry={foam.g} material={foam.m} renderOrder={1} />
}
