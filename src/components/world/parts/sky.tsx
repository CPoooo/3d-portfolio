"use client"

import { useMemo } from "react"
import * as THREE from "three"

import { LIGHT, PALETTE } from "../palette"

export function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color(PALETTE.skyTop) },
          uMid: { value: new THREE.Color(PALETTE.skyMid) },
          uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
          uDisc: { value: new THREE.Color(PALETTE.sunDisc) },
          uSun: { value: new THREE.Vector3(...LIGHT.sunOffset).normalize() },
        },
        vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uDisc; uniform vec3 uSun; varying vec3 vDir;
          void main(){
            vec3 d = normalize(vDir);
            float h = clamp(d.y, 0.0, 1.0);
            vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
            col = mix(col, uTop, smoothstep(0.18, 0.75, h));
            float s = max(dot(d, uSun), 0.0);
            // A clean round sun with a soft rim, a warm halo and a wide glow.
            float disc = smoothstep(0.9988, 0.9993, s);
            col = mix(col, uDisc * 1.25, disc);
            col += vec3(1.0, 0.9, 0.7) * (pow(s, 90.0) * 0.45 + pow(s, 10.0) * 0.16);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    []
  )
  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  )
}
