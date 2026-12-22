"use client"

import { useMemo, useRef, useState } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { RoundedBox } from "@react-three/drei"
import * as THREE from "three"

import { approachPoint, FOOTPRINT } from "@/lib/walk"
import type { Landmark, Place } from "@/lib/world"
import { walkTo, world, worldStore } from "./store"
import { heightAt, PALETTE, type Pad } from "./terrain"

/** Every landmark is built facing +z; this turns it to face the landing spot. */
function faceCentre([x, z]: [number, number]) {
  return Math.atan2(-x, -z)
}

export const LABEL_HEIGHT: Record<Landmark, number> = {
  pole: 3.1,
  printer: 2.3,
  mailbox: 2.2,
  house: 5.4,
  tree: 5.6,
  cactus: 3.9,
  windmill: 7,
  lighthouse: 8.6,
}

export function Places({ places, pads }: { places: Place[]; pads: Pad[] }) {
  return (
    <>
      {places.map((p) => (
        <PlaceMarker key={p.id} place={p} y={heightAt(p.position[0], p.position[1], pads)} />
      ))}
    </>
  )
}

function PlaceMarker({ place, y }: { place: Place; y: number }) {
  const ring = useRef<THREE.Mesh>(null)
  const lift = useRef<THREE.Group>(null)
  const go = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    walkTo(place.id, approachPoint(place.position, place.landmark, world.pos))
  }

  useFrame((state, dt) => {
    const near = worldStore.get().near === place.id
    const m = ring.current?.material as THREE.MeshBasicMaterial | undefined
    if (m) {
      const target = near ? 0.85 : 0.28
      m.opacity += (target - m.opacity) * Math.min(1, dt * 6)
      const s = 1 + (near ? Math.sin(state.clock.elapsedTime * 4) * 0.04 : 0)
      ring.current!.scale.setScalar(s)
    }
    if (lift.current) {
      const target = near ? 1.04 : 1
      lift.current.scale.setScalar(lift.current.scale.x + (target - lift.current.scale.x) * Math.min(1, dt * 8))
    }
  })

  const r = (FOOTPRINT[place.landmark] ?? 1) + 0.9

  return (
    <group position={[place.position[0], y, place.position[1]]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.04} renderOrder={2}>
        <ringGeometry args={[r - 0.18, r, 64]} />
        <meshBasicMaterial color={place.accent} transparent opacity={0.28} depthWrite={false} toneMapped={false} />
      </mesh>
      <group
        ref={lift}
        rotation-y={faceCentre(place.position)}
        onClick={go}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <LandmarkModel place={place} />
      </group>
    </group>
  )
}

function LandmarkModel({ place }: { place: Place }) {
  switch (place.landmark) {
    case "house":
      return <House accent={place.accent} />
    case "tree":
      return <BigTree accent={place.accent} />
    case "cactus":
      return <Cactus accent={place.accent} />
    case "windmill":
      return <Windmill accent={place.accent} />
    case "lighthouse":
      return <Lighthouse accent={place.accent} />
    case "printer":
      return <Printer />
    case "pole":
      return <Pole />
    case "mailbox":
      return <MailboxModel accent={place.accent} />
  }
}

/* ------------------------------------------------------------ materials */

function plastic(color: string, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35, ...extra })
}
function matte(color: string, roughness = 0.75) {
  return new THREE.MeshStandardMaterial({ color, roughness })
}
/** Materials built once per landmark (a place's accent never changes while mounted). */
function useMats<T>(make: () => T, key = ""): T {
  void key
  return useState(make)[0]
}

/* ------------------------------------------------------------ house */

