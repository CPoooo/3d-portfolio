import { describe, expect, it } from "vitest"
import { GOOD, botInput } from "@/games/racer/bot"
import { medalFor } from "@/games/racer/saves"
import {
  BOOST_SPEED, CRUMPLE, DT, GOLD_FROM, GOLD_TO, type Input, LAPS, type Race, type RaceEvent, TOP_SPEED, createRace, foldAt, inWater, step,
} from "@/games/racer/sim"
import { EDGE, SPECS, type Track, buildTrack } from "@/games/racer/tracks"
import { seeded } from "@/lib/random"

const tracks = SPECS.map(buildTrack)
const [clover, , driftwood] = tracks
const NONE: Input = { steer: 0, drift: false }

/** Drives until `until` says stop, and returns everything that happened. */
function drive(race: Race, input: (r: Race) => Input, until: (r: Race) => boolean, limit = 180) {
  const events: RaceEvent[] = []
  for (let k = 0; k < limit / DT && !until(race); k++) {
    step(race, input(race))
    events.push(...race.events)
  }
  return events
}
const done = (r: Race) => r.phase === "done"
const seconds = (s: number) => {
  let left = Math.round(s / DT)
  return () => left-- <= 0
}
/** One endless right-hand bend, so nothing but the drift decides what happens. */
const bowl = buildTrack({
  ...SPECS[0],
  points: Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 2 * Math.PI) * 14, Math.sin((i / 12) * 2 * Math.PI) * 14] as const),
})
const steady = (r: Race) => botInput(r, { ...GOOD, drifts: false }).steer
const hold = (race: Race, time: number) => drive(race, (r) => ({ steer: r.kart.drift ? steady(r) - 0.9 : 1, drift: true }), seconds(time))
function rolling() {
  const race = createRace(bowl)
  drive(race, (r) => ({ steer: steady(r), drift: false }), (r) => r.clock > 2)
  return race
}

describe("the fold", () => {
  it("is crisp only inside the gold window", () => {
    expect(foldAt(GOLD_FROM - 0.01)).toBe("soft")
    expect(foldAt((GOLD_FROM + GOLD_TO) / 2)).toBe("crisp")
    expect(foldAt(GOLD_TO + 0.01)).toBe("soft")
    expect(foldAt(CRUMPLE)).toBe("crumpled")
  })

  it("fires the kart forward when you let go on gold", () => {
    const race = rolling()
    hold(race, (GOLD_FROM + GOLD_TO) / 2)
    expect(race.kart.drift).toBe(1)
    const events = drive(race, () => NONE, seconds(0.4))
    expect(events).toContainEqual({ type: "fold", fold: "crisp", streak: 1 })
    expect(race.kart.speed).toBeGreaterThan(TOP_SPEED + 1)
    expect(race.kart.speed).toBeLessThanOrEqual(BOOST_SPEED)
  })

  it("crumples when it's held too long, and needs letting go before the next one", () => {
    const race = rolling()
    const events = hold(race, CRUMPLE + 0.5)
    expect(events.filter((e) => e.type === "drift")).toHaveLength(1)
    expect(events).toContainEqual({ type: "fold", fold: "crumpled", streak: 0 })
    expect(race.kart.drift).toBe(0)
    expect(race.kart.boost).toBe(0)
  })
})

