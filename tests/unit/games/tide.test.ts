import { describe, expect, it } from "vitest"
import { HIGH_WATER, KINDS, LANES, LOW_WATER, MAX_SAND, STEP, UPGRADES, WALL, pearlsNeeded, type Kind } from "@/games/tide/rules"
import { aim, choose, multiplier, newGame, startWave, step, undertow, type Creature, type Game } from "@/games/tide/sim"
import { seeded } from "@/lib/random"
import { lowWater, stepWater, tideTimes } from "@/games/tide/water"
import { buildWave, isWhaleWave } from "@/games/tide/waves"

function run(g: Game, seconds: number, each?: (g: Game) => void) {
  for (let t = 0; t < seconds; t += STEP) {
    each?.(g)
    step(g, STEP)
  }
}

/** A wave with nothing in it but what the test puts there. The far arrival keeps it from ending. */
function quietWave(): Game {
  const g = newGame(1)
  startWave(g)
  g.arrivals = [{ at: 1e9, kind: "fold", lane: 0, y: 0 }]
  g.reload = 1e9
  g.events = []
  return g
}

function put(g: Game, kind: Kind, lane: number, y: number): Creature {
  const c = { id: g.nextId++, kind, lane, x: lane, y, hp: KINDS[kind].hp, maxHp: KINDS[kind].hp, stranded: false, sinceHit: 9, sidleIn: 1e9 }
  g.creatures.push(c)
  return c
}

const holdWater = (g: Game, line: number) => {
  g.water = { ...lowWater(), length: 1e9, from: line, to: line, line }
}

const types = (g: Game) => g.events.map((e) => e.type)

/** A plain player: goes to whatever is nearest the castles, a few times a second. */
function follow(g: Game) {
  const front = [...g.creatures].sort((a, b) => b.y - a.y)[0]
  if (front && Math.round(g.time / STEP) % 40 === 0) aim(g, front.lane)
}

describe("the tide", () => {
  it("goes in and out in order, without ever jumping", () => {
    const water = lowWater()
    const seen: string[] = []
    let last = water.line
    let top = 0
    for (let t = 0; t < 12; t += STEP) {
      const entered = stepWater(water, tideTimes(1, 0), STEP)
      if (entered) seen.push(entered)
      expect(Math.abs(water.line - last)).toBeLessThan(1)
      last = water.line
      top = Math.max(top, water.line)
    }
    expect(seen.slice(0, 5)).toEqual(["flood", "high", "ebb", "low", "flood"])
    expect(top).toBeCloseTo(HIGH_WATER, 1)
    expect(HIGH_WATER).toBeGreaterThan(WALL)
  })

  it("comes quicker with every wave, but never too quick to read, and slack water buys time on the sand", () => {
    const flood = (wave: number) => tideTimes(wave, 0).flood
    expect(flood(1)).toBeCloseTo(4.6)
    for (let wave = 1; wave < 10; wave++) expect(flood(wave + 1)).toBeLessThan(flood(wave))
    expect(flood(50)).toBeGreaterThan(3)
    expect(flood(500)).toBe(flood(50))
    expect(tideTimes(4, 1.5)).toEqual({ ...tideTimes(4, 0), low: tideTimes(4, 0).low + 1.5 })
    expect(tideTimes(4, 0).low).toBeLessThan(tideTimes(1, 0).low)
  })

  it("carries a creature in faster than it can swim, and strands it on the way out", () => {
    const g = quietWave()
    const fish = put(g, "fold", 1, 8)
    run(g, 5.4)
    expect(fish.y - 8).toBeGreaterThan(KINDS.fold.swim * 5.4 * 1.8)
    run(g, 3)
    expect(fish.stranded).toBe(true)
    const y = fish.y
    run(g, 0.3)
    expect(fish.y).toBe(y)
    expect(types(g)).toContain("strand")
  })
})

