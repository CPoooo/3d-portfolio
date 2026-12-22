/**
 * The sandbox itself: a grid of cells and the rules that move them.
 * No browser, no drawing, no clock. The same seed and the same pours always
 * give the same world, so every rule here is tested without a page.
 *
 * Each cell has a kind and four small numbers whose meaning depends on it:
 *
 * | kind        | a                     | b                          | v          | tint               |
 * | ----------- | --------------------- | -------------------------- | ---------- | ------------------ |
 * | Sand        | dampness, 0 to 4      |                            | fall speed | which sand colour  |
 * | Water       |                       |                            | fall speed |                    |
 * | Seed        |                       |                            | fall speed | the plant inside   |
 * | Fire        | steps left            | 1 if it is burning a plant |            |                    |
 * | Steam       | life left             |                            |            |                    |
 * | Popcorn     |                       | steps still flying up      |            |                    |
 * | Stem        | water it carries      |                            |            | plant              |
 * | Tip         | water it carries      | cells left to grow         |            | plant              |
 * | Bud         | water it carries      | rings opened, then seeds   |            | plant              |
 * | Leaf, Petal |                       |                            |            | plant              |
 */
export const Cell = {
  Empty: 0,
  Sand: 1,
  Water: 2,
  Seed: 3,
  Stone: 4,
  Fire: 5,
  Steam: 6,
  Glass: 7,
  Popcorn: 8,
  Stem: 9,
  Tip: 10,
  Leaf: 11,
  Petal: 12,
  Bud: 13,
} as const

/** What a finger can pour, in toolbar order. */
export const TOOLS = ["sand", "water", "seed", "stone", "fire", "rubber"] as const
export type Tool = (typeof TOOLS)[number]

/** Things worth noticing. Each is one bit in `world.seen`. */
export const Seen = {
  Damp: 1,
  Sprout: 2,
  Bloom: 4,
  Steam: 8,
  Rain: 16,
  Glass: 32,
  Popcorn: 64,
  Bonfire: 128,
} as const

export const SAND_TONES = 6
export const PETAL_COLOURS = 5
export const Plant = { Daisy: 0, Tree: 1, Cactus: 2, Tuft: 3 } as const

/** Cells sleep and wake in squares of this many cells. */
const CHUNK_BITS = 4
const CHUNK = 1 << CHUNK_BITS
/** Sand cells poured before the next colour starts, which makes the stripes. */
const TONE_LENGTH = 420
const MAX_DAMP = 4
/** Cells water runs sideways in one step, and how far it looks for a drop. */
const WATER_REACH = 5
const WATER_SIGHT = 96
/** The most plant a drop runs through in one go. */
const PLANT_DEPTH = 16
const BONFIRE_CELLS = 60

export type World = {
  readonly w: number
  readonly h: number
  readonly kind: Uint8Array
  readonly a: Uint8Array
  readonly b: Uint8Array
  readonly v: Uint8Array
  readonly tint: Uint8Array
  /** The tick each cell last moved on, so nothing moves twice in one step. */
  readonly stamp: Uint8Array
  readonly chunksAcross: number
  readonly chunksDown: number
  /** Chunks to visit on the next step. */
  awake: Uint8Array
  spare: Uint8Array
  tick: number
  random: number
  /** Which sand colour is pouring, and how much of it has poured. */
  tone: number
  poured: number
  burned: number
  /** Everything noticed since the page last looked. The page clears it. */
  seen: number
  /** Blooms since the page last looked, for the sound. The page clears it. */
  blooms: number
  /** Steps since the floor opened, or 0 while it is shut. */
  tipping: number
}

export function createWorld(w: number, h: number, seed = 1): World {
  const chunksAcross = Math.ceil(w / CHUNK)
  const chunksDown = Math.ceil(h / CHUNK)
  const bytes = () => new Uint8Array(w * h)
  return {
    w,
    h,
    kind: bytes(),
    a: bytes(),
    b: bytes(),
    v: bytes(),
    tint: bytes(),
    stamp: bytes(),
    chunksAcross,
    chunksDown,
    awake: new Uint8Array(chunksAcross * chunksDown),
    spare: new Uint8Array(chunksAcross * chunksDown),
    tick: 0,
    random: seed >>> 0 || 1,
    tone: 0,
    poured: 0,
    burned: 0,
    seen: 0,
    blooms: 0,
    tipping: 0,
  }
}

