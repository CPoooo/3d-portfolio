"use client"

import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { LIGHT, PALETTE } from "../palette"
import { rng } from "../terrain"

export function Clouds() {
  const group = useRef<THREE.Group>(null)
  const puffs = useMemo(() => {
    const r = rng(7)
    const out: { p: [number, number, number]; s: number }[] = []
    const clusters = 8
    for (let c = 0; c < clusters; c++) {
      const a = (c / clusters) * Math.PI * 2 + r() * 0.5
      const d = 70 + r() * 55
      const y = 24 + r() * 16
      const n = 5 + Math.floor(r() * 4)
      const size = 4 + r() * 3
      for (let i = 0; i < n; i++) {
        const k = i - (n - 1) / 2
        const off = (1 - Math.abs(k) / n) // big in the middle, small at the ends
        out.push({
          p: [Math.sin(a) * d + Math.cos(a) * k * size * 0.75, y + off * size * 0.35, -Math.cos(a) * d + Math.sin(a) * k * size * 0.75 + (r() - 0.5) * size],
          s: size * (0.55 + off * 0.6) * (0.85 + r() * 0.3),
        })
      }
    }
    return out
  }, [])
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    puffs.forEach((p, i) => {
      // Squashed so every cluster has the same flat underside.
      m.compose(new THREE.Vector3(...p.p), new THREE.Quaternion(), new THREE.Vector3(p.s, p.s * 0.62, p.s * 0.9))
      mesh.current!.setMatrixAt(i, m)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  }, [puffs])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: false,
        uniforms: { uTop: { value: new THREE.Color(PALETTE.cloud) }, uBottom: { value: new THREE.Color(PALETTE.cloudShade) } },
        vertexShader: /* glsl */ `
          varying float vUp; varying vec3 vN;
          void main(){
            vUp = position.y;
            vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop; uniform vec3 uBottom; varying float vUp; varying vec3 vN;
          void main(){
            // Bright tops, a cool shaded belly, a hint of sun on the sunny side.
            float t = smoothstep(-0.6, 0.7, vUp);
            vec3 col = mix(uBottom, uTop, t);
            col += vec3(1.0, 0.95, 0.85) * max(dot(vN, normalize(vec3(${LIGHT.sunOffset.join(".0, ")}.0))), 0.0) * 0.08;
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    []
  )
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.004
  })
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, material, puffs.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 24, 16]} />
      </instancedMesh>
    </group>
  )
}
