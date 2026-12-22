"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { approachPoint, clampToIsland, FOOTPRINT, type Vec2 } from "@/lib/walk"
import { ISLAND_RADIUS, WALK_RADIUS, type Place } from "@/lib/world"
import { tapAllowed, walkToPoint, world } from "./store"
import { FINISH, LIGHT } from "./palette"
import { beachAt, biomeWeights, heightAt, PALETTE, rng, SEA_LEVEL, shoreRadius, type Pad } from "./terrain"
import { blobTexture, breathe, sway, wind } from "./wind"


export function padsFor(places: Place[]): Pad[] {
  return [{ x: 0, z: 0, r: 3 }, ...places.map((p) => ({ x: p.position[0], z: p.position[1], r: (FOOTPRINT[p.landmark] ?? 1) + 1.2 }))]
}

/* ---------------------------------------------------------------- island */

export function Island({ pads }: { pads: Pad[] }) {
  const geometry = useMemo(() => {
    const rings = 72
    const segs = 180
    const outer = ISLAND_RADIUS + 3.5
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    const c = new THREE.Color()
    const grass = new THREE.Color(PALETTE.grass)
    const grassLight = new THREE.Color(PALETTE.grassLight)
    const mesa = new THREE.Color(PALETTE.mesa)
    const mesaLight = new THREE.Color(PALETTE.mesaLight)
    const coast = new THREE.Color(PALETTE.coast)
    const sand = new THREE.Color(PALETTE.sand)
    const wet = new THREE.Color(PALETTE.wetSand)
    const deep = new THREE.Color(PALETTE.grassDeep)
    const tmp = new THREE.Color()

    pos.push(0, heightAt(0, 0, pads), 0)
    col.push(grass.r, grass.g, grass.b)
    for (let i = 1; i <= rings; i++) {
      // Rings get denser toward the shore, where the shape changes fastest.
      const r = outer * Math.pow(i / rings, 0.85)
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2
        const x = Math.sin(a) * r
        const z = -Math.cos(a) * r
        const y = heightAt(x, z, pads)
        pos.push(x, y, z)
        const w = biomeWeights(x, z)
        const n = Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.5 + 0.5
        c.setRGB(0, 0, 0)
        c.add(tmp.copy(grass).lerp(grassLight, n * 0.55 + y * 0.4).lerp(deep, Math.max(0, -y) * 1.4).multiplyScalar(w.meadow))
        // Mesa: layered red bands that follow height, like eroded rock.
        const band = Math.sin(y * 9 + x * 0.05) * 0.5 + 0.5
        c.add(tmp.copy(mesa).lerp(mesaLight, band * 0.6 + n * 0.2).multiplyScalar(w.mesa))
        c.add(tmp.copy(coast).lerp(grassLight, (1 - n) * 0.25).multiplyScalar(w.coast))
        c.lerp(sand, beachAt(x, z))
        if (y < SEA_LEVEL + 0.15) c.lerp(wet, Math.min(1, (SEA_LEVEL + 0.15 - y) * 2))
        col.push(c.r, c.g, c.b)
      }
    }
    for (let j = 0; j < segs; j++) idx.push(0, 1 + ((j + 1) % segs), 1 + j)
    for (let i = 1; i < rings; i++) {
      const a0 = 1 + (i - 1) * segs
      const a1 = 1 + i * segs
      for (let j = 0; j < segs; j++) {
        const j1 = (j + 1) % segs
        idx.push(a0 + j, a0 + j1, a1 + j, a0 + j1, a1 + j1, a1 + j)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }, [pads])

  const tap = useTap()

  return (
    <mesh geometry={geometry} receiveShadow {...tap}>
      <meshStandardMaterial vertexColors roughness={FINISH.ground.roughness} metalness={0} />
    </mesh>
  )
}

/** A tap (not a drag) on the ground walks the character there. */
function useTap() {
  const down = useRef<{ x: number; y: number; t: number } | null>(null)
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      down.current = { x: e.clientX, y: e.clientY, t: performance.now() }
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      const d = down.current
      down.current = null
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 600) return
      if (!tapAllowed()) return
      e.stopPropagation()
      walkToPoint(clampToIsland([e.point.x, e.point.z], WALK_RADIUS))
    },
  }
}

/* ---------------------------------------------------------------- sea */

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