/** The same scene on a new grid, standing on the same floor and kept in the middle. */
export function resizeWorld(from: World, w: number, h: number): World {
  const to = createWorld(w, h, from.random)
  to.tone = from.tone
  to.poured = from.poured
  const dx = Math.floor((w - from.w) / 2)
  const dy = h - from.h
  for (let y = Math.max(0, -dy); y < from.h; y++) {
    for (let x = Math.max(0, -dx); x < Math.min(from.w, w - dx); x++) {
      const i = y * from.w + x
      if (from.kind[i] === Cell.Empty) continue
      const j = (y + dy) * w + x + dx
      to.kind[j] = from.kind[i]
      to.a[j] = from.a[i]
      to.b[j] = from.b[i]
      to.v[j] = from.v[i]
      to.tint[j] = from.tint[i]
    }
  }
  to.awake.fill(1)
  return to
}

/** True while something could still move. */
export function isAwake(world: World): boolean {
  return world.tipping > 0 || world.awake.includes(1)
}

export function count(world: World, kind: number): number {
  let n = 0
  for (const k of world.kind) if (k === kind) n++
  return n
}

/** xorshift32: small, fast and repeatable. */
function next(world: World): number {
  let r = world.random
  r ^= r << 13
  r ^= r >>> 17
  r ^= r << 5
  world.random = r >>> 0
  return world.random
}

/** True one time in `n`. */
const oneIn = (world: World, n: number) => next(world) % n === 0
/** A whole number from 0 up to, not including, `n`. */
const below = (world: World, n: number) => next(world) % n
const side = (world: World) => (next(world) & 1 ? 1 : -1)

/** Marks a cell's chunk, and any chunk it touches, for the next step. */
function wake(world: World, x: number, y: number) {
  const { awake, chunksAcross } = world
  const left = (x > 0 ? x - 1 : 0) >> CHUNK_BITS
  const right = (x < world.w - 1 ? x + 1 : x) >> CHUNK_BITS
  const top = ((y > 0 ? y - 1 : 0) >> CHUNK_BITS) * chunksAcross
  const bottom = ((y < world.h - 1 ? y + 1 : y) >> CHUNK_BITS) * chunksAcross
  awake[top + left] = awake[top + right] = awake[bottom + left] = awake[bottom + right] = 1
}

/** Puts a new cell down, forgetting whatever was there. */
export function put(world: World, x: number, y: number, kind: number, a = 0, b = 0, tint = 0) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return
  const i = y * world.w + x
  world.kind[i] = kind
  world.a[i] = a
  world.b[i] = b
  world.v[i] = 0
  world.tint[i] = tint
  world.stamp[i] = world.tick & 255
  if (kind === Cell.Empty) levelRow(world, y)
  wake(world, x, y)
}

function swap(world: World, x: number, y: number, toX: number, toY: number) {
  const { w, kind, a, b, v, tint, stamp } = world
  const i = y * w + x
  const j = toY * w + toX
  let t = kind[i]
  kind[i] = kind[j]
  kind[j] = t
  t = a[i]
  a[i] = a[j]
  a[j] = t
  t = b[i]
  b[i] = b[j]
  b[j] = t
  t = v[i]
  v[i] = v[j]
  v[j] = t
  t = tint[i]
  tint[i] = tint[j]
  tint[j] = t
  stamp[i] = stamp[j] = world.tick & 255
  wake(world, x, y)
  wake(world, toX, toY)
}

const isGas = (k: number) => k === Cell.Empty || k === Cell.Steam || k === Cell.Fire
/** What grains sink through. */
const letsGrainsBy = (k: number) => isGas(k) || k === Cell.Water
/** What a plant can grow into. */
const letsPlantsBy = (k: number) => k === Cell.Empty || k === Cell.Water || k === Cell.Steam
export const isPlant = (k: number) => k >= Cell.Stem && k <= Cell.Bud

