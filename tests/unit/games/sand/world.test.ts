import { describe, expect, it } from "vitest"
import {
  Cell,
  Plant,
  SAND_TONES,
  Seen,
  count,
  createWorld,
  empty,
  isAwake,
  isPlant,
  openFloor,
  pour,
  put,
  resizeWorld,
  step,
  type World,
} from "@/games/sand/world"

const run = (world: World, steps: number) => {
  for (let n = 0; n < steps; n++) step(world)
  return world
}
const at = (world: World, x: number, y: number) => world.kind[y * world.w + x]
const fill = (world: World, x0: number, y0: number, x1: number, y1: number, kind: number, a = 0, tint = 0) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(world, x, y, kind, a, 0, tint)
}
/** The highest filled row in a column, counted from the floor. */
const heightAt = (world: World, x: number, kind: number) => {
  for (let y = 0; y < world.h; y++) if (at(world, x, y) === kind) return world.h - y
  return 0
}
const settle = (world: World, most = 4000) => {
  let steps = 0
  while (isAwake(world) && steps < most) {
    step(world)
    steps++
  }
  return steps
}

describe("sand", () => {
  it("falls to the floor and makes a pile with sloping sides, losing nothing", () => {
    const world = createWorld(41, 40)
    fill(world, 19, 0, 22, 30, Cell.Sand)
    expect(settle(world)).toBeLessThan(400)
    expect(count(world, Cell.Sand)).toBe(90)
    for (let x = 1; x < 41; x++) expect(Math.abs(heightAt(world, x, Cell.Sand) - heightAt(world, x - 1, Cell.Sand))).toBeLessThanOrEqual(2)
    expect(heightAt(world, 20, Cell.Sand)).toBeLessThan(14)
  })

  it("speeds up as it falls", () => {
    const world = createWorld(5, 200)
    put(world, 2, 0, Cell.Sand)
    let steps = 0
    while (at(world, 2, 199) !== Cell.Sand && steps < 400) {
      step(world)
      steps++
    }
    expect(steps).toBeLessThan(100)
  })

  it("does not leak through a diagonal stone wall", () => {
    const world = createWorld(30, 30)
    for (let n = 0; n < 30; n++) put(world, n, n, Cell.Stone)
    fill(world, 12, 0, 28, 5, Cell.Sand)
    fill(world, 20, 6, 28, 9, Cell.Water)
    settle(world)
    for (let y = 0; y < 30; y++) for (let x = 0; x < y; x++) expect(at(world, x, y)).toBe(Cell.Empty)
  })

  it("holds a wall when damp, and slumps when dry", () => {
    const tower = (damp: number) => {
      const world = createWorld(40, 30)
      fill(world, 18, 10, 22, 30, Cell.Sand, damp)
      settle(world)
      return heightAt(world, 19, Cell.Sand)
    }
    expect(tower(2)).toBe(20)
    expect(tower(0)).toBeLessThan(12)
  })

  it("soaks up a little water, not a whole pool", () => {
    const world = createWorld(20, 40)
    fill(world, 0, 20, 20, 40, Cell.Sand)
    fill(world, 0, 5, 20, 20, Cell.Water)
    settle(world)
    expect(world.seen & Seen.Damp).toBeTruthy()
    expect(count(world, Cell.Water)).toBeGreaterThan(200)
    expect(world.a[39 * 20 + 10]).toBe(0)
  })

  it("sinks through water", () => {
    const world = createWorld(10, 20)
    fill(world, 0, 10, 10, 20, Cell.Water)
    put(world, 5, 0, Cell.Sand, 4)
    run(world, 120)
    expect(at(world, 5, 19)).toBe(Cell.Sand)
    expect(count(world, Cell.Water)).toBe(100)
  })

  it("changes colour as it pours, through every tone and round again", () => {
    const world = createWorld(60, 60)
    const tones = new Set<number>()
    for (let n = 0; n < 4000; n++) {
      pour(world, "sand", 30, 10, 30, 10, 4)
      tones.add(world.tone)
      empty(world)
    }
    expect(tones.size).toBe(SAND_TONES)
  })
})