describe("creatures", () => {
  it("score double on the sand, and leave twice the pearls", () => {
    const pop = (line: number) => {
      const g = quietWave()
      holdWater(g, line)
      put(g, "fold", 2, 60).hp = 1
      g.pearls = 0
      g.reload = 0
      run(g, 0.6)
      return [g.score, g.pearls]
    }
    const [wet, wetPearls] = pop(90)
    const [dry, dryPearls] = pop(40)
    expect(wet).toBe(KINDS.fold.points)
    expect(dry).toBe(wet * 2)
    expect(dryPearls).toBe(wetPearls * 2)
  })

  it("a turtle shrugs pebbles off in the water, and doesn't on the sand", () => {
    const hit = (line: number) => {
      const g = quietWave()
      holdWater(g, line)
      const turtle = put(g, "turtle", 2, 60)
      g.reload = 0
      run(g, 0.6)
      return turtle.hp
    }
    expect(hit(90)).toBe(KINDS.turtle.hp)
    expect(hit(40)).toBeLessThan(KINDS.turtle.hp)
  })

  it("a puffer's burst reaches next door, even through a shell", () => {
    const g = quietWave()
    holdWater(g, 90)
    put(g, "puffer", 2, 60).hp = 1
    const turtle = put(g, "turtle", 3, 60)
    const far = put(g, "turtle", 0, 60)
    g.reload = 0
    run(g, 0.6)
    expect(types(g)).toContain("burst")
    expect(turtle.hp).toBeLessThan(KINDS.turtle.hp)
    expect(far.hp).toBe(KINDS.turtle.hp)
  })

  it("only a crab walks on dry sand", () => {
    const g = quietWave()
    holdWater(g, 40)
    const crab = put(g, "crab", 1, 60)
    const dart = put(g, "dart", 3, 60)
    run(g, 1)
    expect(crab.y).toBeGreaterThan(64)
    expect(dart.y).toBe(60)
  })
})

describe("sidling", () => {
  it.each([["crab", 0], ["whale", 1]] as const)("a %s changes lane now and then, and never hangs off the beach", (kind, edge) => {
    const g = quietWave()
    holdWater(g, 90)
    const c = put(g, kind, 2, 30)
    c.sidleIn = 0
    const seen = new Set<number>()
    run(g, 120, () => {
      c.y = 30
      seen.add(c.lane)
      expect(Math.abs(c.x - c.lane)).toBeLessThanOrEqual(1)
    })
    const allowed = Array.from({ length: LANES }, (_, i) => i).slice(edge, LANES - edge)
    expect([...seen].sort()).toEqual(allowed)
  })

  it("a dart keeps to its lane", () => {
    const g = quietWave()
    holdWater(g, 90)
    const dart = put(g, "dart", 2, 30)
    dart.sidleIn = 0
    run(g, 3, () => (dart.y = 30))
    expect(dart.lane).toBe(2)
  })
})

describe("pebbles", () => {
  /** The lanes pebbles left from, throw by throw. */
  const throws = (fan: number, lane: number) => {
    const g = quietWave()
    g.levels.fan = fan
    aim(g, lane)
    g.x = lane
    const lanes: number[][] = []
    for (let i = 0; i < 6; i++) {
      g.reload = 0
      g.pebbles = []
      step(g, STEP)
      lanes.push(g.pebbles.map((p) => p.x).sort())
    }
    return lanes
  }

  it("fly in one lane, until side pockets send every third one next door too", () => {
    expect(throws(0, 2)).toEqual([[2], [2], [2], [2], [2], [2]])
    expect(throws(1, 2)).toEqual([[2], [2], [1, 2, 3], [2], [2], [1, 2, 3]])
  })

  it("never leave the beach", () => {
    expect(throws(2, 0)[2]).toEqual([0, 1])
    expect(throws(2, LANES - 1)[2]).toEqual([LANES - 2, LANES - 1])
  })

  it("hurt a whale twice as much once it's stranded", () => {
    const hurt = (line: number) => {
      const g = quietWave()
      holdWater(g, line)
      const whale = put(g, "whale", 2, 60)
      g.reload = 0
      run(g, 0.6, () => (g.reload = g.throws ? 1e9 : g.reload))
      return KINDS.whale.hp - whale.hp
    }
    expect(hurt(90)).toBeGreaterThan(0)
    expect(hurt(40)).toBe(hurt(90) * 2)
  })
})