/** Where a falling drop gets to. Water runs behind leaves and petals, so a tree is no umbrella. */
function trickle(world: World, x: number, y: number, reach: number): number {
  const { w, h, kind } = world
  let to = y
  for (let ny = y + 1; ny < h && ny - to <= PLANT_DEPTH && to - y < reach; ny++) {
    const k = kind[ny * w + x]
    if (isGas(k)) to = ny
    else if (!isPlant(k)) break
  }
  return to
}

/**
 * Drops a cell straight down, faster the longer it has been falling.
 * Returns false if something holds it up.
 */
function fall(world: World, x: number, y: number, how: "sinks" | "floats" | "trickles"): boolean {
  const { w, h, kind, v } = world
  const i = y * w + x
  const reach = 1 + (v[i] >> 3)
  let to = y
  if (how !== "trickles") while (to - y < reach && to + 1 < h && isGas(kind[(to + 1) * w + x])) to++
  else to = trickle(world, x, y, reach)
  if (to > y) {
    if (v[i] < 30) v[i]++
    swap(world, x, y, x, to)
    return true
  }
  v[i] = 0
  if (how === "sinks" && y + 1 < h && kind[i + w] === Cell.Water) {
    // Sinking is slower than falling: every other step.
    if (world.tick & 1) swap(world, x, y, x, y + 1)
    else wake(world, x, y)
    return true
  }
  return false
}

/** Rolls a grain down a slope. The cell beside it must be open too, so nothing leaks through a diagonal wall. */
function roll(world: World, x: number, y: number, passes: (k: number) => boolean): boolean {
  const { w, h, kind } = world
  if (y + 1 >= h) return false
  const i = y * w + x
  const first = side(world)
  for (const dx of [first, -first]) {
    const nx = x + dx
    if (nx < 0 || nx >= w) continue
    if (passes(kind[i + dx]) && passes(kind[i + w + dx])) {
      swap(world, x, y, nx, y + 1)
      return true
    }
  }
  return false
}

/** Calls `visit` for the cells above, left, right and below, inside the walls. */
function neighbour(world: World, x: number, y: number, n: number): number {
  const { w, h } = world
  const i = y * w + x
  if (n === 0) return y > 0 ? i - w : -1
  if (n === 1) return x > 0 ? i - 1 : -1
  if (n === 2) return x < w - 1 ? i + 1 : -1
  return y < h - 1 ? i + w : -1
}

const putAt = (world: World, i: number, kind: number, a = 0, b = 0, tint = 0) =>
  put(world, i % world.w, Math.floor(i / world.w), kind, a, b, tint)

/* ---------- Sand ---------- */

function sand(world: World, x: number, y: number) {
  const { w, kind, a } = world
  const i = y * w + x
  let submerged = false
  for (let n = 0; n < 4; n++) {
    const j = neighbour(world, x, y, n)
    if (j < 0) continue
    if (kind[j] === Cell.Water) {
      submerged = true
      if (a[i] <= 1) {
        a[i] = MAX_DAMP
        world.seen |= Seen.Damp
        putAt(world, j, Cell.Empty)
      }
    } else if (kind[j] === Cell.Sand && a[i] >= a[j] + 2) {
      // Damp spreads until each grain is within one step of its neighbours.
      a[i]--
      a[j]++
      wake(world, x, y)
      wake(world, j % w, Math.floor(j / w))
    }
  }
  if (fall(world, x, y, "sinks")) return
  // Damp sand holds its shape. Under water it slumps like dry sand.
  if (a[i] > 0 && !submerged) return
  roll(world, x, y, letsGrainsBy)
}

/* ---------- Water ---------- */

/** How far to the next drop on one side, over open cells and behind plants, or 0 if there is none in sight. */
function dropWithin(world: World, x: number, y: number, dx: number): number {
  const { w, kind } = world
  const row = y * w
  for (let n = 1; n <= WATER_SIGHT; n++) {
    const nx = x + dx * n
    if (nx < 0 || nx >= w) return 0
    const k = kind[row + nx]
    if (k === Cell.Empty) {
      if (kind[row + w + nx] === Cell.Empty) return n
    } else if (!isPlant(k)) return 0
  }
  return 0
}