describe("water", () => {
  it("finds its level after a dam goes, and then rests", () => {
    const world = createWorld(60, 40)
    fill(world, 20, 0, 22, 40, Cell.Stone)
    fill(world, 0, 10, 20, 40, Cell.Water)
    run(world, 200)
    expect(heightAt(world, 40, Cell.Water)).toBe(0)
    for (let y = 0; y < 40; y++) for (let x = 20; x < 22; x++) put(world, x, y, Cell.Empty)
    expect(settle(world)).toBeLessThan(3000)
    expect(count(world, Cell.Water)).toBe(600)
    for (let x = 0; x < 60; x++) {
      expect(heightAt(world, x, Cell.Water)).toBeGreaterThanOrEqual(8)
      expect(heightAt(world, x, Cell.Water)).toBeLessThanOrEqual(12)
    }
  })

  it("runs behind plants instead of piling up against them", () => {
    const world = createWorld(40, 40)
    fill(world, 0, 20, 20, 21, Cell.Stone)
    fill(world, 16, 0, 19, 20, Cell.Leaf)
    fill(world, 2, 12, 12, 20, Cell.Water)
    fill(world, 25, 20, 35, 24, Cell.Petal)
    fill(world, 28, 0, 32, 5, Cell.Water)
    settle(world)
    for (let x = 0; x < 40; x++) expect(at(world, x, 39)).toBe(Cell.Water)
    expect(count(world, Cell.Water)).toBe(100)
  })

  it("pours off a ledge", () => {
    const world = createWorld(40, 40)
    fill(world, 0, 20, 20, 21, Cell.Stone)
    fill(world, 2, 10, 12, 20, Cell.Water)
    settle(world)
    let under = 0
    for (let x = 0; x < 40; x++) if (at(world, x, 39) === Cell.Water) under++
    expect(under).toBe(40)
  })
})

describe("seeds", () => {
  const plot = (plant: number, wet = true) => {
    const world = createWorld(50, 60, 7)
    fill(world, 0, 45, 50, 60, Cell.Sand, wet ? 4 : 0)
    put(world, 25, 40, Cell.Seed, 0, 0, plant << 3)
    return world
  }
  const plants = (world: World) => world.kind.filter((k) => isPlant(k)).length

  it("wait on dry ground for as long as it takes, asleep", () => {
    const world = plot(Plant.Daisy, false)
    settle(world)
    expect(isAwake(world)).toBe(false)
    expect(count(world, Cell.Seed)).toBe(1)
    expect(plants(world)).toBe(0)
  })

  it("start growing when someone waters them", () => {
    const world = plot(Plant.Daisy, false)
    settle(world)
    for (let n = 0; n < 40; n++) {
      pour(world, "water", 25, 20, 25, 20, 2)
      step(world)
    }
    run(world, 900)
    expect(world.seen & Seen.Sprout).toBeTruthy()
    expect(plants(world)).toBeGreaterThan(10)
  })

  for (const [name, plant] of Object.entries(Plant)) {
    it(`grow into a whole ${name.toLowerCase()} on damp sand, then rest`, () => {
      const world = plot(plant)
      expect(settle(world, 20000)).toBeLessThan(20000)
      expect(world.seen & Seen.Bloom).toBeTruthy()
      expect(count(world, Cell.Tip)).toBe(0)
      expect(plants(world)).toBeGreaterThan(15)
    })
  }

  it("grow up through water and sand that buries them", () => {
    const world = createWorld(30, 50, 3)
    fill(world, 0, 40, 30, 50, Cell.Stone)
    fill(world, 0, 36, 30, 40, Cell.Sand, 4)
    put(world, 15, 39, Cell.Seed, 0, 0, Plant.Daisy << 3)
    settle(world, 20000)
    expect(world.seen & Seen.Bloom).toBeTruthy()
  })

  it("don't fill the box when a whole handful lands in one place", () => {
    const world = createWorld(60, 60, 5)
    fill(world, 0, 50, 60, 60, Cell.Sand, 4)
    fill(world, 20, 40, 40, 46, Cell.Seed)
    run(world, 6000)
    expect(plants(world)).toBeLessThan(900)
    expect(plants(world)).toBeGreaterThan(30)
  })
})