const foamFragment = /* glsl */ `
  uniform float uTime;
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
    gl_FragColor = vec4(vec3(1.0), a * 0.92);
    #include <colorspace_fragment>
  }
`

export function Sea({ pads }: { pads: Pad[] }) {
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
  const foam = useMemo(() => {
    // Find where the ground meets the water at each angle, so the surf hugs the real coastline.
    const segs = 192
    const across = 5
    const inner = -0.7
    const outer = 2.6
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2
      const sx = Math.sin(a)
      const sz = -Math.cos(a)
      const shore = shoreRadius(a, pads)
      for (let i = 0; i <= across; i++) {
        const t = i / across
        const r = shore + inner + (outer - inner) * t
        pos.push(sx * r, 0, sz * r)
        uv.push(j / segs, t)
      }
    }
    for (let j = 0; j < segs; j++)
      for (let i = 0; i < across; i++) {
        const a0 = j * (across + 1) + i
        const b0 = (j + 1) * (across + 1) + i
        idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    const m = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: foamFragment,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    return { g, m }
  }, [pads])

  useFrame((_, dt) => {
    sea.uniforms.uTime.value += dt
    foam.m.uniforms.uTime.value += dt
  })

  const tap = useTap()

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={SEA_LEVEL} material={sea} {...tap}>
        <circleGeometry args={[260, 96]} />
      </mesh>
      <mesh position-y={SEA_LEVEL + 0.02} geometry={foam.g} material={foam.m} renderOrder={1} />
    </>
  )
}

/* ---------------------------------------------------------------- sky */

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

/** Far islands so the horizon is never empty. */
export function FarIslands() {
  const items = useMemo(() => {
    const r = rng(11)
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.5 + r() * 0.3
      const d = 135 + r() * 45
      return {
        p: [Math.sin(a) * d, SEA_LEVEL - 1, -Math.cos(a) * d] as [number, number, number],
        s: [12 + r() * 14, 3 + r() * 5, 12 + r() * 14] as [number, number, number],
        // Aerial perspective: far land takes on the haze of the horizon.
        color: "#" + new THREE.Color(i % 3 === 1 ? PALETTE.mesa : PALETTE.leaf).lerp(new THREE.Color(PALETTE.skyHorizon), 0.45).getHexString(),
      }
    })
  }, [])
  return (
    <>
      {items.map((it, i) => (
        <mesh key={i} position={it.p} scale={it.s}>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={it.color} roughness={1} />
        </mesh>
      ))}
    </>
  )
}

/* ---------------------------------------------------------------- scatter */

/**
 * A mesa column with layered rock bands baked into vertex colours, a pale cap,
 * and a slightly wobbly outline so no two faces catch the light the same way.
 */
function strataColumn() {
  const g = new THREE.CylinderGeometry(0.82, 1, 1, 14, 10, false)
  const p = g.attributes.position as THREE.BufferAttribute
  const colors: number[] = []
  const bands = [PALETTE.mesaDark, PALETTE.mesa, PALETTE.mesaLight, PALETTE.mesa, PALETTE.mesaDark, PALETTE.mesaLight].map((c) => new THREE.Color(c))
  const cap = new THREE.Color(PALETTE.mesaCap)
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const a = Math.atan2(x, z)
    const r = Math.hypot(x, z)
    const top = y > 0.499 && r < 0.83
    if (r > 0.01) {
      const wob = 1 + Math.sin(a * 3 + y * 4) * 0.05 + Math.sin(a * 7) * 0.025
      p.setX(i, x * wob)
      p.setZ(i, z * wob)
    }
    if (top) c.copy(cap)
    else {
      const t = (y + 0.5) * (bands.length - 1)
      const k = Math.floor(t)
      c.copy(bands[k]).lerp(bands[Math.min(bands.length - 1, k + 1)], t - k)
    }
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

type Instance = { p: [number, number, number]; s: [number, number, number]; r?: number; color?: string }

function Instanced({
  items,
  children,
  castShadow = false,
  receiveShadow = true,
  color,
  geometry,
  material,
  renderOrder,
}: {
  items: Instance[]
  children?: React.ReactNode
  castShadow?: boolean
  receiveShadow?: boolean
  color?: boolean
  geometry?: THREE.BufferGeometry
  material?: THREE.Material
  renderOrder?: number
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const c = new THREE.Color()
    items.forEach((it, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.r ?? 0)
      m.compose(new THREE.Vector3(...it.p), q, new THREE.Vector3(...it.s))
      ref.current!.setMatrixAt(i, m)
      if (color && it.color) ref.current!.setColorAt(i, c.set(it.color))
    })
    ref.current!.instanceMatrix.needsUpdate = true
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true
  }, [items, color])
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      renderOrder={renderOrder}
    >
      {children}
    </instancedMesh>
  )
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t))
}