/**
 * Water falls, rolls, or runs along the flat towards the nearest drop. With no
 * drop in sight it is level, so it lies still and costs nothing.
 */
function water(world: World, x: number, y: number) {
  if (fall(world, x, y, "trickles") || roll(world, x, y, isGas)) return levelRow(world, y)
  if (y === world.h - 1) return
  const left = dropWithin(world, x, y, -1)
  const right = dropWithin(world, x, y, 1)
  if (!left && !right) return
  const goLeft = left && right ? (left === right ? side(world) < 0 : left < right) : left > 0
  const dx = goLeft ? -1 : 1
  let far = Math.min(goLeft ? left : right, WATER_REACH)
  // Never stop inside a plant: go on to the open cell past it.
  while (world.kind[y * world.w + x + dx * far] !== Cell.Empty) far++
  swap(world, x, y, x + dx * far, y)
  levelRow(world, y)
}

/** A cell of water that leaves can open a drop for water far along its row, so the whole row looks again. */
function levelRow(world: World, y: number) {
  const { awake, chunksAcross } = world
  for (const near of [y, Math.max(0, y - 1)]) {
    const row = (near >> CHUNK_BITS) * chunksAcross
    awake.fill(1, row, row + chunksAcross)
  }
}

/* ---------- Fire, steam and what heat does ---------- */

/** What one lick of flame does to a cell. Returns true if it puts the flame out. */
function heat(world: World, i: number): boolean {
  const { kind, a, tint } = world
  const k = kind[i]
  if (k === Cell.Water) {
    putAt(world, i, Cell.Steam, 160 + below(world, 90))
    world.seen |= Seen.Steam
    return true
  }
  if (k === Cell.Sand) {
    if (a[i] > 0) {
      if (oneIn(world, 10)) a[i]--
    } else if (oneIn(world, 70)) {
      putAt(world, i, Cell.Glass)
      world.seen |= Seen.Glass
    }
  } else if (k === Cell.Seed) {
    if (oneIn(world, 14)) {
      putAt(world, i, Cell.Popcorn, 0, 10 + below(world, 16), tint[i])
      world.seen |= Seen.Popcorn
    }
  } else if (isPlant(k)) {
    if (oneIn(world, 12)) {
      if (k !== Cell.Leaf && k !== Cell.Petal && a[i] > 0) a[i]--
      else {
        putAt(world, i, Cell.Fire, 40 + below(world, 50), 1)
        if (++world.burned === BONFIRE_CELLS) world.seen |= Seen.Bonfire
      }
    }
  } else if (k === Cell.Popcorn && oneIn(world, 90)) {
    putAt(world, i, Cell.Fire, 24, 1)
  }
  return false
}

function fire(world: World, x: number, y: number) {
  const { w, h, kind, a, b } = world
  const i = y * w + x
  if (a[i] <= 1) return put(world, x, y, Cell.Empty)
  a[i]--
  wake(world, x, y)
  for (let n = 0; n < 4; n++) {
    const j = neighbour(world, x, y, n)
    if (j >= 0 && kind[j] !== Cell.Empty && heat(world, j)) return put(world, x, y, Cell.Empty)
  }
  if (b[i]) {
    // A burning plant stays put and throws small flames upwards.
    if (y > 0 && kind[i - w] === Cell.Empty && oneIn(world, 6)) put(world, x, y - 1, Cell.Fire, 8 + below(world, 18))
    return
  }
  // A loose flame sits on what is under it for a moment before it lifts off.
  const grounded = y === h - 1 || !isGas(kind[i + w])
  if (y === 0 || (grounded && !oneIn(world, 5)) || oneIn(world, 3)) return
  const nx = x + below(world, 3) - 1
  if (nx >= 0 && nx < w && kind[(y - 1) * w + nx] === Cell.Empty) swap(world, x, y, nx, y - 1)
}