function House({ accent }: { accent: string }) {
  const m = useMats(
    () => ({
      wall: plastic("#fff3df", { clearcoat: 0.2 }),
      roof: plastic(accent),
      trim: plastic("#ffffff"),
      door: plastic("#8a5a3b"),
      glass: new THREE.MeshPhysicalMaterial({ color: "#bfe8ff", roughness: 0.1, clearcoat: 1, emissive: "#9fd8ff", emissiveIntensity: 0.25 }),
      stone: matte("#cfc7ba"),
    }),
    accent
  )
  const roof = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-2.0, 0)
    s.lineTo(0, 1.55)
    s.lineTo(2.0, 0)
    s.lineTo(-2.0, 0)
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 })
    g.translate(0, 0, -1.7)
    return g
  }, [])
  return (
    <group>
      <RoundedBox args={[3.3, 0.25, 3.0]} radius={0.1} position-y={0.12} material={m.stone} receiveShadow castShadow />
      <RoundedBox args={[3.0, 2.2, 2.7]} radius={0.18} smoothness={4} position-y={1.35} material={m.wall} castShadow receiveShadow />
      <mesh geometry={roof} position-y={2.4} material={m.roof} castShadow />
      <RoundedBox args={[0.42, 1.1, 0.42]} radius={0.08} position={[0.85, 3.4, -0.4]} material={m.trim} castShadow />
      <RoundedBox args={[0.9, 1.45, 0.16]} radius={0.12} position={[0, 0.98, 1.36]} material={m.door} castShadow />
      <mesh position={[0.28, 0.95, 1.46]} material={m.trim}>
        <sphereGeometry args={[0.06, 10, 8]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 1.0, 1.55, 1.36]}>
          <RoundedBox args={[0.78, 0.78, 0.12]} radius={0.1} material={m.trim} />
          <RoundedBox args={[0.6, 0.6, 0.14]} radius={0.08} material={m.glass} />
        </group>
      ))}
      {[-1, 1].map((sx) => (
        <RoundedBox key={`s${sx}`} args={[0.12, 0.6, 0.6]} radius={0.05} position={[sx * 1.5, 1.55, 0]} material={m.glass} />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------ big tree */

function BigTree({ accent }: { accent: string }) {
  const crown = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({ bark: matte(PALETTE.bark, 0.8), leaf: plastic(PALETTE.leaf, { clearcoat: 0.2, roughness: 0.6 }), light: plastic(PALETTE.leafLight, { clearcoat: 0.2, roughness: 0.6 }), fruit: plastic(accent, { clearcoat: 1, roughness: 0.25 }) }),
    accent
  )
  const fruit = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return [Math.sin(a) * 1.55, 3.3 + Math.sin(i * 2.3) * 0.5, Math.cos(a) * 1.55] as [number, number, number]
      }),
    []
  )
  useFrame((s) => {
    if (crown.current) {
      const t = s.clock.elapsedTime
      crown.current.rotation.z = Math.sin(t * 0.8) * 0.02
      crown.current.scale.setScalar(1 + Math.sin(t * 1.3) * 0.012)
    }
  })
  return (
    <group>
      <mesh position-y={1.2} material={m.bark} castShadow>
        <cylinderGeometry args={[0.3, 0.5, 2.4, 14]} />
      </mesh>
      <group ref={crown}>
        <mesh position-y={3.4} material={m.leaf} castShadow>
          <sphereGeometry args={[1.75, 32, 24]} />
        </mesh>
        <mesh position={[1.05, 2.85, 0.4]} material={m.light} castShadow>
          <sphereGeometry args={[1.05, 28, 20]} />
        </mesh>
        <mesh position={[-1.0, 3.0, -0.3]} material={m.light} castShadow>
          <sphereGeometry args={[1.0, 28, 20]} />
        </mesh>
        {fruit.map((p, i) => (
          <mesh key={i} position={p} material={m.fruit} castShadow>
            <sphereGeometry args={[0.19, 16, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ cactus */

function Cactus({ accent }: { accent: string }) {
  const flower = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({ body: plastic("#4fae55", { clearcoat: 0.35, roughness: 0.5 }), sand: matte("#f2b47c", 0.95), bloom: plastic(accent, { clearcoat: 1 }), core: plastic("#ffe27a") }),
    accent
  )
  useFrame((s) => {
    if (flower.current) flower.current.rotation.y = s.clock.elapsedTime * 0.6
  })
  return (
    <group>
      <mesh position-y={0.04} receiveShadow material={m.sand}>
        <cylinderGeometry args={[1.5, 1.7, 0.1, 32]} />
      </mesh>
      <mesh position-y={1.45} material={m.body} castShadow>
        <capsuleGeometry args={[0.46, 2.0, 8, 20]} />
      </mesh>
      {/* Arms: elbow out, then up. */}
      <group position={[0.42, 1.25, 0]}>
        <mesh rotation-z={-Math.PI / 2} position-x={0.3} material={m.body} castShadow>
          <capsuleGeometry args={[0.24, 0.45, 6, 14]} />
        </mesh>
        <mesh position={[0.62, 0.42, 0]} material={m.body} castShadow>
          <capsuleGeometry args={[0.24, 0.7, 6, 14]} />
        </mesh>
      </group>
      <group position={[-0.42, 1.7, 0]}>
        <mesh rotation-z={Math.PI / 2} position-x={-0.25} material={m.body} castShadow>
          <capsuleGeometry args={[0.22, 0.35, 6, 14]} />
        </mesh>
        <mesh position={[-0.5, 0.32, 0]} material={m.body} castShadow>
          <capsuleGeometry args={[0.22, 0.5, 6, 14]} />
        </mesh>
      </group>
      <group ref={flower} position-y={2.95}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position={[Math.sin((i / 5) * Math.PI * 2) * 0.16, 0, Math.cos((i / 5) * Math.PI * 2) * 0.16]} material={m.bloom}>
            <sphereGeometry args={[0.13, 12, 10]} />
          </mesh>
        ))}
        <mesh material={m.core} position-y={0.04}>
          <sphereGeometry args={[0.1, 12, 10]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ windmill */

function Windmill({ accent }: { accent: string }) {
  const rotor = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({ frame: plastic("#f4f0e6"), blade: plastic(accent), hub: plastic("#3d4b63"), base: matte("#c9b89c") }),
    accent
  )
  useFrame((_, dt) => {
    if (rotor.current) rotor.current.rotation.z += dt * 1.1
  })
  return (
    <group>
      <mesh position-y={0.1} material={m.base} receiveShadow castShadow>
        <cylinderGeometry args={[1.3, 1.45, 0.2, 24]} />
      </mesh>
      {/* Four splayed legs of a wind pump tower. */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 0.55, 2.6, Math.cos(a) * 0.55]}
            rotation={[Math.cos(a) * 0.17, 0, -Math.sin(a) * 0.17]}
            material={m.frame}
            castShadow
          >
            <cylinderGeometry args={[0.07, 0.1, 5.2, 8]} />
          </mesh>
        )
      })}
      {[1.4, 2.8, 4.1].map((y) => (
        <mesh key={y} position-y={y} material={m.frame}>
          <torusGeometry args={[0.95 - y * 0.12, 0.05, 8, 24]} />
        </mesh>
      ))}
      <group position={[0, 5.3, 0.25]}>
        <RoundedBox args={[0.5, 0.5, 0.9]} radius={0.12} material={m.hub} castShadow />
        <RoundedBox args={[0.08, 0.9, 1.3]} radius={0.04} position={[0, 0.1, -1.05]} material={m.blade} castShadow />
        <group ref={rotor} position-z={0.5}>
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} rotation-z={(i / 8) * Math.PI * 2}>
              <RoundedBox args={[0.34, 1.45, 0.06]} radius={0.03} position-y={0.95} rotation-y={0.35} material={i % 2 ? m.frame : m.blade} castShadow />
            </group>
          ))}
          <mesh material={m.hub}>
            <sphereGeometry args={[0.22, 16, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ lighthouse */

function Lighthouse({ accent }: { accent: string }) {
  const beam = useRef<THREE.Group>(null)
  const m = useMats(
    () => ({
      white: plastic("#fbfaf6"),
      stripe: plastic(accent),
      cap: plastic("#2f3d55"),
      glass: new THREE.MeshPhysicalMaterial({ color: "#fff6c8", emissive: "#ffe68a", emissiveIntensity: 1.4, roughness: 0.15, transparent: true, opacity: 0.9 }),
      rock: matte("#bdb6ab", 0.8),
      beam: new THREE.MeshBasicMaterial({ color: "#fff3b0", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    }),
    accent
  )
  useFrame((_, dt) => {
    if (beam.current) beam.current.rotation.y += dt * 0.8
  })
  const bands = [0, 1, 2, 3]
  return (
    <group>
      <mesh position-y={0.25} material={m.rock} castShadow receiveShadow>
        <cylinderGeometry args={[1.6, 1.85, 0.5, 20]} />
      </mesh>
      {bands.map((i) => {
        const y0 = 0.5 + i * 1.3
        const r0 = 1.15 - i * 0.12
        return (
          <mesh key={i} position-y={y0 + 0.65} material={i % 2 ? m.stripe : m.white} castShadow>
            <cylinderGeometry args={[r0 - 0.12, r0, 1.3, 28]} />
          </mesh>
        )
      })}
      <mesh position-y={5.85} material={m.cap}>
        <cylinderGeometry args={[0.95, 0.85, 0.18, 28]} />
      </mesh>
      <mesh position-y={6.4} material={m.glass}>
        <cylinderGeometry args={[0.55, 0.55, 0.9, 20]} />
      </mesh>
      <mesh position-y={7.15} material={m.cap} castShadow>
        <coneGeometry args={[0.75, 0.7, 24]} />
      </mesh>
      <mesh position-y={7.6} material={m.stripe}>
        <sphereGeometry args={[0.13, 12, 10]} />
      </mesh>
      <group ref={beam} position-y={6.4}>
        <mesh rotation-z={-Math.PI / 2} position-x={4} material={m.beam}>
          <coneGeometry args={[1.2, 8, 24, 1, true]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ printer */

function Printer() {
  const paper = useRef<THREE.Mesh>(null)
  const led = useRef<THREE.MeshStandardMaterial>(null)
  const m = useMats(() => ({
    desk: plastic("#c98b5a", { clearcoat: 0.3 }),
    leg: plastic("#9a6a45"),
    body: plastic("#eef1f5"),
    top: plastic("#3d4b63"),
    paper: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, side: THREE.DoubleSide }),
    ink: new THREE.MeshBasicMaterial({ color: "#9aa3b2" }),
  }))
  useFrame((s) => {
    const t = s.clock.elapsedTime
    // The sheet edges out and back like it's mid-print.
    if (paper.current) paper.current.position.z = 0.55 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.18
    if (led.current) led.current.emissiveIntensity = 1 + Math.sin(t * 5) * 0.8
  })
  return (
    <group>
      <RoundedBox args={[1.9, 0.14, 1.2]} radius={0.06} position-y={0.95} material={m.desk} castShadow receiveShadow />
      {[
        [-0.8, -0.45],
        [0.8, -0.45],
        [-0.8, 0.45],
        [0.8, 0.45],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.45, z]} material={m.leg} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.9, 8]} />
        </mesh>
      ))}
      <RoundedBox args={[1.2, 0.5, 0.85]} radius={0.12} smoothness={4} position-y={1.27} material={m.body} castShadow />
      <RoundedBox args={[1.0, 0.08, 0.55]} radius={0.04} position={[0, 1.53, -0.08]} material={m.top} />
      <mesh position={[0.45, 1.36, 0.43]}>
        <sphereGeometry args={[0.05, 10, 8]} />
        <meshStandardMaterial ref={led} color="#5be37a" emissive="#5be37a" emissiveIntensity={1.4} />
      </mesh>
      <group position-y={1.12}>
        <mesh ref={paper} rotation-x={-Math.PI / 2 + 0.25} position={[0, 0, 0.55]} material={m.paper} castShadow>
          <planeGeometry args={[0.72, 0.5]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ pole with a note */

function Pole() {
  const note = useRef<THREE.Group>(null)
  const m = useMats(() => ({
    wood: matte("#a8774f", 0.85),
    ring: matte("#8a5f3e", 0.85),
    paper: new THREE.MeshStandardMaterial({ color: "#fffdf3", roughness: 0.95, side: THREE.DoubleSide }),
    nail: plastic("#9aa3b2", { metalness: 0.8, roughness: 0.3 }),
    line: new THREE.MeshBasicMaterial({ color: "#a9b3c4" }),
  }))
  useFrame((s) => {
    if (note.current) {
      const t = s.clock.elapsedTime
      note.current.rotation.z = Math.sin(t * 2.1) * 0.05 + Math.sin(t * 3.7) * 0.02
      note.current.rotation.x = Math.sin(t * 1.6) * 0.06
    }
  })
  return (
    <group>
      <mesh position-y={1.3} material={m.wood} castShadow>
        <cylinderGeometry args={[0.14, 0.17, 2.6, 14]} />
      </mesh>
      <mesh position-y={2.62} material={m.ring}>
        <sphereGeometry args={[0.15, 14, 10]} />
      </mesh>
      {/* The note hangs from its nail, so it pivots at the top edge. */}
      <group ref={note} position={[0, 2.0, 0.16]}>
        <mesh position-y={-0.38} material={m.paper} castShadow>
          <planeGeometry args={[0.62, 0.78]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-0.02 - (i === 3 ? 0.08 : 0), -0.2 - i * 0.13, 0.002]} material={m.line}>
            <planeGeometry args={[i === 3 ? 0.28 : 0.44, 0.025]} />
          </mesh>
        ))}
        <mesh position={[0, -0.04, 0.02]} material={m.nail}>
          <sphereGeometry args={[0.035, 10, 8]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ mailbox */

function MailboxModel({ accent }: { accent: string }) {
  const flag = useRef<THREE.Group>(null)
  const m = useMats(() => ({ post: matte("#a8774f", 0.85), box: plastic(accent), flag: plastic("#e8433a"), dark: plastic("#2f3d55") }), accent)
  useFrame((s) => {
    if (flag.current) {
      const near = worldStore.get().near === "contact"
      const target = near ? 0 : -Math.PI / 2
      flag.current.rotation.z += (target - flag.current.rotation.z) * 0.12
      void s
    }
  })
  return (
    <group>
      <mesh position-y={0.6} material={m.post} castShadow>
        <boxGeometry args={[0.18, 1.2, 0.18]} />
      </mesh>
      <group position-y={1.42}>
        <RoundedBox args={[0.6, 0.5, 0.95]} radius={0.22} smoothness={5} material={m.box} castShadow />
        <mesh position={[0, 0, 0.48]} material={m.dark}>
          <circleGeometry args={[0.2, 24]} />
        </mesh>
        <group ref={flag} position={[0.32, 0.05, -0.25]} rotation-z={-Math.PI / 2}>
          <mesh position-y={0.22} material={m.flag}>
            <boxGeometry args={[0.04, 0.45, 0.06]} />
          </mesh>
          <mesh position={[0, 0.4, 0.1]} material={m.flag}>
            <boxGeometry args={[0.04, 0.14, 0.2]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------ signpost at the landing */

/** A post with one arm per biome, painted in that biome's colour and pointing at it. */
export function Signpost({ arms }: { arms: { color: string; angle: number }[] }) {
  const m = useMats(() => ({ wood: matte("#a8774f", 0.85), tip: plastic("#fff3df", { clearcoat: 0.3 }) }))
  const paint = useMemo(() => arms.map((a) => plastic(a.color, { clearcoat: 0.5 })), [arms])
  return (
    <group position={[0, 0, -1.9]}>
      <mesh position-y={1.1} material={m.wood} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 2.2, 10]} />
      </mesh>
      <mesh position-y={2.25} material={m.tip}>
        <sphereGeometry args={[0.13, 14, 10]} />
      </mesh>
      {arms.map((a, i) => (
        // Arm points along +x before the turn, so rotate it onto the biome's direction.
        <group key={i} position-y={1.85 - i * 0.32} rotation-y={Math.PI / 2 - a.angle}>
          <RoundedBox args={[1.05, 0.24, 0.07]} radius={0.05} position-x={0.55} material={paint[i]} castShadow />
          <mesh position-x={1.12} rotation-z={-Math.PI / 2} material={paint[i]}>
            <coneGeometry args={[0.15, 0.2, 3]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
