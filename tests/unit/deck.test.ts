import { describe, expect, it } from "vitest"

import { angleDelta, type Vec2 } from "@/lib/walk"
import { deckGeometry, foldDeck } from "@/components/world/deck/deck-card"
import { CANOPY, deckShape, FLOOR, footing, HINGE, onFloor, pleated, room, shadeHides, STATIONS, stationNear, stepOnDeck, THINGS, TILLER, toDeck, toWorld, WING, wingReach } from "@/components/world/deck/deck"
import { cast, dip, draw, enterCatch, FISH, newFishing, pull, readBook, stepFishing, TIMES } from "@/components/world/deck/fishing"
import { GLASS, glassFov, glassShare, sweep, turnGlass } from "@/components/world/deck/spyglass"
import { BARS, compose, timeOf, TUNE_SECONDS } from "@/components/world/deck/tune"

const free = (p: Vec2) => onFloor(p) && THINGS.every((t) => Math.hypot(p[0] - t.at[0], p[1] - t.at[1]) >= t.radius - 1e-6)

describe("walking on the deck", () => {
  it("lets you stand at the tiller and in front of everything there is to use", () => {
    expect(free(TILLER)).toBe(true)
    for (const s of STATIONS) {
      expect(free(s.stand), s.id).toBe(true)
      expect(stationNear(s.stand)?.id).toBe(s.id)
    }
  })

  it("never lets anyone over the edge or into the furniture, whichever way they push", () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let p: Vec2 = [...TILLER]
    let dir = 0
    for (let i = 0; i < 20000; i++) {
      if (i % 40 === 0) dir = random() * Math.PI * 2
      p = stepOnDeck(p, [Math.sin(dir) * 0.06, Math.cos(dir) * 0.06], THINGS)
      expect(free(p)).toBe(true)
    }
  })

  it("reaches every station on foot from every other", () => {
    // Flood the floor in small squares.
    const size = 0.1
    const at = (k: string) => k.split(",").map((n) => +n * size) as Vec2
    const seen = new Set(["0,-12"])
    const queue = [...seen]
    for (let k = queue.pop(); k; k = queue.pop()) {
      const [i, j] = k.split(",").map(Number)
      for (const q of [`${i + 1},${j}`, `${i - 1},${j}`, `${i},${j + 1}`, `${i},${j - 1}`]) {
        if (seen.has(q) || !free(at(q))) continue
        seen.add(q)
        queue.push(q)
      }
    }
    const nearest = (to: Vec2) => Math.min(...[...seen].map(at).map(([x, z]) => Math.hypot(x - to[0], z - to[1])))
    for (const s of STATIONS) expect(nearest(s.stand), s.id).toBeLessThan(0.15)
    // The step at the stern as well.
    expect(nearest([0, -3.4])).toBeLessThan(0.15)
  })

  it("slides along the edge instead of sticking to it", () => {
    let p: Vec2 = [2.2, -0.45]
    for (let i = 0; i < 60; i++) p = stepOnDeck(p, [0.04, 0.012], [])
    expect(p[0]).toBeGreaterThan(2.6)
    expect(p[1]).toBeGreaterThan(-0.4)
  })

  it("turns with the boat and back", () => {
    const boat = { x: 40, z: -12, heading: 2.2 }
    const [x, z] = toDeck(toWorld([1.2, -0.7], boat), boat)
    expect(x).toBeCloseTo(1.2)
    expect(z).toBeCloseTo(-0.7)
    // The bow points along the heading, as the boat's own does.
    expect(toWorld([0, 1], { x: 0, z: 0, heading: 0.5 })[0]).toBeCloseTo(Math.sin(0.5))
  })
})