function steam(world: World, x: number, y: number) {
  const { w, kind, a } = world
  const i = y * w + x
  wake(world, x, y)
  if (world.tick & 1) return
  if (a[i] <= 1) {
    if (oneIn(world, 4)) return put(world, x, y, Cell.Empty)
    world.seen |= Seen.Rain
    return put(world, x, y, Cell.Water)
  }
  a[i]--
  const nx = x + below(world, 3) - 1
  if (nx < 0 || nx >= w) return
  if (y > 0 && kind[(y - 1) * w + nx] === Cell.Empty) swap(world, x, y, nx, y - 1)
  else if (kind[y * w + nx] === Cell.Empty) swap(world, x, y, nx, y)
}

function popcorn(world: World, x: number, y: number) {
  const { w, kind, b } = world
  const i = y * w + x
  if (b[i] > 0) {
    b[i]--
    wake(world, x, y)
    const nx = x + (oneIn(world, 3) ? side(world) : 0)
    if (y > 0 && nx >= 0 && nx < w && isGas(kind[(y - 1) * w + nx])) swap(world, x, y, nx, y - 1)
    else b[i] = 0
    return
  }
  if (world.tick & 1) return wake(world, x, y)
  world.v[i] = 0
  if (!fall(world, x, y, "floats")) roll(world, x, y, isGas)
}

/* ---------- Plants ---------- */

/** Colour in bits 0 to 2, plant in bits 3 and 4, lean in bits 5 and 6. */
const packPlant = (colour: number, plant: number, lean = 0) => colour | (plant << 3) | (lean << 5)
export const plantOf = (tint: number) => (tint >> 3) & 3
export const colourOf = (tint: number) => tint & 7
const leanOf = (tint: number) => [0, -1, 1, 0][(tint >> 5) & 3]

const HEIGHTS = [
  { least: 13, spread: 14 },
  { least: 14, spread: 11 },
  { least: 10, spread: 9 },
  { least: 5, spread: 7 },
] as const

/** How many rings a bud opens into. */
const RINGS = [4, 6, 1, 1] as const
/** How far a bloom reaches in one direction: petals with gaps between them, or the lumps of a treetop. */
function reachOf(plant: number, dx: number, dy: number): number {
  const angle = Math.atan2(dy, dx) + Math.PI / 2
  if (plant === Plant.Daisy) return 2.1 + 2.5 * Math.abs(Math.sin(angle * 2))
  if (plant === Plant.Tree) return 5.2 + 1.3 * Math.abs(Math.cos(angle * 2 + 0.6))
  return 1.4
}
const OPEN = 16

const randomPlant = (world: World) =>
  // Flowers are the most common, trees and cacti the treat.
  packPlant(below(world, PETAL_COLOURS), [0, 0, 0, 1, 1, 2, 3, 3][below(world, 8)])

/** Takes one drink from water or damp sand beside a cell. */
function drink(world: World, x: number, y: number): boolean {
  const { w, kind, a } = world
  for (let n = 0; n < 4; n++) {
    const j = neighbour(world, x, y, n)
    if (j < 0) continue
    if (kind[j] === Cell.Water) {
      putAt(world, j, Cell.Empty)
      return true
    }
    if (kind[j] === Cell.Sand && a[j] > 0) {
      a[j]--
      wake(world, j % w, Math.floor(j / w))
      return true
    }
  }
  return false
}

function canDrink(world: World, x: number, y: number): boolean {
  for (let n = 0; n < 4; n++) {
    const j = neighbour(world, x, y, n)
    if (j >= 0 && (world.kind[j] === Cell.Water || (world.kind[j] === Cell.Sand && world.a[j] > 0))) return true
  }
  return false
}

function crowded(world: World, x: number, y: number): boolean {
  const { w, h, kind } = world
  for (let ny = Math.max(0, y - 2); ny <= Math.min(h - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 3); nx <= Math.min(w - 1, x + 3); nx++) {
      const k = kind[ny * w + nx]
      if (k === Cell.Stem || k === Cell.Tip) return true
    }
  }
  return false
}

