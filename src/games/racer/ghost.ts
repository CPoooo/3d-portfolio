import { lerp, wrap } from "./math"
import { DT, type Race } from "./sim"
import type { Track } from "./tracks"

/**
 * Your own best lap, kept as a row of positions. It is replayed, never driven
 * again, so a later change to the handling can't send an old ghost off the road.
 */
export type Ghost = {
  /** Which track, and which shape of it, this lap belongs to. */
  key: string
  time: number
  /** x, y, z, nose direction and distance since the line, five whole numbers per sample. */
  data: number[]
}

/** Raise this when the handling changes enough that old laps would be unfair. */
const HANDLING = 1
/** One sample every this many steps. */
const EVERY = 3
const FIELDS = 5
const SCALE = [50, 50, 50, 200, 20]

export const ghostKey = (track: Track) => `${HANDLING}:${track.id}:${track.length.toFixed(1)}`

export type Recorder = { data: number[]; steps: number }
export const record = (): Recorder => ({ data: [], steps: 0 })

/** Call after every step of a lap. */
export function capture(r: Recorder, race: Race) {
  if (r.steps++ % EVERY) return
  const k = race.kart
  const row = [k.x, k.y, k.z, k.dir + k.slip, race.travelled - race.laps.length * race.track.length]
  for (let f = 0; f < FIELDS; f++) r.data.push(Math.round(row[f] * SCALE[f]) || 0)
}

export const finishGhost = (r: Recorder, track: Track, time: number): Ghost => ({ key: ghostKey(track), time, data: r.data })

export type GhostPose = { x: number; y: number; z: number; nose: number; along: number }

const GAP_TIME = EVERY * DT

export function ghostAt(g: Ghost, time: number): GhostPose {
  const last = g.data.length / FIELDS - 1
  const t = Math.min(Math.max(time / GAP_TIME, 0), last)
  const i = Math.min(Math.floor(t), last - 1)
  const get = (f: number) => {
    const a = g.data[i * FIELDS + f] / SCALE[f]
    const b = g.data[(i + 1) * FIELDS + f] / SCALE[f]
    return f === 3 ? a + wrap(b - a) * (t - i) : lerp(a, b, t - i)
  }
  return { x: get(0), y: get(1), z: get(2), nose: get(3), along: get(4) }
}

/** When the ghost was this far round its lap. */
export function ghostTimeAt(g: Ghost, along: number) {
  let lo = 0
  let hi = g.data.length / FIELDS - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (g.data[mid * FIELDS + 4] / SCALE[4] <= along) lo = mid
    else hi = mid
  }
  const [a, b] = [g.data[lo * FIELDS + 4] / SCALE[4], g.data[hi * FIELDS + 4] / SCALE[4]]
  return (lo + (b > a ? Math.min(Math.max((along - a) / (b - a), 0), 1) : 0)) * GAP_TIME
}

/** Reads a ghost from storage. Anything odd is treated as no ghost. */
export function readGhost(text: string | null, track: Track): Ghost | null {
  if (!text) return null
  try {
    const g = JSON.parse(text) as Ghost
    const ok =
      g.key === ghostKey(track) && Number.isFinite(g.time) && g.time > 0 && Array.isArray(g.data) &&
      g.data.length >= FIELDS * 2 && g.data.length % FIELDS === 0 && g.data.every(Number.isFinite)
    return ok ? { key: g.key, time: g.time, data: g.data } : null
  } catch {
    return null
  }
}