describe("the race", () => {
  it.each(tracks.map((t) => [t.name, t] as const))("%s: a kart nobody steers still gets round, on the track, facing forwards", (_, track) => {
    const race = createRace(track)
    drive(race, () => NONE, (r) => {
      expect(Math.abs(r.kart.side)).toBeLessThanOrEqual(EDGE + 0.01)
      return r.laps.length === 1
    })
    expect(race.laps).toHaveLength(1)
  })

  it.each(tracks.map((t) => [t.name, t] as const))("%s: full lock, held for a minute, can't leave the track or cheat a lap", (_, track) => {
    for (const steer of [-1, 1]) {
      const race = createRace(track)
      drive(race, () => ({ steer, drift: false }), (r) => {
        expect(Math.abs(r.kart.side)).toBeLessThanOrEqual(EDGE + 0.01)
        return done(r)
      }, 60)
      for (const lap of race.laps) expect(lap).toBeGreaterThan(track.medals.gold)
    }
  })

  it("counts three laps whose times add up to the whole race", () => {
    const race = createRace(clover)
    const events = drive(race, (r) => botInput(r), done)
    expect(race.laps).toHaveLength(LAPS)
    const finish = events.find((e) => e.type === "finish")
    expect(finish?.type === "finish" && finish.time).toBeCloseTo(race.laps.reduce((a, b) => a + b, 0), 6)
  })

  it("is the same race every time for the same inputs", () => {
    const run = () => {
      const race = createRace(driftwood)
      drive(race, (r) => botInput(r), done)
      return race.laps
    }
    expect(run()).toEqual(run())
  })

  it("counts down three, two, one, go, and nobody moves before it", () => {
    const race = createRace(clover)
    const { x, y } = race.kart
    const events = drive(race, () => ({ steer: 1, drift: true }), (r) => r.phase === "racing")
    expect(events).toEqual([{ type: "tick", left: 2 }, { type: "tick", left: 1 }, { type: "go" }])
    expect([race.kart.x, race.kart.y]).toEqual([x, y])
  })

  it("lets go of speed at the wall, and turns the kart back along the road", () => {
    const race = rolling()
    const fast = race.kart.speed
    // Straight on, on an endless bend, ends at the outside wall.
    const events = drive(race, () => ({ steer: -1, drift: false }), seconds(2))
    const wall = events.filter((e) => e.type === "wall")
    expect(wall.length).toBeGreaterThan(0)
    expect(race.kart.speed).toBeLessThan(fast)
    expect(race.kart.speed).toBeGreaterThan(0)
    const along = race.travelled
    drive(race, (r) => ({ steer: steady(r), drift: false }), seconds(1))
    expect(race.travelled).toBeGreaterThan(along + 5)
  })

  it("wades slowly through the water when it was too slow to jump", () => {
    const race = createRace(driftwood)
    let slowest = Infinity
    const events = drive(race, (r) => botInput(r), (r) => {
      // Held back until the ramp is behind it, then left to pick up what speed it can.
      if (!inWater(driftwood, r.kart.along) && !r.laps.length) r.kart.speed = Math.min(r.kart.speed, 7)
      if (inWater(driftwood, r.kart.along)) {
        expect(r.kart.offRoad).toBe(true)
        slowest = Math.min(slowest, r.kart.speed)
      }
      return r.laps.length === 1
    })
    expect(events.filter((e) => e.type === "jump")).toEqual([])
    expect(slowest).toBeLessThan(TOP_SPEED * 0.75)
  })

  it("clears the water at full speed", () => {
    const race = createRace(driftwood)
    let wet = false
    const events = drive(race, (r) => botInput(r), (r) => {
      wet ||= r.kart.z === 0 && r.laps.length > 0 && inWater(driftwood, r.kart.along)
      return done(r)
    })
    expect(events.filter((e) => e.type === "jump").length).toBeGreaterThanOrEqual(LAPS)
    expect(wet).toBe(false)
  })
})

describe("help from the road", () => {
  /** How much of a race an unsteady thumb spends off the road: it reacts a quarter of a second late and wobbles. */
  const roughness = (track: Track) => {
    const race = createRace(track)
    const late: Input[] = []
    let [off, all, wobble] = [0, 0, 0]
    const rnd = seeded(3)
    drive(race, (r) => {
      wobble += ((rnd() - 0.5) * 2 - wobble) * 0.12
      const input = botInput(r, { ...GOOD, hold: 0.47 })
      late.push({ ...input, steer: input.steer + wobble })
      return late.length > 15 ? late.shift()! : NONE
    }, (r) => {
      if (r.phase === "racing") all++
      if (r.kart.offRoad) off++
      return done(r)
    })
    expect(done(race)).toBe(true)
    return off / all
  }

  it.each(tracks.map((t) => [t.name, t] as const))("%s: a beginner's drifts stay mostly on the road", (_, track) => {
    // Without the help this is about a fifth of the race. Part of Driftwood Bay is the water itself.
    expect(roughness(track)).toBeLessThan(0.12)
  })

  it("never drives for you: holding full lock still ends in the edge", () => {
    const race = rolling()
    const events = drive(race, () => ({ steer: -1, drift: false }), seconds(2))
    expect(events.some((e) => e.type === "wall")).toBe(true)
  })
})

describe("medals", () => {
  it.each(tracks.map((t) => [t.name, t] as const))("%s: gold can be won, and drifting well is what wins it", (_, track) => {
    const best = (style: typeof GOOD) => {
      const race = createRace(track)
      drive(race, (r) => botInput(r, style), done)
      return Math.min(...race.laps)
    }
    expect(medalFor(track, best(GOOD))).toBe("gold")
    const steering = best({ ...GOOD, drifts: false })
    expect(medalFor(track, steering)).not.toBe("gold")
    expect(medalFor(track, steering)).not.toBeNull()
  })
})
