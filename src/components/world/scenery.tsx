"use client"

// three.js objects are built once in useMemo and mutated every frame in useFrame,
// which is idiomatic R3F, so the compiler purity rules are off for this file.
/* eslint-disable react-hooks/immutability */

import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import * as THREE from "three"

import { approachPoint, clampToIsland, FOOTPRINT, type Vec2 } from "@/lib/walk"
import { ISLAND_RADIUS, WALK_RADIUS, type Place } from "@/lib/world"
import { walkToPoint, world } from "./store"
import { beachAt, biomeWeights, heightAt, PALETTE, rng, type Pad } from "./terrain"

const SEA_LEVEL = -0.35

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
    const wet = new THREE.Color("#d9b77a")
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
        c.add(tmp.copy(grass).lerp(grassLight, n * 0.55 + y * 0.4).multiplyScalar(w.meadow))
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
      <meshStandardMaterial vertexColors roughness={0.9} metalness={0} />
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
    // vUv.y runs across the ring (0 inner, 1 outer). Bands roll outward and fade.
    float band = fract(vUv.y * 1.6 - uTime * 0.22);
    float a = smoothstep(0.0, 0.25, band) * (1.0 - smoothstep(0.35, 0.7, band));
    a *= smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    a *= 0.75 + 0.25 * sin(vUv.x * 120.0 + uTime);
    gl_FragColor = vec4(vec3(1.0), a * 0.85);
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
  const foam = useMemo(() => {
    const g = new THREE.RingGeometry(ISLAND_RADIUS - 2.2, ISLAND_RADIUS + 0.8, 160, 4)
    // Ring UVs: x around, y across.
    const uv = g.attributes.uv as THREE.BufferAttribute
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      uv.setXY(i, Math.atan2(y, x) / (Math.PI * 2) + 0.5, (Math.hypot(x, y) - (ISLAND_RADIUS - 2.2)) / 3)
    }
    const m = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: foamFragment,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
    })
    return { g, m }
  }, [])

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
      <mesh rotation-x={-Math.PI / 2} position-y={SEA_LEVEL + 0.02} geometry={foam.g} material={foam.m} renderOrder={1} />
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
          uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
          uSun: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
        },
        vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; varying vec3 vDir;
          void main(){
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 col = mix(uHorizon, uTop, pow(h, 0.55));
            float s = max(dot(normalize(vDir), uSun), 0.0);
            col += vec3(1.0, 0.93, 0.75) * (pow(s, 600.0) * 1.5 + pow(s, 12.0) * 0.18);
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
    for (let c = 0; c < 11; c++) {
      const a = (c / 11) * Math.PI * 2 + r() * 0.4
      const d = 40 + r() * 50
      const y = 16 + r() * 14
      const n = 4 + Math.floor(r() * 3)
      for (let i = 0; i < n; i++) {
        out.push({
          p: [Math.sin(a) * d + (i - n / 2) * 2.6 + r(), y + r() * 1.5 - (Math.abs(i - n / 2) * 0.4), -Math.cos(a) * d + r() * 2],
          s: 2.2 + r() * 2.2 - Math.abs(i - n / 2) * 0.35,
        })
      }
    }
    return out
  }, [])
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    puffs.forEach((p, i) => {
      m.compose(new THREE.Vector3(...p.p), new THREE.Quaternion(), new THREE.Vector3(p.s, p.s * 0.72, p.s))
      mesh.current!.setMatrixAt(i, m)
    })
    mesh.current!.instanceMatrix.needsUpdate = true
  }, [puffs])
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.006
  })
  return (
    <group ref={group}>
      <instancedMesh ref={mesh} args={[undefined, undefined, puffs.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color="#ffffff" emissive="#dfefff" emissiveIntensity={0.55} roughness={1} />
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
      const d = 85 + r() * 40
      return {
        p: [Math.sin(a) * d, SEA_LEVEL - 1, -Math.cos(a) * d] as [number, number, number],
        s: [8 + r() * 10, 4 + r() * 6, 8 + r() * 10] as [number, number, number],
        color: i % 3 === 1 ? PALETTE.mesa : PALETTE.leaf,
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

type Instance = { p: [number, number, number]; s: [number, number, number]; r?: number; color?: string }

function Instanced({
  items,
  children,
  castShadow = false,
  color,
}: {
  items: Instance[]
  children: React.ReactNode
  castShadow?: boolean
  color?: boolean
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
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={castShadow} receiveShadow>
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
    return { stones, trunks, canopies, palms, fronds, rocks, flowers, tufts, cacti, mesas }
  }, [places, pads])

  useLayoutEffect(() => {
    world.props = [
      ...data.trunks.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 0.35 * t.s[0] })),
      ...data.palms.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 0.3 })),
      ...data.cacti.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: 0.3 * t.s[0] })),
      ...data.mesas.map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: t.s[0] * 0.95 })),
      ...data.rocks.filter((t) => t.s[0] > 0.45).map((t) => ({ position: [t.p[0], t.p[2]] as Vec2, radius: t.s[0] * 0.8 })),
    ]
    return () => void (world.props = [])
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
      <Instanced items={data.canopies} castShadow color>
        <sphereGeometry args={[1, 22, 16]} />
        <meshStandardMaterial roughness={0.55} />
      </Instanced>
      <Instanced items={data.palms} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 2.6, 10]} />
        <meshStandardMaterial color="#b98a5c" roughness={0.8} />
      </Instanced>
      <Instanced items={data.fronds} castShadow>
        <sphereGeometry args={[1, 14, 8]} />
        <meshStandardMaterial color="#3fae49" roughness={0.6} />
      </Instanced>
      <Instanced items={data.cacti} castShadow>
        <capsuleGeometry args={[0.28, 0.6, 6, 12]} />
        <meshStandardMaterial color="#58b05a" roughness={0.55} />
      </Instanced>
      <Instanced items={data.rocks} castShadow color>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.7} flatShading />
      </Instanced>
      <Instanced items={data.flowers} color>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial roughness={0.5} emissive="#ffffff" emissiveIntensity={0.08} />
      </Instanced>
      <Instanced items={data.tufts} color>
        <coneGeometry args={[1, 1, 5]} />
        <meshStandardMaterial roughness={0.8} />
      </Instanced>
      <Instanced items={data.mesas} castShadow>
        <cylinderGeometry args={[0.85, 1, 1, 9, 4]} />
        <meshStandardMaterial color="#d3653a" roughness={0.85} flatShading />
      </Instanced>
    </>
  )
}