describe("fire", () => {
  it("burns out by itself", () => {
    const world = createWorld(30, 30)
    fill(world, 10, 20, 20, 30, Cell.Fire, 60)
    expect(settle(world)).toBeLessThan(200)
    expect(count(world, Cell.Fire)).toBe(0)
  })

  it("turns water to steam, and the steam comes back as rain", () => {
    const world = createWorld(30, 60)
    fill(world, 0, 58, 30, 60, Cell.Water)
    fill(world, 0, 50, 30, 58, Cell.Fire, 60)
    run(world, 60)
    expect(world.seen & Seen.Steam).toBeTruthy()
    expect(count(world, Cell.Steam)).toBeGreaterThan(5)
    run(world, 1500)
    expect(world.seen & Seen.Rain).toBeTruthy()
    expect(count(world, Cell.Steam)).toBe(0)
    expect(count(world, Cell.Water)).toBeGreaterThan(0)
  })

  it("makes glass of dry sand, and dries damp sand first", () => {
    const heatSand = (damp: number, steps: number) => {
      const world = createWorld(20, 20)
      fill(world, 0, 15, 20, 20, Cell.Sand, damp)
      for (let n = 0; n < steps; n++) {
        pour(world, "fire", 10, 13, 10, 13, 3)
        step(world)
      }
      return world
    }
    expect(count(heatSand(0, 120), Cell.Glass)).toBeGreaterThan(0)
    expect(count(heatSand(4, 12), Cell.Glass)).toBe(0)
  })

  it("pops seeds", () => {
    const world = createWorld(30, 40)
    fill(world, 10, 38, 20, 40, Cell.Seed)
    for (let n = 0; n < 60; n++) {
      pour(world, "fire", 15, 36, 15, 36, 4)
      step(world)
    }
    expect(world.seen & Seen.Popcorn).toBeTruthy()
  })

  it("spreads through a tree and leaves nothing burning", () => {
    const world = createWorld(60, 60)
    fill(world, 10, 20, 50, 40, Cell.Leaf)
    put(world, 30, 40, Cell.Fire, 60)
    settle(world, 6000)
    expect(world.seen & Seen.Bonfire).toBeTruthy()
    expect(count(world, Cell.Leaf)).toBeLessThan(200)
    expect(count(world, Cell.Fire)).toBe(0)
  })
})

describe("the box", () => {
  it("does the same thing twice from the same seed", () => {
    const play = () => {
      const world = createWorld(50, 50, 42)
      const tools = ["stone", "sand", "water", "seed", "fire", "rubber"] as const
      tools.forEach((tool, n) => {
        for (let s = 0; s < 40; s++) {
          pour(world, tool, 5 + n * 7, 5, 9 + n * 7, 12, 3)
          step(world)
        }
      })
      return Array.from(run(world, 500).kind)
    }
    expect(play()).toEqual(play())
  })

  it("wakes the grains above when what held them is rubbed out", () => {
    const world = createWorld(64, 64)
    fill(world, 0, 32, 64, 33, Cell.Stone)
    fill(world, 0, 20, 64, 32, Cell.Sand)
    fill(world, 0, 10, 64, 20, Cell.Water)
    settle(world)
    pour(world, "rubber", 0, 32, 63, 32, 2)
    settle(world)
    expect(heightAt(world, 30, Cell.Stone)).toBe(0)
    for (let x = 0; x < 64; x++) expect(at(world, x, 63)).toBe(Cell.Sand)
  })

  it("draws an unbroken stone line however fast the finger moves", () => {
    const world = createWorld(100, 60)
    pour(world, "stone", 2, 5, 97, 50, 1.5)
    const falling = 200
    for (let n = 0; n < falling; n++) {
      if (n < 40) pour(world, "sand", 50, 3, 50, 3, 2)
      step(world)
    }
    settle(world)
    for (let x = 0; x < 40; x++) expect(at(world, x, 59)).not.toBe(Cell.Sand)
  })

  it("empties completely when the floor opens, stone and all", () => {
    const world = createWorld(60, 90)
    fill(world, 0, 40, 60, 90, Cell.Sand)
    fill(world, 10, 30, 30, 40, Cell.Stone)
    openFloor(world)
    const steps = settle(world)
    expect(steps).toBeLessThan(150)
    expect(world.kind.every((k) => k === Cell.Empty)).toBe(true)
  })

  it("keeps the scene on the floor and in the middle when the screen turns", () => {
    const world = createWorld(40, 80)
    fill(world, 15, 70, 25, 80, Cell.Stone)
    const wide = resizeWorld(world, 90, 50)
    expect(count(wide, Cell.Stone)).toBe(100)
    expect(at(wide, 45, 49)).toBe(Cell.Stone)
    const back = resizeWorld(wide, 40, 80)
    expect(Array.from(back.kind)).toEqual(Array.from(world.kind))
  })

  it("never puts anything outside its walls", () => {
    const world = createWorld(17, 23, 9)
    pour(world, "sand", -5, -5, 40, 40, 4)
    pour(world, "water", 40, 0, -10, 30, 4)
    run(world, 200)
    expect(world.kind.length).toBe(17 * 23)
  })
})