function seed(world: World, x: number, y: number) {
  const { w, h, kind, tint } = world
  if (fall(world, x, y, "sinks") || roll(world, x, y, letsGrainsBy)) return
  const i = y * w + x
  const ground = y === h - 1 ? Cell.Stone : kind[i + w]
  if (ground !== Cell.Sand && ground !== Cell.Stone && ground !== Cell.Glass) return
  if (!canDrink(world, x, y)) return
  wake(world, x, y)
  if (!oneIn(world, 20)) return
  // Too close to another plant: most seeds wait, and in the end they rot away.
  if (crowded(world, x, y)) {
    if (oneIn(world, 12)) put(world, x, y, Cell.Empty)
    return
  }
  drink(world, x, y)
  world.seen |= Seen.Sprout
  const t = tint[i]
  const plant = plantOf(t)
  const size = HEIGHTS[plant]
  const tall = () => size.least + below(world, size.spread)
  put(world, x, y, Cell.Tip, 12, tall(), t)
  if (plant === Plant.Tuft) {
    for (const lean of [1, 2]) {
      const nx = x + (lean === 1 ? -1 : 1)
      if (nx >= 0 && nx < w && letsPlantsBy(kind[y * w + nx]))
        put(world, nx, y, Cell.Tip, 6, tall(), packPlant((colourOf(t) + lean) % PETAL_COLOURS, plant, lean))
    }
  }
}

/** Water climbs from stem to stem towards whatever is still growing. */
function stem(world: World, x: number, y: number) {
  const { w, kind, a } = world
  const i = y * w + x
  if (a[i] < 2 && canDrink(world, x, y)) {
    wake(world, x, y)
    if (oneIn(world, 6) && drink(world, x, y)) a[i] += 2
  }
  if (a[i] === 0) return
  for (const [dx, dy] of CLIMB) {
    const nx = x + dx
    const ny = y + dy
    if (nx < 0 || nx >= w || ny < 0) continue
    const j = ny * w + nx
    const k = kind[j]
    if ((k === Cell.Stem || k === Cell.Tip || k === Cell.Bud) && a[j] + (dy ? 0 : 1) < Math.min(a[i], 4)) {
      a[i]--
      a[j]++
      wake(world, x, y)
      wake(world, nx, ny)
      return
    }
  }
}
const CLIMB = [
  [0, -1],
  [-1, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
] as const

/** Adds a plant cell only where there is room. */
function sprig(world: World, x: number, y: number, kind: number, tint: number) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return false
  if (!letsPlantsBy(world.kind[y * world.w + x])) return false
  put(world, x, y, kind, 0, 0, tint)
  return true
}

function tip(world: World, x: number, y: number) {
  const { w, kind, a, b, tint } = world
  const i = y * w + x
  if (a[i] === 0) {
    if (canDrink(world, x, y) && drink(world, x, y)) a[i] = 4
    else return
  }
  wake(world, x, y)
  if (!oneIn(world, 5)) return
  const t = tint[i]
  const plant = plantOf(t)
  const left = b[i]
  if (left === 0) return put(world, x, y, Cell.Bud, a[i], 0, t)

  let dx = 0
  if (plant === Plant.Daisy && oneIn(world, 4)) dx = side(world)
  if (plant === Plant.Tree && oneIn(world, 6)) dx = side(world)
  if (plant === Plant.Tuft && oneIn(world, 3)) dx = leanOf(t)
  let grew = false
  for (const tryX of dx ? [dx, 0, -dx] : [0, side(world)]) {
    const nx = x + tryX
    if (nx < 0 || nx >= w || y === 0) continue
    const into = kind[(y - 1) * w + nx]
    // A sprout pushes up through sand too, so a buried seed isn't lost.
    if (!letsPlantsBy(into) && into !== Cell.Sand && into !== Cell.Leaf) continue
    const carried = Math.min(a[i] - 1 + (into === Cell.Water ? 3 : 0), 12)
    put(world, nx, y - 1, Cell.Tip, carried, left - 1, t)
    grew = true
    break
  }
  if (!grew) return put(world, x, y, Cell.Bud, a[i], 0, t)
  put(world, x, y, Cell.Stem, 0, 0, t)

  if (plant === Plant.Daisy && left % 5 === 0) {
    const d = left % 10 ? 1 : -1
    if (sprig(world, x + d, y, Cell.Leaf, t)) {
      sprig(world, x + d * 2, y - 1, Cell.Leaf, t)
      sprig(world, x + d * 2, y, Cell.Leaf, t)
      sprig(world, x + d * 3, y - 1, Cell.Leaf, t)
    }
  }
  if (plant === Plant.Tree && left > 7) sprig(world, x + 1, y, Cell.Stem, t)
  if (plant === Plant.Cactus) {
    sprig(world, x - 1, y, Cell.Stem, t)
    sprig(world, x + 1, y, Cell.Stem, t)
    // An arm: out to one side, then up on its own.
    if (left === 9 || left === 6) {
      const d = left === 9 ? 1 : -1
      if (sprig(world, x + d * 2, y, Cell.Stem, t) && sprig(world, x + d * 3, y, Cell.Stem, t)) {
        const nx = x + d * 4
        if (nx >= 0 && nx < w && letsPlantsBy(kind[y * w + nx])) put(world, nx, y, Cell.Tip, 6, 3 + below(world, 3), packPlant(colourOf(t), Plant.Tuft))
      }
    }
  }
}