describe("folding", () => {
  it("lies flat when open, and stands against the hull when packed", () => {
    const reach = wingReach(0)
    const [x, y] = pleated(reach, reach, 0, 1)
    expect(x).toBeCloseTo(HINGE + reach)
    expect(y).toBeCloseTo(FLOOR - 0.06)
    for (let i = 0; i <= 20; i++) {
      const [px, py] = pleated((reach * i) / 20, reach, 0.05, 0)
      expect(px).toBeLessThan(HINGE + 0.25)
      expect(py).toBeLessThan(FLOOR + 0.62)
    }
  })

  it("opens like paper: it never stretches and never dips into the sea", () => {
    const reach = wingReach(0.4)
    for (let k = 0; k <= 1; k += 0.05) {
      let last = pleated(0, reach, 0, k)
      let long = 0
      for (let i = 1; i <= 80; i++) {
        const p = pleated((reach * i) / 80, reach, 0, k)
        long += Math.hypot(p[0] - last[0], p[1] - last[1])
        expect(p[1]).toBeGreaterThan(0.2)
        last = p
      }
      expect(long).toBeCloseTo(reach, 1)
    }
  })

  it("moves every piece from the boat to the deck without losing a point", () => {
    const g = deckGeometry()
    const rest = Float32Array.from(g.attributes.position.array)
    for (const k of [0, 0.3, 0.6, 0.9, 1]) {
      foldDeck(g, rest, k)
      expect([...g.attributes.position.array].every(Number.isFinite)).toBe(true)
    }
    // All the way open, only the hull's sides have moved: down to the floor.
    const pieces = g.userData.pieces as { name: string; from: number; to: number }[]
    for (const { name, from, to } of pieces) {
      for (let i = from; i < to; i++) {
        if (name === "hull") expect(g.attributes.position.getY(i)).toBeLessThan(FLOOR)
        else if (name !== "flap") for (let j = 0; j < 3; j++) expect(g.attributes.position.array[i * 3 + j]).toBeCloseTo(rest[i * 3 + j], 1)
      }
    }
  })

  it("hands the paper plane a sheet of its own size", () => {
    expect(deckShape(0.4, 1)[0]).toBeGreaterThan(3)
    expect(deckShape(0, 0)[2]).toBeCloseTo(WING.aft)
  })

  it("carries the explorer from the tiller to where they stand", () => {
    expect(footing([2, 0.2], 0)).toEqual([TILLER[0], expect.any(Number), TILLER[1]])
    const [x, y, z] = footing([2, 0.2], 1)
    expect([x, y]).toEqual([2, FLOOR])
    expect(z).toBeCloseTo(0.2)
  })

  it("rolls the shade away only when it hides the explorer", () => {
    expect(shadeHides([0, -1], [0, 9, -9])).toBe(false)
    expect(shadeHides([0, 0], [0, 12, -3])).toBe(true)
    expect(shadeHides([0, 0], [0, CANOPY.up - 1, -9])).toBe(false)
  })

  it("has room for a pair of feet everywhere between bow and stern", () => {
    for (let z = -3.4; z <= 2.8; z += 0.1) expect(room(z)).toBeGreaterThan(0)
    expect(room(-3.8)).toBeLessThan(0)
    expect(room(3.4)).toBeLessThan(0.1)
  })
})