describe("the shore", () => {
  it("loses a layer to each bite, and the round when a bare lane is reached", () => {
    const g = quietWave()
    holdWater(g, HIGH_WATER)
    for (let i = 1; i <= MAX_SAND; i++) {
      put(g, "fold", 4, WALL - 0.01)
      run(g, 0.1)
      expect(g.sand[4]).toBe(MAX_SAND - i)
      expect(g.status).toBe("play")
    }
    put(g, "fold", 4, WALL - 0.01)
    run(g, 0.1)
    expect(g.status).toBe("over")
    expect(types(g)).toContain("breach")
  })

  it("undertow costs every pearl and drags the sea out from full height", () => {
    const g = quietWave()
    g.water = { ...lowWater(), phase: "high", length: 9, from: HIGH_WATER, to: HIGH_WATER, line: HIGH_WATER }
    const fish = put(g, "fold", 2, 80)
    expect(undertow(g)).toBe(false)
    g.pearls = pearlsNeeded(g.levels)
    expect(undertow(g)).toBe(true)
    expect(g.pearls).toBe(0)
    run(g, 0.7)
    expect(g.water.line).toBeCloseTo(LOW_WATER, 0)
    expect(fish.stranded).toBe(true)
  })
})

describe("waves", () => {
  it("brings the whale every fifth, and never two in a row in one lane", () => {
    for (let wave = 1; wave <= 30; wave++) {
      const list = buildWave(wave, seeded(wave))
      expect(list.some((a) => a.kind === "whale")).toBe(isWhaleWave(wave))
      expect(list.every((a) => a.lane >= 0 && a.lane < LANES)).toBe(true)
      const small = list.filter((a) => a.kind !== "whale")
      small.slice(1).forEach((a, i) => expect(a.lane).not.toBe(small[i].lane))
      list.slice(1).forEach((a, i) => expect(a.at).toBeGreaterThanOrEqual(list[i].at))
    }
  })

  it("offers three different cards after each one, and a rebuild when a lane is bare", () => {
    for (let seed = 1; seed < 40; seed++) {
      const g = newGame(seed)
      startWave(g)
      g.arrivals = []
      g.sand[seed % LANES] = 0
      // Even with every upgrade bought there must be something to pick.
      if (seed % 2) for (const id of Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]) g.levels[id] = UPGRADES[id].max < 9 ? UPGRADES[id].max : 0
      run(g, 1.5)
      expect(g.status).toBe("cards")
      expect(g.offer).toContain("sand")
      expect(new Set(g.offer).size).toBe(g.offer.length)
      expect(g.offer.length).toBe(seed % 2 ? 2 : 3)
      expect(choose(g, "sand")).toBe(true)
      expect(g.sand[seed % LANES]).toBe(1)
      expect(g.wave).toBe(2)
      expect(g.status).toBe("play")
    }
  })
})

describe("a round", () => {
  it("plays out the same way twice from the same seed", () => {
    const play = () => {
      const g = newGame(77)
      startWave(g)
      run(g, 40, (g) => {
        g.events = []
        follow(g)
        if (g.status === "cards") choose(g, g.offer[0])
      })
      return JSON.stringify(g)
    }
    expect(play()).toBe(play())
  })

  it("is lost in under a minute by doing nothing, and gets past wave 3 by simply following the front", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const idle = newGame(seed)
      startWave(idle)
      run(idle, 60, (g) => (g.events = []))
      expect(idle.status).toBe("over")

      const g = newGame(seed)
      startWave(g)
      run(g, 100, (g) => {
        g.events = []
        follow(g)
        if (g.status === "cards") choose(g, g.offer[0])
      })
      expect(g.wave).toBeGreaterThan(3)
    }
  })

  it("chains climb to a limit and end when the popping stops", () => {
    expect([1, 3, 4, 8, 16, 99].map(multiplier)).toEqual([1, 1, 2, 3, 5, 5])
    const g = quietWave()
    holdWater(g, 90)
    put(g, "fold", 2, 60).hp = 1
    g.reload = 0
    run(g, 0.6)
    expect(g.chain).toBe(1)
    run(g, 2)
    expect(g.chain).toBe(0)
  })
})