function bud(world: World, x: number, y: number) {
  const { w, h, a, b, kind, tint } = world
  const i = y * w + x
  const plant = plantOf(tint[i])
  if (b[i] < OPEN) {
    wake(world, x, y)
    if (!oneIn(world, 7)) return
    const ring = ++b[i]
    const out = ring + 1
    for (let dy = -out; dy <= out; dy++) {
      for (let dx = -out; dx <= out; dx++) {
        const far = Math.hypot(dx, plant === Plant.Tree ? dy * 1.25 : dy)
        if (far > ring - 0.6 && far <= ring + 0.4 && far <= reachOf(plant, dx, dy)) {
          const leafy = plant === Plant.Tree && !oneIn(world, 9)
          sprig(world, x + dx, y + dy, leafy ? Cell.Leaf : Cell.Petal, tint[i])
        }
      }
    }
    if (ring >= RINGS[plant]) {
      b[i] = OPEN
      world.seen |= Seen.Bloom
      world.blooms++
    }
    return
  }
  // An open flower with water to spare drops two seeds, then it is done.
  if (b[i] >= OPEN + 2 || a[i] === 0) return
  wake(world, x, y)
  if (!oneIn(world, 500)) return
  // A seed with nowhere to go is lost, so a flower always finishes and the box can rest.
  a[i]--
  b[i]++
  const nx = x + side(world) * (RINGS[plant] + 1)
  if (nx < 0 || nx >= w || y + 1 >= h || kind[(y + 1) * w + nx] !== Cell.Empty) return
  put(world, nx, y + 1, Cell.Seed, 0, 0, randomPlant(world))
}

/* ---------- One step ---------- */

export function step(world: World) {
  world.tick++
  if (world.tipping > 0) return tipOut(world)
  const visiting = world.awake
  world.awake = world.spare.fill(0)
  world.spare = visiting

  const { w, h, kind, stamp, chunksAcross } = world
  const now = world.tick & 255
  const forwards = (world.tick & 1) === 0
  for (let y = h - 1; y >= 0; y--) {
    const row = (y >> CHUNK_BITS) * chunksAcross
    for (let n = 0; n < chunksAcross; n++) {
      const chunk = forwards ? n : chunksAcross - 1 - n
      if (!visiting[row + chunk]) continue
      const from = chunk << CHUNK_BITS
      const to = Math.min(from + CHUNK, w)
      for (let m = from; m < to; m++) {
        const x = forwards ? m : from + to - 1 - m
        const i = y * w + x
        const k = kind[i]
        if (k === Cell.Empty || k === Cell.Stone) continue
        if (stamp[i] === now) {
          // Usually it has just moved. Once in 256 steps it is an old mark, so look again next step.
          world.awake[row + chunk] = 1
          continue
        }
        if (k === Cell.Sand) sand(world, x, y)
        else if (k === Cell.Water) water(world, x, y)
        else if (k === Cell.Fire) fire(world, x, y)
        else if (k === Cell.Steam) steam(world, x, y)
        else if (k === Cell.Seed) seed(world, x, y)
        else if (k === Cell.Stem) stem(world, x, y)
        else if (k === Cell.Tip) tip(world, x, y)
        else if (k === Cell.Bud) bud(world, x, y)
        else if (k === Cell.Popcorn) popcorn(world, x, y)
      }
    }
  }
}

