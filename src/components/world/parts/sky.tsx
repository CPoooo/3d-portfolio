"use client"

// three.js objects are built once in useMemo and changed in place, which is
// idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useEffect, useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"

import { catchUp, nearestTurn, timeOfDay } from "@/lib/time-of-day"
import { rng } from "../terrain"
import { wind } from "../wind"
import { setSky, SKY_GLOW, skyGlowUniforms, skyLights, skyUniforms } from "../sky/live"

/**
 * The sky at the shared time of day (lib/time-of-day.ts): the dome with its sun
 * and moon, the stars, the haze, and the two lights that fill the shadows. The key
 * light, the clouds, the sea and the surf read the same colours from sky/live.ts.
 */
export function Sky() {
  const scene = useThree((s) => s.scene)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const haze = useRef<THREE.Fog>(null)
  const stars = useRef<THREE.Points>(null)
  const shown = useRef<number | null>(null)
  const round = useRef<THREE.Group>(null)

  useEffect(
    () => () => {
      scene.environmentIntensity = 1
      setSky(0)
    },
    [scene]
  )

  useFrame(({ camera }, dt) => {
    // The sky is as far away from everywhere on the island.
    round.current!.position.set(camera.position.x, 0, camera.position.z)
    // Every frame: drei's Environment puts the intensity back to 1 whenever the page around it re-renders.
    scene.environmentIntensity = skyLights.reflections

    const target = timeOfDay.get()
    // The first look is the right one at once. The clock only knows one day, so going back to it takes the short way round.
    const last = shown.current === null ? target : timeOfDay.byHand() ? shown.current : nearestTurn(shown.current, target)
    const next = catchUp(last, target, dt)
    if (next === shown.current) return
    shown.current = next
    setSky(next)

    const l = skyLights
    hemi.current!.color.copy(l.hemi.sky)
    hemi.current!.groundColor.copy(l.hemi.ground)
    hemi.current!.intensity = l.hemi.intensity
    rim.current!.color.copy(l.rim.color)
    rim.current!.intensity = l.rim.intensity
    haze.current!.color.copy(skyUniforms.horizon.value)
    // Nothing to draw by day: hidden, the stars cost no draw call.
    stars.current!.visible = skyUniforms.stars.value > 0
    scene.environmentIntensity = l.reflections
  })

  return (
    <>
      <fog ref={haze} attach="fog" args={["#ffffff", 70, 240]} />
      <hemisphereLight ref={hemi} />
      {/* From behind the island: lifts edges off the background, like studio lighting. */}
      <directionalLight ref={rim} position={[-18, 14, -26]} />
      <group ref={round}>
        <Dome />
        <Stars points={stars} />
      </group>
    </>
  )
}

function Dome() {
  const material = useMemo(() => {
    const u = skyUniforms
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: u.top, uMid: u.mid, uHorizon: u.horizon, uDisc: u.disc, ...skyGlowUniforms },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uDisc;
        varying vec3 vDir;
        ${SKY_GLOW}
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
          col = mix(col, uTop, smoothstep(0.18, 0.75, h));
          // Sun and moon sink into the haze: the far sea is the sky's own colour, so its edge would cut them off in mid air.
          float clear = smoothstep(-0.013, 0.016, d.y);
          // A clean round sun with a soft rim, inside a warm halo and a wide glow.
          col = mix(col, uDisc * 1.25, smoothstep(0.9988, 0.9993, dot(d, uSun)) * clear);
          col = skyGlow(col, d);
          // The moon: a pale disc, shaded on one side like a ball.
          float shaded = smoothstep(0.9986, 0.9997, dot(d, normalize(uMoonAt + vec3(0.016, 0.01, 0.0))));
          col = mix(col, mix(vec3(0.55, 0.66, 0.88), vec3(1.0, 0.98, 0.92), shaded), smoothstep(0.99935, 0.99955, dot(d, uMoonAt)) * uMoon * clear);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
  }, [])
  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  )
}

const STAR_COUNT = 900

/** Stars as one set of points: sharp at any size and a single draw call. Each keeps its own slow twinkle. */
function Stars({ points }: { points: React.RefObject<THREE.Points | null> }) {
  const geometry = useMemo(() => {
    const r = rng(23)
    const at: number[] = []
    const look: number[] = []
    for (let i = 0; i < STAR_COUNT; i++) {
      const a = r() * Math.PI * 2
      // More of them low down, where the camera can see.
      const y = 0.005 + r() ** 1.7 * 0.98
      const flat = Math.sqrt(1 - y * y)
      at.push(Math.sin(a) * flat * 380, y * 380, -Math.cos(a) * flat * 380)
      look.push(1.4 + r() ** 5 * 2.6, r() * Math.PI * 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute("look", new THREE.Float32BufferAttribute(look, 2))
    return g
  }, [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uStars: skyUniforms.stars, uTime: wind.uTime, uRatio: { value: 1 }, uMoonAt: skyGlowUniforms.uMoonAt },
        vertexShader: /* glsl */ `
          attribute vec2 look; uniform float uTime; uniform float uRatio; uniform float uStars; uniform vec3 uMoonAt; varying float vA;
          void main(){
            vec3 d = normalize(position);
            float twinkle = 0.82 + 0.18 * sin(uTime * 0.9 + look.y);
            // They fade into the haze, and give way to the moon.
            vA = uStars * twinkle * smoothstep(0.0, 0.04, d.y) * (1.0 - smoothstep(0.9975, 0.9988, dot(d, uMoonAt)));
            gl_PointSize = look.x * uRatio;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying float vA;
          void main(){
            float r = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(0.88, 0.93, 1.0, vA * (1.0 - smoothstep(0.45, 1.0, r)));
            #include <colorspace_fragment>
          }`,
      }),
    []
  )
  useFrame(({ viewport }) => {
    material.uniforms.uRatio.value = viewport.dpr
  })
  return <points ref={points} geometry={geometry} material={material} visible={false} frustumCulled={false} />
}
