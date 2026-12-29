import { createElement, type ReactNode } from "react"
import { act, advance, createRoot, extend } from "@react-three/fiber"
import * as THREE from "three"

extend(THREE as never)
/** React only lets a test wait for its work when it is told that this is a test. */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** Models still standing. Every step of one is a step of all of them, so a test takes its own away. */
const standing: { unmount(): void }[] = []
export const clearModels = () => act(async () => standing.splice(0).forEach((root) => root.unmount()))

/** Everything react-three-fiber asks of a renderer when nothing is ever drawn. */
const noRenderer = () =>
  ({
    xr: { enabled: false, isPresenting: false, addEventListener() {}, removeEventListener() {} },
    shadowMap: {},
    setPixelRatio() {},
    setSize() {},
    render() {},
    dispose() {},
    forceContextLoss() {},
  }) as unknown as THREE.WebGLRenderer

/**
 * Builds a part of the island exactly as the site does, without drawing it, so a test can ask
 * where each piece really ended up. `step` runs its animation.
 */
export async function build(part: ReactNode) {
  const canvas = { width: 1, height: 1, style: {}, addEventListener() {}, removeEventListener() {} } as unknown as HTMLCanvasElement
  const root = createRoot(canvas)
  standing.push(root)
  await root.configure({ gl: noRenderer, frameloop: "never", size: { width: 1, height: 1, top: 0, left: 0 } })
  let scene!: THREE.Scene
  await act(async () => {
    scene = root.render(createElement("group", null, part)).getState().scene
  })
  let time = 0
  const step = (seconds: number) => {
    for (const end = time + seconds; time < end - 1e-6; ) advance((time += 1 / 60), false)
    scene.updateMatrixWorld(true)
  }
  step(1 / 60)
  return { scene, step }
}

/** The meshes with one kind of geometry, like "TorusGeometry". */
export function meshes(root: THREE.Object3D, geometry: string) {
  const found: THREE.Mesh[] = []
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && mesh.geometry.type === geometry) found.push(mesh)
  })
  return found
}

/** Where a point of a mesh stands in the world, given in the mesh's own space. */
export const pointOn = (o: THREE.Object3D, x: number, y: number, z: number) => o.localToWorld(new THREE.Vector3(x, y, z))

/** The space a thing takes up, measured from its corners as they stand. */
export const boundsOf = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true)

/** How far a point is from the upright line through the middle. */
export const fromMiddle = ({ x, z }: THREE.Vector3) => Math.hypot(x, z)