/** Stepping-stone paths from the landing spot to every place: a quiet guide for the eye. */
function paths(places: Place[]) {
  return places.map((p) => {
    const end = approachPoint(p.position, p.landmark, [0, 0])
    const len = Math.hypot(...end)
    const start: Vec2 = [(end[0] / len) * 3.1, (end[1] / len) * 3.1]
    // Bend each path a little so they read as trails, not spokes.
    const bend = (p.position[0] > 0 ? 1 : -1) * Math.min(2.2, len * 0.12)
    const ctrl: Vec2 = [(start[0] + end[0]) / 2 + (-end[1] / len) * bend, (start[1] + end[1]) / 2 + (end[0] / len) * bend]
    return { start, ctrl, end }
  })
}

function bezier(a: Vec2, c: Vec2, b: Vec2, t: number): Vec2 {
  const u = 1 - t
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]
}

export function Scatter({ places, pads }: { places: Place[]; pads: Pad[] }) {
  const data = useMemo(() => {
    const r = rng(42)
    const trails = paths(places)
    const stones: Instance[] = []
    const segs: [Vec2, Vec2][] = []
    for (const t of trails) {
      const n = Math.max(2, Math.round(Math.hypot(t.end[0] - t.start[0], t.end[1] - t.start[1]) / 0.95))
      let prev = t.start
      for (let i = 0; i <= n; i++) {
        const q = bezier(t.start, t.ctrl, t.end, i / n)
        const s = 0.27 + r() * 0.08
        stones.push({ p: [q[0], heightAt(q[0], q[1], pads) + 0.02, q[1]], s: [s, 0.06, s * (0.8 + r() * 0.3)], r: r() * 3 })
        segs.push([prev, q])
        prev = q
      }
    }

    const clear = (x: number, z: number, room = 1) => {
      if (Math.hypot(x, z) < 5.5 || Math.hypot(x, z) > ISLAND_RADIUS - 3.2) return false
      for (const p of places) if (Math.hypot(x - p.position[0], z - p.position[1]) < (FOOTPRINT[p.landmark] ?? 1) + 2 + room) return false
      for (const [a, b] of segs) if (distToSegment([x, z], a, b) < 0.9 + room * 0.5) return false
      return true
    }

    const trunks: Instance[] = []
    const canopies: Instance[] = []
    const palms: Instance[] = []
    const fronds: Instance[] = []
    const rocks: Instance[] = []
    const flowers: Instance[] = []
    const tufts: Instance[] = []
    const cacti: Instance[] = []
    const mesas: Instance[] = []

    const sample = (count: number, pick: (x: number, z: number, w: ReturnType<typeof biomeWeights>) => boolean, room: number) => {
      const out: Vec2[] = []
      let tries = 0
      while (out.length < count && tries++ < count * 40) {
        const a = r() * Math.PI * 2
        const d = Math.sqrt(r()) * (ISLAND_RADIUS - 2)
        const x = Math.sin(a) * d
        const z = -Math.cos(a) * d
        if (!clear(x, z, room)) continue
        if (!pick(x, z, biomeWeights(x, z))) continue
        if (out.some((o) => Math.hypot(o[0] - x, o[1] - z) < room * 1.6)) continue
        out.push([x, z])
      }
      return out
    }

    for (const [x, z] of sample(30, (x, z, w) => w.meadow > 0.6, 1.4)) {
      const s = 0.8 + r() * 0.55
      const y = heightAt(x, z, pads)
      trunks.push({ p: [x, y + 0.7 * s, z], s: [s, s, s] })
      canopies.push({ p: [x, y + 2.05 * s, z], s: [1.15 * s, 1.05 * s, 1.15 * s], color: r() > 0.5 ? PALETTE.leaf : PALETTE.leafLight })
      canopies.push({ p: [x + 0.45 * s, y + 1.6 * s, z + 0.2 * s], s: [0.72 * s, 0.66 * s, 0.72 * s], color: PALETTE.leafLight })
    }
    for (const [x, z] of sample(10, (x, z, w) => w.coast > 0.6 && beachAt(x, z) < 0.9, 1.6)) {
      const s = 0.9 + r() * 0.4
      const y = heightAt(x, z, pads)
      const lean = r() * Math.PI * 2
      const tx = Math.sin(lean) * 0.55 * s
      const tz = Math.cos(lean) * 0.55 * s
      palms.push({ p: [x + tx / 2, y + 1.3 * s, z + tz / 2], s: [s, s, s], r: lean })
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2 + r() * 0.3
        fronds.push({ p: [x + tx + Math.sin(fa) * 0.75 * s, y + 2.55 * s, z + tz + Math.cos(fa) * 0.75 * s], s: [0.3 * s, 0.08 * s, 1.05 * s], r: fa })
      }
    }
    for (const [x, z] of sample(16, (x, z, w) => w.mesa > 0.6, 1)) {
      const s = 0.5 + r() * 0.5
      cacti.push({ p: [x, heightAt(x, z, pads) + 0.55 * s, z], s: [s, s, s], r: r() * 3 })
    }
    for (const [x, z] of sample(40, () => true, 0.6)) {
      const s = 0.18 + r() * 0.42
      const w = biomeWeights(x, z)
      rocks.push({
        p: [x, heightAt(x, z, pads) + s * 0.25, z],
        s: [s * (1 + r() * 0.6), s * 0.7, s],
        r: r() * 6,
        color: w.mesa > 0.5 ? PALETTE.mesaDark : PALETTE.rock,
      })
    }
    const petals = ["#ffffff", "#ffd84a", "#ff7fa8", "#8fd0ff"]
    for (const [x, z] of sample(240, (x, z, w) => w.meadow > 0.55 || (w.coast > 0.6 && beachAt(x, z) < 0.3), 0.18)) {
      const s = 0.09 + r() * 0.06
      flowers.push({ p: [x, heightAt(x, z, pads) + 0.16, z], s: [s, s, s], color: petals[Math.floor(r() * petals.length)] })
    }
    for (const [x, z] of sample(520, (x, z, w) => (w.meadow > 0.4 || w.coast > 0.5) && beachAt(x, z) < 0.5, 0.12)) {
      const s = 0.14 + r() * 0.16
      tufts.push({
        p: [x, heightAt(x, z, pads) + s * 0.55, z],
        s: [s * 0.6, s * 1.3, s * 0.6],
        r: r() * 6,
        color: r() > 0.5 ? "#5fbf38" : "#8ad85a",
      })
    }
    // Tall eroded mesas along the red coast: the signature skyline of the mesa biome.
    const r2 = rng(5)
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 + (i / 5 - 0.5) * 1.5 + (r2() - 0.5) * 0.15
      const d = ISLAND_RADIUS - 3.4 - r2() * 1.5
      const x = Math.sin(a) * d
      const z = -Math.cos(a) * d
      if (places.some((p) => Math.hypot(x - p.position[0], z - p.position[1]) < 5.5)) continue
      const h = 2.5 + r2() * 3.5
      const w = 1.6 + r2() * 1.4
      mesas.push({ p: [x, heightAt(x, z, pads) + h / 2 - 0.2, z], s: [w, h, w * (0.8 + r2() * 0.4)], r: r2() * 3 })
    }
    // Soft contact shadows under everything that stands on the ground (blob ambient occlusion).
    const blobs: Instance[] = []
    const blob = (x: number, z: number, r: number) => blobs.push({ p: [x, heightAt(x, z, pads) + 0.04, z], s: [r, r, r] })
    for (const t of trunks) blob(t.p[0], t.p[2], 1.25 * t.s[0])
    for (const t of palms) blob(t.p[0], t.p[2], 1.1)
    for (const t of cacti) blob(t.p[0], t.p[2], 0.75 * t.s[0])
    for (const t of rocks) blob(t.p[0], t.p[2], t.s[0] * 1.5)
    for (const t of mesas) blob(t.p[0], t.p[2], t.s[0] * 1.45)
    for (const p of places) blob(p.position[0], p.position[1], (FOOTPRINT[p.landmark] ?? 1) * 0.95 + 0.35)
    return { stones, trunks, canopies, palms, fronds, rocks, flowers, tufts, cacti, mesas, blobs }
  }, [places, pads])

  const mats = useMemo(
    () => ({
      canopy: breathe(new THREE.MeshStandardMaterial({ roughness: FINISH.foliage.roughness }), 0.025),
      frond: sway(new THREE.MeshStandardMaterial({ color: "#3fae49", roughness: FINISH.foliage.roughness }), 0.12, 1.3),
      flower: sway(new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: "#ffffff", emissiveIntensity: 0.08 }), 0.6, 2.1),
      tuft: sway(new THREE.MeshStandardMaterial({ roughness: 0.8 }), 0.3, 2.1),
      blob: new THREE.MeshBasicMaterial({
        color: PALETTE.shade,
        alphaMap: blobTexture(),
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      mesa: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.rock.roughness }),
    }),
    []
  )
  const blobGeometry = useMemo(() => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), [])
  const mesaGeometry = useMemo(() => strataColumn(), [])

  useFrame((_, dt) => {
    wind.uTime.value += Math.min(dt, 0.1)
  })

  useLayoutEffect(() => {
    world.props = [
      ...data.trunks.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 0.35 * t.s[0] })),
      ...data.palms.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 0.3 })),
      ...data.cacti.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 0.3 * t.s[0] })),
      ...data.mesas.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: t.s[0] * 0.95 })),
      ...data.rocks.filter((t) => t.s[0] > 0.45).map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: t.s[0] * 0.8 })),
    ]
    // Only what's as tall as a tree can reach the lens; rocks and small cacti never do.
    world.tall = [
      ...data.trunks.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 1.3 * t.s[0], height: 3.2 * t.s[0] })),
      ...data.palms.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 1.8 * t.s[0], height: 3 * t.s[0] })),
      ...data.mesas.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: Math.max(t.s[0], t.s[2]) * 1.1, height: t.s[1] })),
    ]
    return () => {
      world.props = []
      world.tall = []
    }
  }, [data])

  return (
    <>
      {/* The landing plaza: a soft round clearing that every trail starts from. */}
      <mesh rotation-x={-Math.PI / 2} position-y={heightAt(0, 0, pads) + 0.015} receiveShadow>
        <circleGeometry args={[2.9, 64]} />
        <meshStandardMaterial color={PALETTE.path} roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={heightAt(0, 0, pads) + 0.02} receiveShadow>
        <ringGeometry args={[2.75, 2.95, 64]} />
        <meshStandardMaterial color="#e2c993" roughness={0.9} />
      </mesh>
      <Instanced items={data.stones}>
        <cylinderGeometry args={[1, 1, 1, 14]} />
        <meshStandardMaterial color={PALETTE.path} roughness={0.85} />
      </Instanced>
      <Instanced items={data.trunks} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 1.4, 10]} />
        <meshStandardMaterial color={PALETTE.bark} roughness={0.8} />
      </Instanced>
      <Instanced items={data.canopies} castShadow color material={mats.canopy}>
        <sphereGeometry args={[1, 22, 16]} />
      </Instanced>
      <Instanced items={data.palms} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 2.6, 10]} />
        <meshStandardMaterial color="#b98a5c" roughness={0.8} />
      </Instanced>
      <Instanced items={data.fronds} castShadow material={mats.frond}>
        <sphereGeometry args={[1, 14, 8]} />
      </Instanced>
      <Instanced items={data.cacti} castShadow>
        <capsuleGeometry args={[0.28, 0.6, 6, 12]} />
        <meshStandardMaterial color="#58b05a" roughness={0.55} />
      </Instanced>
      <Instanced items={data.rocks} castShadow color>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.7} flatShading />
      </Instanced>
      <Instanced items={data.flowers} color material={mats.flower}>
        <sphereGeometry args={[1, 8, 6]} />
      </Instanced>
      <Instanced items={data.tufts} color material={mats.tuft}>
        <coneGeometry args={[1, 1, 5]} />
      </Instanced>
      <Instanced items={data.mesas} castShadow geometry={mesaGeometry} material={mats.mesa} />
      <Instanced items={data.blobs} geometry={blobGeometry} material={mats.blob} receiveShadow={false} renderOrder={1} />
    </>
  )
}
