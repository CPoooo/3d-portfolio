/**
 * Ready-made starting scenes, drawn from the size of the grid so they fit a
 * phone and a wide screen. Pure: a scene only puts cells in a world.
 */
import { Cell, PETAL_COLOURS, Plant, SAND_TONES, createWorld, put, type World } from "./world"

const seedOf = (plant: number, colour: number) => (colour % PETAL_COLOURS) | (plant << 3)

function block(world: World, x0: number, y0: number, x1: number, y1: number, kind: number, tint = 0) {
  for (let y = Math.max(0, Math.round(y0)); y < Math.min(world.h, Math.round(y1)); y++)
    for (let x = Math.max(0, Math.round(x0)); x < Math.min(world.w, Math.round(x1)); x++) put(world, x, y, kind, 0, 0, tint)
}

/** Fills everything under a curve, with sand in stripes that follow it. */
function ground(world: World, topAt: (x: number) => number, kind: number, stripe = 7) {
  for (let x = 0; x < world.w; x++) {
    const top = Math.round(topAt(x))
    for (let y = Math.max(0, top); y < world.h; y++) {
      if (world.kind[y * world.w + x] !== Cell.Empty) continue
      put(world, x, y, kind, 0, 0, Math.floor((y - top) / stripe) % SAND_TONES)
    }
  }
}

/** A dune on one side, a pool on the other, and seeds where they meet. */
function cove(world: World) {
  const { w, h } = world
  const top = (x: number) => h * (0.86 - 0.17 * Math.cos((x / w) * Math.PI * 1.15) - 0.015 * Math.sin((x / w) * 19))
  ground(world, (x) => Math.max(top(x) + h * 0.1, h * 0.9), Cell.Stone)
  ground(world, top, Cell.Sand, Math.max(4, Math.round(h * 0.035)))
  const sea = Math.round(h * 0.86)
  for (let x = Math.round(w * 0.4); x < w; x++)
    for (let y = sea; y < h; y++) if (world.kind[y * w + x] === Cell.Empty) put(world, x, y, Cell.Water)
  const plants = [Plant.Tree, Plant.Daisy, Plant.Tuft, Plant.Daisy]
  plants.forEach((plant, n) => {
    const x = Math.round(w * (0.34 + n * 0.055))
    const y = Math.round(top(x)) - 1
    // A splash under each seed, so something grows before the first touch.
    for (let dx = -3; dx <= 3; dx++)
      for (let dy = 1; dy <= 4; dy++) {
        const i = (y + dy) * w + x + dx
        if (world.kind[i] === Cell.Sand) world.a[i] = 4
      }
    put(world, x, y, Cell.Seed, 0, 0, seedOf(plant, n + 1))
  })
}

/** Two stone bowls joined by a narrow neck, the top one full of striped sand. */
function hourglass(world: World) {
  const { w, h } = world
  const cx = Math.floor(w / 2)
  const half = Math.min(w * 0.4, h * 0.34)
  const top = Math.round(h * 0.1)
  const bottom = h - Math.round(h * 0.06)
  const neck = Math.round((top + bottom) / 2)
  const wall = 3
  const gap = 1
  const widthAt = (y: number) => {
    const t = Math.abs(y - neck) / (neck - top)
    return gap + (half - gap) * Math.min(1, Math.pow(t, 0.8) * 1.12)
  }
  for (let y = top; y < bottom; y++) {
    const inner = Math.round(widthAt(y))
    // The wall is thick enough to cover the steps of the curve.
    const outer = Math.round(Math.max(widthAt(y - 1), widthAt(y + 1), inner)) + wall
    block(world, cx - outer, y, cx - inner, y + 1, Cell.Stone)
    block(world, cx + inner, y, cx + outer, y + 1, Cell.Stone)
    if (y > top + (neck - top) * 0.22 && y < neck - 1)
      block(world, cx - inner, y, cx + inner, y + 1, Cell.Sand, Math.floor((y - top) / Math.max(4, h * 0.05)) % SAND_TONES)
  }
  block(world, cx - half - wall - 3, top - 3, cx + half + wall + 3, top, Cell.Stone)
  block(world, cx - half - wall - 3, bottom, cx + half + wall + 3, bottom + 3, Cell.Stone)
}

/** Planted ledges under a full tank. Rub out the plug and the water runs down through all of them. */
function terraces(world: World) {
  const { w, h } = world
  const tankTop = Math.round(h * 0.08)
  const tankBottom = Math.round(h * 0.3)
  const right = Math.round(w * 0.46)
  block(world, 0, tankBottom, right + 3, tankBottom + 3, Cell.Stone)
  block(world, right, tankTop, right + 3, tankBottom, Cell.Stone)
  block(world, 0, tankTop + 3, right, tankBottom, Cell.Water)
  // The plug is sand coloured, because it is what the finger should go for.
  block(world, right - 7, tankBottom, right - 2, tankBottom + 3, Cell.Empty)
  block(world, right - 8, tankBottom - 1, right - 1, tankBottom + 4, Cell.Glass)

  const ledges = 3
  for (let n = 0; n < ledges; n++) {
    const y = Math.round(h * (0.5 + n * 0.2))
    const fromLeft = n % 2 === 1
    const x0 = fromLeft ? 0 : Math.round(w * 0.26)
    const x1 = fromLeft ? Math.round(w * 0.74) : w
    block(world, x0, y, x1, y + 3, Cell.Stone)
    const lip = fromLeft ? x1 - 3 : x0
    block(world, lip, y - 4, lip + 3, y, Cell.Stone)
    const bedFrom = fromLeft ? x0 : x0 + 3
    const bedTo = fromLeft ? x1 - 3 : x1
    block(world, bedFrom, y - 3, bedTo, y, Cell.Sand, (n * 2 + 1) % SAND_TONES)
    for (let s = 0; s < 4; s++) {
      const x = Math.round(bedFrom + ((bedTo - bedFrom) * (s + 0.6)) / 4.2)
      put(world, x, y - 4, Cell.Seed, 0, 0, seedOf([Plant.Daisy, Plant.Tuft, Plant.Cactus, Plant.Daisy][(s + n) % 4], s + n))
    }
  }
}

export const SCENES = [
  { name: "Cove", draw: cove },
  { name: "Hourglass", draw: hourglass },
  { name: "Terraces", draw: terraces },
] as const

export function createScene(index: number, w: number, h: number, seed: number): World {
  const world = createWorld(w, h, seed)
  SCENES[index % SCENES.length].draw(world)
  return world
}
