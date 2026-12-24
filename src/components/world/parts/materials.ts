import { useState } from "react"
import * as THREE from "three"

export function plastic(color: string, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35, ...extra })
}

export function matte(color: string, roughness = 0.75) {
  return new THREE.MeshStandardMaterial({ color, roughness })
}
/** Materials built once per landmark (a place's accent never changes while mounted). */
export function useMats<T>(make: () => T, key = ""): T {
  void key
  return useState(make)[0]
}