describe("fishing", () => {
  const always = (r: number) => () => r
  const until = (f: ReturnType<typeof newFishing>, phase: string) => {
    for (let i = 0; i < 2000 && f.phase !== phase; i++) stepFishing(f, 1 / 60)
    return f.phase
  }

  it("lands a fish when you pull on the bite", () => {
    const f = newFishing()
    pull(f, always(0.5))
    expect(until(f, "bite")).toBe("bite")
    expect(dip(f)).toBe(1)
    pull(f, always(0.5))
    let landed = null
    for (let i = 0; i < 200 && !landed; i++) landed = stepFishing(f, 1 / 60)
    expect(landed).toEqual(f.caught)
    expect(f.phase).toBe("landed")
  })

  it("says so when you pull too soon or too late", () => {
    const f = newFishing()
    cast(f, always(0.9))
    until(f, "wait")
    pull(f, always(0.5))
    expect([f.phase, f.why]).toEqual(["lost", "early"])
    cast(f, always(0.1))
    until(f, "lost")
    expect(f.why).toBe("late")
  })

  it("gives a thumb a fair chance", () => {
    expect(TIMES.window).toBeGreaterThanOrEqual(1)
    // Nibbles never pass for a bite.
    for (let i = 0; i < 50; i++) {
      const f = newFishing()
      cast(f, () => (i % 10) / 10)
      until(f, "wait")
      while (f.phase === "wait") {
        if (f.t < f.bite - 0.02) expect(dip(f)).toBeLessThan(0.4)
        stepFishing(f, 1 / 60)
      }
    }
  })

  it("can land every kind, inside its own sizes", () => {
    const got = new Set<string>()
    for (let i = 0; i < 400; i++) {
      let n = 0
      const c = draw(() => (n++ ? (i % 7) / 7 : i / 400))
      got.add(c.fish.id)
      expect(c.cm).toBeGreaterThanOrEqual(c.fish.size[0])
      expect(c.cm).toBeLessThanOrEqual(c.fish.size[1])
    }
    expect(got.size).toBe(FISH.length)
  })

  it("keeps the biggest of each kind, and shrugs at a spoiled book", () => {
    const book = {}
    expect(enterCatch(book, { fish: FISH[0], cm: 30 })).toBe(true)
    expect(enterCatch(book, { fish: FISH[0], cm: 20 })).toBe(false)
    expect(book).toEqual({ carp: 30 })
    expect(readBook({ carp: 30, eel: "long", dragon: 9, bass: -1 })).toEqual({ carp: 30 })
    expect(readBook("nonsense")).toEqual({})
  })
})

describe("the music box", () => {
  it("plays the same tune from the same seed, and another from another", () => {
    expect(compose(4)).toEqual(compose(4))
    expect(compose(4)).not.toEqual(compose(5))
  })
  it("stays in its scale, in time and inside its length", () => {
    const steps = new Set([0, 2, 4, 5, 7, 9, 11])
    for (const n of compose(11)) {
      const semi = Math.round(12 * Math.log2(n.hz / 392))
      expect(steps.has(((semi % 12) + 12) % 12)).toBe(true)
      expect(n.at).toBeLessThan(TUNE_SECONDS)
      expect(n.loud).toBeLessThan(0.7)
    }
  })
  it("runs down at the end", () => {
    const bar = (i: number) => timeOf(i * 3 + 3) - timeOf(i * 3)
    expect(bar(5)).toBeCloseTo(bar(0))
    expect(bar(BARS - 1)).toBeGreaterThan(bar(0) * 1.5)
  })
})

describe("the spyglass", () => {
  it("shows the same circle of the world on every screen", () => {
    for (const [w, h] of [[390, 844], [844, 390], [1440, 900]]) {
      const fov = (glassFov(w, h) * Math.PI) / 180
      // The angle at the edge of the round.
      const edge = Math.atan((Math.tan(fov / 2) * Math.min(w, h) * glassShare(w, h)) / h)
      expect(edge).toBeCloseTo(GLASS.half)
    }
  })
  it("knows what it is on and what comes next each way", () => {
    const marks = [
      { id: "ahead", at: [0, 100] as Vec2 },
      { id: "left", at: [100, 0] as Vec2 },
      { id: "right", at: [-100, 0] as Vec2 },
    ]
    expect(sweep([0, 0], 0, marks)).toEqual({ on: "ahead", left: "left", right: "right" })
    expect(sweep([0, 0], 0.6, marks)).toEqual({ on: null, left: "left", right: "ahead" })
  })
  it("stops at the water and well short of straight up", () => {
    expect(turnGlass({ yaw: 0, pitch: 0 }, 1, -3)).toEqual({ yaw: 1, pitch: GLASS.down })
    expect(turnGlass({ yaw: 0, pitch: 0 }, 0, 3).pitch).toBe(GLASS.up)
    expect(Math.abs(angleDelta(0, 0))).toBe(0)
  })
})