/** The floor opens and everything drops out, one paper strip after another. */
export function openFloor(world: World) {
  world.tipping = 1
}

export function empty(world: World) {
  world.kind.fill(Cell.Empty)
  world.awake.fill(0)
  world.tipping = 0
}

function tipOut(world: World) {
  const { w, h, kind, a, b, tint } = world
  const t = world.tipping++
  let any = false
  for (let strip = 0; strip * 5 < w; strip++) {
    // Neighbouring strips let go at different moments. The pattern is fixed, so it looks cut, not random.
    const speed = Math.min(Math.floor((t - ((strip * 7) % 5) * 3) / 3), 9)
    for (let x = strip * 5; x < Math.min(strip * 5 + 5, w); x++) {
      for (let y = h - 1; y >= 0; y--) {
        const i = y * w + x
        if (speed > 0) {
          const from = y - speed
          const j = from * w + x
          kind[i] = from < 0 ? Cell.Empty : kind[j]
          if (from >= 0) {
            a[i] = a[j]
            b[i] = b[j]
            tint[i] = tint[j]
          }
        }
        if (kind[i] !== Cell.Empty) any = true
      }
    }
  }
  if (!any) empty(world)
}

/* ---------- Pouring ---------- */

/** How much of the brush fills on each step. Stone and the rubber fill all of it. */
const FLOW: Record<Tool, number> = { sand: 6, water: 4, seed: 160, stone: 1, fire: 4, rubber: 1 }

/**
 * One step of pouring along a line, in cells. A finger held still pours on one
 * spot; a fast swipe leaves no gaps.
 */
export function pour(world: World, tool: Tool, x0: number, y0: number, x1: number, y1: number, radius: number) {
  if (world.tipping > 0) return
  const { w, h } = world
  const stamps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, radius * 0.7)))
  const reach = Math.ceil(radius)
  for (let s = 1; s <= stamps; s++) {
    const cx = Math.round(x0 + ((x1 - x0) * s) / stamps)
    const cy = Math.round(y0 + ((y1 - y0) * s) / stamps)
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (dx * dx + dy * dy > radius * radius + 0.5) continue
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || y < 0 || x >= w || y >= h || !oneIn(world, FLOW[tool])) continue
        dab(world, tool, x, y)
      }
    }
  }
}

function dab(world: World, tool: Tool, x: number, y: number) {
  const i = y * world.w + x
  const { kind, a } = world
  const k = kind[i]
  switch (tool) {
    case "rubber":
      if (k !== Cell.Empty) put(world, x, y, Cell.Empty)
      return
    case "stone":
      if (k !== Cell.Stone) put(world, x, y, Cell.Stone)
      return
    case "sand":
      if (!letsGrainsBy(k)) return
      put(world, x, y, Cell.Sand, 0, 0, world.tone)
      if (++world.poured % TONE_LENGTH === 0) world.tone = (world.tone + 1) % SAND_TONES
      return
    case "seed":
      if (letsGrainsBy(k)) put(world, x, y, Cell.Seed, 0, 0, randomPlant(world))
      return
    case "water":
      if (isGas(k)) put(world, x, y, Cell.Water)
      else if (k === Cell.Sand && a[i] < 2) {
        // Water poured onto the middle of a pile soaks in.
        a[i] = 2
        world.seen |= Seen.Damp
        wake(world, x, y)
      } else if ((k === Cell.Stem || k === Cell.Tip) && a[i] < 2) {
        a[i] = 2
        wake(world, x, y)
      }
      return
    case "fire":
      if (k === Cell.Empty) put(world, x, y, Cell.Fire, 24 + below(world, 40))
      else heat(world, i)
  }
}
