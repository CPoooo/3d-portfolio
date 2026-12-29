/** Where the big land meets the water, as closed lines (spec 42): the surf and the map follow them. Pure. */
import type { Vec2 } from "@/lib/walk"
import { CORNER, FACET, FACETS, heights } from "./land"
import { SEA_LEVEL, type Pad } from "./terrain"

/** Lines shorter than this are a stone in the shallows, not a shore. */
const LEAST = 8

let lines: { of: Float32Array; shores: Vec2[][] } | null = null

/** Every shore, the longest first. Land is on the right of the way each one runs. */
export function shorelines(pads: Pad[] = []): Vec2[][] {
  const at = heights(pads)
  if (lines?.of === at) return lines.shores
  const row = FACETS + 1
  const dry = (k: number) => at[k] > SEA_LEVEL
  /** The waterline's point on the edge between two corners, and from each edge the next one along. */
  const points = new Map<string, Vec2>()
  const next = new Map<string, string>()
  const cross = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`
    if (!points.has(key)) {
      const t = (SEA_LEVEL - at[a]) / (at[b] - at[a])
      const [ax, az, bx, bz] = [a % row, Math.floor(a / row), b % row, Math.floor(b / row)]
      points.set(key, [CORNER[0] + (ax + (bx - ax) * t) * FACET, CORNER[1] + (az + (bz - az) * t) * FACET])
    }
    return key
  }
  for (let j = 0; j < FACETS; j++)
    for (let i = 0; i < FACETS; i++) {
      const k = j * row + i
      // The same two triangles the ground is drawn with, both the same way round.
      for (const tri of [[k, k + 1, k + row], [k + row + 1, k + row, k + 1]]) {
        const wet = tri.filter((c) => !dry(c))
        if (!wet.length || wet.length === 3) continue
        // The corner on its own, and the two after it.
        const odd = tri.findIndex((c) => dry(c) === (wet.length === 2))
        const [o, p, q] = [tri[odd], tri[(odd + 1) % 3], tri[(odd + 2) % 3]]
        const [from, to] = dry(o) ? [cross(o, p), cross(o, q)] : [cross(o, q), cross(o, p)]
        next.set(from, to)
      }
    }
  const shores: Vec2[][] = []
  while (next.size) {
    const shore: Vec2[] = []
    for (let key: string | undefined = next.keys().next().value; key !== undefined && next.has(key); ) {
      shore.push(points.get(key)!)
      const to: string = next.get(key)!
      next.delete(key)
      key = to
    }
    if (shore.length > LEAST) shores.push(soften(shore))
  }
  shores.sort((a, b) => b.length - a.length)
  lines = { of: at, shores }
  return shores
}

/** The corners of the facets, rounded off: each point moves half way to the middle of the ones beside it. */
function soften(line: Vec2[]) {
  let out = line
  for (let pass = 0; pass < 3; pass++)
    out = out.map((p, i): Vec2 => {
      const [a, b] = [out[(i + out.length - 1) % out.length], out[(i + 1) % out.length]]
      return [(p[0] * 2 + a[0] + b[0]) / 4, (p[1] * 2 + a[1] + b[1]) / 4]
    })
  return out
}
