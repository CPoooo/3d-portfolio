import * as THREE from "three"

import { inWords } from "@/lib/code-lens"
import { INK, SHEET } from "./ink"

const WIDE = 1024
const TALL = 512
const ROWS = 10
/** Each row starts this many letters further on, so the sheet doesn't read as a pattern. */
const STAGGER = 43

/** Fill a canvas with a part's code, over and over, edge to edge. */
export function printSheet(canvas: HTMLCanvasElement, code: string) {
  canvas.width = WIDE
  canvas.height = TALL
  const g = canvas.getContext("2d")
  if (!g) return
  g.fillStyle = SHEET
  g.fillRect(0, 0, WIDE, TALL)
  g.font = "600 38px ui-monospace, Menlo, Consolas, monospace"
  g.textBaseline = "middle"
  for (let row = 0; row < ROWS; row++) {
    let x = 0
    for (const { text, ink } of inWords(`${code.slice((row * STAGGER) % code.length)}  ${code}  ${code}`)) {
      g.fillStyle = INK[ink]
      g.fillText(text, x, (row + 0.5) * (TALL / ROWS))
      x += g.measureText(text).width
      if (x > WIDE) break
    }
  }
}

/** How much of a piece one sheet covers, in world units. */
const SHEET_SIZE = [2.6, 1.3] as const

/** A piece's own shape, with the sheet laid along its longest side, right way round from outside and never upside down. */
export function wrapInCode(shape: THREE.BufferGeometry) {
  const g = shape.index ? shape.toNonIndexed() : shape.clone()
  g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new THREE.Vector3())
  const at = g.attributes.position
  const uv = new Float32Array(at.count * 2)
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const [ab, ac, normal, out, along, up] = Array.from({ length: 6 }, () => new THREE.Vector3())
  for (let i = 0; i < at.count; i += 3) {
    corner.forEach((v, j) => v.fromBufferAttribute(at, i + j))
    normal.crossVectors(ab.subVectors(corner[1], corner[0]), ac.subVectors(corner[2], corner[0]))
    // The side of the box this triangle faces most.
    const face = [0, 1, 2].reduce((a, b) => (Math.abs(normal.getComponent(b)) > Math.abs(normal.getComponent(a)) ? b : a))
    out.set(0, 0, 0).setComponent(face, Math.sign(normal.getComponent(face)) || 1)
    const longest = [0, 1, 2].filter((k) => k !== face).reduce((a, b) => (size.getComponent(b) > size.getComponent(a) ? b : a))
    along.set(0, 0, 0).setComponent(longest, 1)
    up.crossVectors(out, along)
    if (up.y < 0) {
      along.negate()
      up.negate()
    }
    corner.forEach((v, j) => {
      uv[(i + j) * 2] = v.dot(along) / SHEET_SIZE[0] + 0.5
      uv[(i + j) * 2 + 1] = v.dot(up) / SHEET_SIZE[1] + 0.5
    })
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
  return g
}

/** One sheet and one material for each part, and a coat on every named piece of the windmill. */
export function makeCoat(root: THREE.Object3D, solid: THREE.Plane, coded: THREE.Plane, ids: readonly string[]) {
  const sheets = new Map(
    ids.map((id) => {
      const canvas = document.createElement("canvas")
      const map = new THREE.CanvasTexture(canvas)
      map.colorSpace = THREE.SRGBColorSpace
      map.wrapS = map.wrapT = THREE.RepeatWrapping
      map.anisotropy = 8
      return [id, { canvas, map, printed: "", material: new THREE.MeshBasicMaterial({ map, clippingPlanes: [coded], toneMapped: false, side: THREE.DoubleSide }) }]
    })
  )
  const coats = new Map<THREE.Mesh, { of: THREE.BufferGeometry; mesh: THREE.Mesh }>()
  const takeOff = (piece: THREE.Mesh) => {
    const { mesh } = coats.get(piece)!
    mesh.removeFromParent()
    mesh.geometry.dispose()
    coats.delete(piece)
  }
  const pieces = () => {
    const found: THREE.Mesh[] = []
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && sheets.has(o.name)) found.push(o as THREE.Mesh)
    })
    return found
  }
  const materialOf = (piece: THREE.Mesh) => piece.material as THREE.Material

  return {
    materials: new Map([...sheets].map(([id, s]) => [id, s.material])),
    /** Cover whatever is new or has changed shape, and print any sheet whose code reads differently. */
    fit(codeOf: (id: string) => string) {
      for (const [id, sheet] of sheets) {
        const code = codeOf(id)
        if (sheet.printed === code) continue
        printSheet(sheet.canvas, code)
        sheet.printed = code
        sheet.map.needsUpdate = true
      }
      const now = pieces()
      for (const piece of [...coats.keys()]) if (!now.includes(piece) || coats.get(piece)!.of !== piece.geometry) takeOff(piece)
      for (const piece of now) {
        materialOf(piece).clippingPlanes = [solid]
        if (coats.has(piece)) continue
        const mesh = new THREE.Mesh(wrapInCode(piece.geometry), sheets.get(piece.name)!.material)
        // A tap belongs to the piece underneath.
        mesh.raycast = () => {}
        piece.add(mesh)
        coats.set(piece, { of: piece.geometry, mesh })
      }
    },
    /** Leave the windmill exactly as it was found. */
    remove() {
      for (const piece of pieces()) materialOf(piece).clippingPlanes = null
      for (const piece of [...coats.keys()]) takeOff(piece)
      for (const { map, material } of sheets.values()) {
        map.dispose()
        material.dispose()
      }
    },
  }
}
