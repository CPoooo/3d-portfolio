"use client"

import { PALETTE } from "../palette"
import { heightAt, type Pad } from "../terrain"

/** The landing plaza: a soft round clearing that every trail starts from. */
export function Plaza({ pads }: { pads: Pad[] }) {
  const y = heightAt(0, 0, pads)
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={y + 0.015} receiveShadow>
        <circleGeometry args={[2.9, 64]} />
        <meshStandardMaterial color={PALETTE.path} roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={y + 0.02} receiveShadow>
        <ringGeometry args={[2.75, 2.95, 64]} />
        <meshStandardMaterial color="#e2c993" roughness={0.9} />
      </mesh>
    </>
  )
}
