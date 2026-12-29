"use client"

 

import { useEffect, useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

import { Card } from "../boat/card"
import { peering } from "../deck/deck-state"
import { FINISH, PALETTE } from "../palette"
import { skyUniforms } from "../sky/live"
import { SEA_LEVEL } from "../terrain"
import { ARMS, ISLES, outline, type Isle } from "./isles"

/**
 * The other islands, as the card cut-outs you see from the water. Each one's
 * own session builds the real place; until then a striped barrier stands at the
 * dock, so nobody wonders why there's nothing to do.
 */
export function Isles() {
  const material = useMemo(() => farCard(), [])
  const isles = useMemo(() => ISLES.map((isle) => ({ isle, geometry: isleGeometry(isle) })), [])
  useEffect(
    () => () => {
      material.dispose()
      isles.forEach((i) => i.geometry.dispose())
    },
    [material, isles]
  )
  useFrame(() => {
    nearer.value = peering() ? 0.35 : 1
  })
  return isles.map(({ isle, geometry }) => <mesh key={isle.id} geometry={geometry} material={material} position={[isle.x, SEA_LEVEL, isle.z]} />)
}

/** 1 to the naked eye. Smaller through the spyglass, which clears the haze. */
const nearer = { value: 1 }

/** Matte card that takes on the colour of the horizon with distance, but never disappears into it. */
function farCard() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte.roughness, fog: false })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uHorizon = skyUniforms.horizon
    shader.uniforms.uNear = nearer
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 uHorizon;\nuniform float uNear;\nvoid main() {")
      .replace("#include <tonemapping_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon, 0.62 * smoothstep(60.0, 300.0, length(vViewPosition) * uNear));\n#include <tonemapping_fragment>")
  }
  m.customProgramCacheKey = () => "far-card"
  return m
}

type Look = { top: string; rim: string }
const LOOKS: Record<Isle["id"], Look> = {
  phone: { top: PALETTE.visor, rim: PALETTE.white },
  arcade: { top: "#ff9fc0", rim: "#ffd0df" },
  commits: { top: PALETTE.grass, rim: PALETTE.grassLight },
}

/** Heights of the stacked sheets above the water. */
const SAND = 0.5
const TOP = 1.05

function isleGeometry(isle: Isle) {
  const card = new Card()
  const here = { ...isle, x: 0, z: 0 }
  const layer = (out: number, from: number, to: number, color: string, edge = color) => {
    const s = new THREE.Shape(outline(here, out).map(([x, z]) => new THREE.Vector2(x, -z)))
    const g = new THREE.ExtrudeGeometry(s, { depth: to - from, bevelEnabled: false })
    g.rotateX(-Math.PI / 2).translate(0, from, 0)
    card.solid(g, color, edge)
  }
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, color: string, edge?: string) => card.solid(g.translate(x, y, z), color, edge)
  const { top, rim } = LOOKS[isle.id]
  layer(0.9, -0.6, 0.1, PALETTE.foam)
  layer(0, 0, SAND, PALETTE.sand, PALETTE.wetSand)
  layer(-2.2, SAND, SAND + 0.35, rim)
  layer(-3, SAND, TOP, top)

  if (isle.id === "phone") {
    // A home screen of rounded tiles.
    const colors = [PALETTE.accent, PALETTE.seaShallow, "#ffd35c", "#ff8fab", PALETTE.grass, "#7a5bd0", PALETTE.white, PALETTE.seaDeep]
    colors.forEach((c, i) => put(tile(3.2), (i % 2 ? 1 : -1) * 3.1, TOP, -12 + Math.floor(i / 2) * 6.4, c))
    put(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 16), 0, TOP + 0.2, 16.4, PALETTE.white)
  } else if (isle.id === "arcade") {
    const buttons: [number, number, string][] = [[11, -6.4, "#ffd35c"], [15.2, -2.2, PALETTE.seaShallow], [6.8, -2.2, PALETTE.grass], [11, 2, PALETTE.accent]]
    buttons.forEach(([x, z, c]) => put(new THREE.CylinderGeometry(1.9, 1.9, 1.1, 20), x, TOP + 0.4, z, c))
    put(new THREE.CylinderGeometry(3, 3.4, 0.8, 24), -11.5, TOP + 0.3, -2.6, PALETTE.visor)
    put(new THREE.CylinderGeometry(0.5, 0.5, 4.2, 12).rotateZ(0.16), -11.8, TOP + 2.4, -2.6, PALETTE.white)
    put(new THREE.SphereGeometry(1.5, 18, 12), -12.2, TOP + 4.9, -2.6, "#e2513d")
  } else {
    // A staircase tower on each arm of the star.
    ARMS.forEach(({ x, z }, k) => {
      const steps = [7, 5, 4, 3][k]
      for (let i = 0; i < steps; i++) {
        const size = 4.4 - (i / steps) * 2.6
        put(new THREE.BoxGeometry(size, 1.25, size), x * 0.78, TOP + 0.62 + i * 1.25, z * 0.78, i % 2 ? PALETTE.white : [PALETTE.accent, PALETTE.seaShallow, "#ffd35c", "#ff8fab"][k])
      }
    })
  }

  // The dock and its barrier, where the boat ties up.
  const [s, c] = [Math.sin(isle.moor), -Math.cos(isle.moor)]
  const at = (r: number, side: number): [number, number] => [s * r - c * side, c * r + s * side]
  const turn = Math.atan2(s, c)
  const edge = isle.shore(isle.moor)
  for (const side of [-1.5, 1.5]) {
    const [x, z] = at(edge - 1.6, side)
    put(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 8), x, SAND + 0.85, z, PALETTE.bark)
  }
  for (const [i, up] of [1.45, 0.95].entries())
    for (let k = 0; k < 5; k++) {
      const [x, z] = at(edge - 1.6, -1.6 + k * 0.8)
      put(new THREE.BoxGeometry(0.8, 0.34, 0.1).rotateY(turn), x, SAND + up, z, (k + i) % 2 ? PALETTE.accent : PALETTE.white)
    }
  return card.build()
}

function tile(size: number) {
  const [h, r] = [size / 2, size * 0.28]
  const s = new THREE.Shape()
  s.moveTo(-h + r, -h)
  s.lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r)
  s.lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h)
  s.lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r)
  s.lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h)
  return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false }).rotateX(-Math.PI / 2)
}
