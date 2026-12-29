/** The colour of the ground at a spot, shared by the plaza's end of the island and the big land. */
import * as THREE from "three"

import { landWeights, sandAt } from "./land"
import { PALETTE } from "./palette"
import { SEA_LEVEL, smooth } from "./terrain"

const shades = (keys: (keyof typeof PALETTE)[]) => keys.map((k) => new THREE.Color(PALETTE[k]))
const [grass, grassLight, deep, mesa, mesaLight, mesaDark, coast, sand, wet] = shades([
  "grass", "grassLight", "grassDeep", "mesa", "mesaLight", "mesaDark", "coast", "sand", "wetSand",
])
const tmp = new THREE.Color()

/** `steep` is how much the ground climbs for each step along it: grass gives way to bare rock on a cliff. */
export function groundColour(c: THREE.Color, x: number, y: number, z: number, steep = 0) {
  const w = landWeights(x, z)
  const n = Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.5 + 0.5
  // Low on the plaza's end, `y` tells the hollows from the humps. The hills go on from there in slow waves.
  const lift = Math.min(0.35, y * 0.4) + Math.max(0, y - 0.9) * 0.03 + smooth(1, 4, y) * 0.16 * Math.sin(y * 1.7)
  c.setRGB(0, 0, 0)
  c.add(tmp.copy(grass).lerp(grassLight, Math.min(1, Math.max(0, n * 0.55 + lift))).lerp(deep, Math.max(0, -y) * 1.4).multiplyScalar(w.meadow))
  // Mesa: layered red bands that follow height, like eroded rock.
  const band = Math.sin(y * (y > 1.2 ? 3.2 : 9) + x * 0.05) * 0.5 + 0.5
  tmp.copy(mesa).lerp(mesaLight, band * 0.6 + n * 0.2)
  if (steep > 0.9) tmp.lerp(mesaDark, Math.min(0.55, (steep - 0.9) * 0.4) * (1 - band * 0.6))
  c.add(tmp.multiplyScalar(w.mesa))
  c.add(tmp.copy(coast).lerp(grassLight, (1 - n) * 0.25).multiplyScalar(w.coast))
  c.lerp(sand, sandAt(x, z))
  if (y < SEA_LEVEL + 0.15) c.lerp(wet, Math.min(1, (SEA_LEVEL + 0.15 - y) * 2))
  return c
}
