"use client"

/* eslint-disable react-hooks/immutability */

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { SWELL_GLSL, waterAt } from "../boat/sea"
import { PATCH } from "../boat/patch"
import { sea } from "../boat/sail-store"
import { COASTS, shoreUniforms } from "../boat/shores"
import { PALETTE } from "../palette"
import { SEA_LEVEL } from "../terrain"
import { chart } from "./chart-store"
import type { Route } from "./route"

/** Half the ribbon's width. */
const HALF = 0.72
/** It starts this far ahead of the boat, and this much of it lies on the water at once. */
const AHEAD = 4.2
const SHOWN = 95
/** How fast it unrolls, in units per second, and the size of the roll it comes off. */
const UNROLL = 70
const ROLL = 0.75
const LIFT = 0.1

/** A strip of card on the water, from the bow toward where you're going. It rolls out when the course is set and rides the same swell as the boat. */
export function Ribbon() {
  const strip = useRef<THREE.Mesh>(null)
  const roll = useRef<THREE.Mesh>(null)
  const pin = useRef<THREE.Group>(null)
  const laid = useRef<{ route: Route; from: number; fresh: boolean } | null>(null)
  const material = useMemo(() => ribbonMaterial(), [])
  const card = useMemo(() => new THREE.MeshBasicMaterial({ color: SUN, toneMapped: false }), [])
  const orange = useMemo(() => new THREE.MeshBasicMaterial({ color: PALETTE.accent, toneMapped: false }), [])
  useEffect(
    () => () => {
      material.dispose()
      card.dispose()
      orange.dispose()
    },
    [material, card, orange]
  )

  useFrame(() => {
    const [s, r, p] = [strip.current, roll.current, pin.current]
    if (!s || !r || !p) return
    const { course } = chart
    const show = !!course && sea.aboard && sea.blend > 0.5
    s.visible = p.visible = show
    r.visible = false
    if (!course || !show) {
      if (!course) laid.current = null
      return
    }
    if (laid.current?.route !== course.route) {
      // Laid again on the way: it's already out, so only the line changes.
      laid.current = { route: course.route, from: sea.water.t, fresh: !laid.current }
      s.geometry.dispose()
      s.geometry = stripGeometry(course.route)
    }
    const { from, fresh } = laid.current
    const start = course.made + AHEAD
    const rolled = fresh ? (sea.water.t - from) * UNROLL : Infinity
    const end = Math.min(course.route.length, course.made + SHOWN, start + rolled)
    const u = material.uniforms
    u.uTime.value = sea.water.t
    u.uSwell.value = sea.water.swell
    u.uFrom.value = start
    u.uTo.value = end
    u.uFade.value = end === course.route.length || rolled < SHOWN ? 0.01 : 26
    u.uBoat.value.set(sea.boat.x, sea.boat.z)

    const left = 1 - rolled / SHOWN
    if (left > 0 && end > start) {
      const [x, z, turn] = pointAt(course.route, end)
      const size = ROLL * Math.sqrt(left)
      r.visible = true
      r.position.set(x, SEA_LEVEL + LIFT + waterAt(x, z, sea.water) + size, z)
      r.rotation.set(0, turn, 0)
      r.scale.set(1, size, size)
    }

    // A paper arrow bobs over the end, and stands taller the further off it is, so you can always find it.
    const [ex, ez] = course.route.points[course.route.points.length - 1]
    const far = Math.hypot(ex - sea.boat.x, ez - sea.boat.z)
    p.position.set(ex, SEA_LEVEL + 3.2 + far * 0.035 + Math.sin(sea.water.t * 2.4) * 0.35, ez)
    p.scale.setScalar(1 + far / 70)
    p.rotation.y = sea.water.t * 1.1
  })

  return (
    <>
      <mesh ref={strip} material={material} frustumCulled={false} visible={false} renderOrder={1}>
        <bufferGeometry />
      </mesh>
      <mesh ref={roll} material={card} visible={false}>
        <primitive object={ROLL_SHAPE} attach="geometry" />
      </mesh>
      <group ref={pin} visible={false}>
        <mesh material={orange}>
          <primitive object={ARROW} attach="geometry" />
        </mesh>
      </group>
    </>
  )
}

const SUN = "#ffd35c"
const ROLL_SHAPE = new THREE.CylinderGeometry(1, 1, HALF * 2, 20).rotateZ(Math.PI / 2)
const ARROW = (() => {
  const s = new THREE.Shape([[0, -1.3], [1.2, 0.1], [0.5, 0.1], [0.5, 1.5], [-0.5, 1.5], [-0.5, 0.1], [-1.2, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)))
  return new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.12)
})()

/** The spot and direction a distance along the route. */
function pointAt({ points, at }: Route, along: number): [number, number, number] {
  let i = at.findIndex((d) => d >= along)
  if (i < 1) i = i < 0 ? points.length - 1 : 1
  const [a, b] = [points[i - 1], points[i]]
  const k = (along - at[i - 1]) / (at[i] - at[i - 1] || 1)
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]
}

function stripGeometry({ points, at }: Route) {
  const pos: number[] = []
  const line: number[] = []
  const idx: number[] = []
  points.forEach(([x, z], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
    for (const side of [-1, 1]) {
      pos.push(x + nx * side * HALF, 0, z + nz * side * HALF)
      line.push(at[i], side)
    }
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("line", new THREE.Float32BufferAttribute(line, 2))
  g.setIndex(idx)
  return g
}

function ribbonMaterial() {
  const color = (c: string) => ({ value: new THREE.Color(c) })
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    defines: { COASTS },
    uniforms: {
      uTime: { value: 0 },
      uSwell: { value: 0 },
      uFrom: { value: 0 },
      uTo: { value: 0 },
      uFade: { value: 1 },
      uBoat: { value: new THREE.Vector2() },
      uSunny: color(SUN),
      uEdge: color(PALETTE.white),
      uArrow: color(PALETTE.accent),
      ...shoreUniforms,
    },
    vertexShader: /* glsl */ `
      attribute vec2 line;
      uniform float uTime;
      uniform float uSwell;
      uniform vec2 uBoat;
      uniform vec3 uCoasts[COASTS];
      varying vec2 vLine;
      ${SWELL_GLSL}
      void main() {
        vLine = line;
        vec3 p = position;
        // The very swell the sea patch draws, so it lies on the water and not in it.
        float show = exposureAt(p.xz) * uSwell * (1.0 - smoothstep(${PATCH.fadeFrom.toFixed(1)}, ${(PATCH.radius - 1).toFixed(1)}, distance(p.xz, uBoat)));
        p.y = ${(SEA_LEVEL + LIFT).toFixed(3)} + swellAt(p.xz, uTime).x * show;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFrom;
      uniform float uTo;
      uniform float uFade;
      uniform vec3 uSunny;
      uniform vec3 uEdge;
      uniform vec3 uArrow;
      varying vec2 vLine;
      void main() {
        if (vLine.x < uFrom || vLine.x > uTo) discard;
        float side = abs(vLine.y);
        // Arrows cut out of orange card slide along it the way you should go.
        float s = fract((vLine.x + side * 0.62 - uTime * 3.2) / 3.4);
        float arrow = step(0.34, s) * step(s, 0.56) * step(side, 0.6);
        vec3 col = mix(mix(uSunny, uArrow, arrow), uEdge, step(0.76, side));
        float alpha = smoothstep(uFrom, uFrom + 1.4, vLine.x) * (1.0 - smoothstep(uTo - uFade, uTo, vLine.x));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  })
}
