import { describe, expect, it } from "vitest"

import { hits, layCourse, pineHalfAt, RUNWAY, steepness, type Pine } from "@/games/flyer/course"
import { ribbonTrip, RIBBON, signAt, stageFor } from "@/games/flyer/draw"
import { FIELD, fly, LEVEL_LENGTH, levelAt, newBody, speedAt, STEP, TOP_LEVEL, type Wind } from "@/games/flyer/flight"
import { MAX_SHEETS, metres, newRun, press, SOFT_START, STARS_PER_SHEET, stepRun, type Run } from "@/games/flyer/game"

/** The paper glider: its flight, its course and its rules, with no browser. */

const seconds = (s: number) => Math.round(s / STEP)

function glide(held: boolean, time: number, wind: Wind | null = null, y = 6) {
  const b = { ...newBody(), y }
  for (let i = 0; i < seconds(time); i++) fly(b, held, wind)
  return b
}

/** Fly the course's own line by pressing exactly when its pathfinder did. */
function followLine(seed: number, distance: number) {
  const presses = new Set<number>()
  layCourse(seed, (step) => presses.add(step)).layTo(distance + 10)
  const run = newRun(seed)
  for (let i = 0; run.body.x < distance && !run.over; i++) {
    if (presses.has(i)) press(run, !run.held)
    stepRun(run)
  }
  return run
}

/** Fly level: press whenever the glider is above a height. */
function flyLevel(run: Run, height: number, steps: number) {
  for (let i = 0; i < steps && !run.over; i++) {
    press(run, run.body.y + run.body.vy * 0.2 > height)
    stepRun(run)
  }
}

describe("flight", () => {
  it("climbs with open wings and dives with folded ones", () => {
    expect(glide(false, 0.6).y).toBeGreaterThan(7)
    expect(glide(true, 0.6).y).toBeLessThan(4)
  })

  it("swoops harder out of a long dive than a short one", () => {
    const climbAfter = (dive: number) => {
      const b = { ...newBody(), y: 9 }
      for (let i = 0; i < seconds(dive); i++) fly(b, true, null)
      let best = 0
      for (let i = 0; i < seconds(0.8); i++) {
        fly(b, false, null)
        best = Math.max(best, b.vy)
      }
      return best
    }
    expect(climbAfter(0.5)).toBeGreaterThan(climbAfter(0.12) + 0.5)
  })

  it("lets the wind move open wings and leaves folded ones alone", () => {
    expect(glide(false, 0.6, "rise").y).toBeGreaterThan(glide(false, 0.6).y + 0.8)
    expect(glide(false, 0.6, "sink").y).toBeLessThan(6)
    expect(glide(false, 1, "tail").x).toBeGreaterThan(glide(false, 1).x * 1.2)
    const folded = (wind: Wind | null) => {
      const b = { ...newBody(), y: 9, fold: 1 }
      for (let i = 0; i < seconds(0.5); i++) fly(b, true, wind)
      return b
    }
    for (const wind of ["rise", "sink", "tail"] as const) expect(folded(wind)).toEqual(folded(null))
  })

  it("never leaves the top of the sky, and gets faster without end or jump", () => {
    expect(glide(false, 10, "rise").y).toBeLessThan(FIELD)
    for (let x = 0; x < 3000; x += 50) {
      expect(speedAt(x + 50)).toBeGreaterThan(speedAt(x))
      expect(speedAt(x + 50) - speedAt(x)).toBeLessThan(0.3)
    }
  })
})

describe("the course", () => {
  it("can always be flown: its own line gets through on 40 courses", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = followLine(seed, 900)
      expect(run.over, `seed ${seed} at ${run.body.x}`).toBe(false)
      expect(run.happenings.some((h) => h.type === "saved"), `seed ${seed}`).toBe(false)
    }
  })

  it("can still be flown at its hardest, long past 1,500 m", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = followLine(seed, 2600)
      expect(run.over, `seed ${seed} at ${run.body.x}`).toBe(false)
      expect(run.happenings.some((h) => h.type === "saved"), `seed ${seed}`).toBe(false)
    }
  })

  it("gets a notch harder every 300 m, gently, and leaves the start alone", () => {
    expect(LEVEL_LENGTH).toBe(300)
    expect(levelAt(299)).toBe(0)
    for (let n = 1; n <= TOP_LEVEL; n++) expect(levelAt(n * 300 + 100)).toBe(n)
    expect(levelAt(9000)).toBe(TOP_LEVEL)
    for (let x = 0; x < 3000; x += 5) {
      const step = levelAt(x + 5) - levelAt(x)
      expect(step).toBeGreaterThanOrEqual(0)
      expect(step).toBeLessThan(0.2)
    }
  })

  it("is the same for the same seed and different for another", () => {
    const lay = (seed: number) => {
      const c = layCourse(seed)
      c.layTo(300)
      return JSON.stringify([c.obstacles, c.gusts, c.stars])
    }
    expect(lay(7)).toBe(lay(7))
    expect(lay(7)).not.toBe(lay(8))
  })

  it("starts with clear sky, then shows each wind once before mixing them", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const c = layCourse(seed)
      c.layTo(250)
      expect(c.obstacles[0].x).toBeGreaterThanOrEqual(RUNWAY)
      expect(c.gusts.slice(0, 3).map((g) => g.wind)).toEqual(["rise", "tail", "sink"])
    }
  })

  it("lays every gust long before the glider reaches it", () => {
    const run = newRun(3)
    const known = new Set<object>()
    while (run.body.x < 200 && !run.over) {
      run.safe = 1 // untouchable, so the run lasts
      stepRun(run)
      for (const g of run.course.gusts) {
        if (known.has(g)) continue
        known.add(g)
        expect(g.from - run.body.x).toBeGreaterThan(20)
      }
    }
    expect(known.size).toBeGreaterThan(3)
  })

  it("forgets what is far behind, so a long run stays small", () => {
    const run = newRun(5)
    while (run.body.x < 1500) {
      run.safe = 1
      stepRun(run)
    }
    expect(run.course.obstacles.length).toBeLessThan(40)
    expect(run.course.gusts.length).toBeLessThan(8)
  })

  it("leaves the hard part for people who reach it", () => {
    expect(steepness(200)).toBe(0)
    const perMetre = (from: number, to: number) => {
      let count = 0
      for (let seed = 1; seed <= 10; seed++) {
        const c = layCourse(seed)
        c.layTo(to)
        count += c.obstacles.filter((o) => o.x > from).length
      }
      return count / (to - from)
    }
    expect(perMetre(600, 800)).toBeGreaterThan(perMetre(0, 200) * 1.4)
  })

  it("treats a pine as a narrow tip that widens", () => {
    const pine: Pine = { kind: "pine", x: 10, tip: 6, half: 1.2, look: 0 }
    expect(pineHalfAt(pine, 0)).toBe(0)
    expect(pineHalfAt(pine, 10)).toBe(1.2)
    expect(hits(pine, 10, 6.6)).toBe(false)
    expect(hits(pine, 10, 5)).toBe(true)
    expect(hits(pine, 11.2, 5.8)).toBe(false)
  })
})

describe("a run", () => {
  it("ends in the treetops if the wings stay folded", () => {
    const run = newRun(1)
    press(run, true)
    for (let i = 0; i < seconds(4); i++) stepRun(run)
    expect(run.over).toBe(true)
    expect(run.happenings.at(-1)).toEqual({ type: "crash", into: "treetops" })
    expect(run.body.x, "the first few metres forgive").toBeGreaterThan(SOFT_START)
    const stopped = run.body.x
    stepRun(run)
    expect(run.body.x).toBe(stopped)
  })

  it("does not end on the runway for someone who only holds level", () => {
    const run = newRun(2)
    flyLevel(run, 6, seconds(3))
    expect(run.over).toBe(false)
    expect(metres(run)).toBeGreaterThan(12)
  })

  it("counts a tap that is over before the next step", () => {
    const run = newRun(1)
    press(run, true)
    press(run, false)
    let most = 0
    for (let i = 0; i < seconds(0.2); i++) {
      stepRun(run)
      most = Math.max(most, run.body.fold)
    }
    expect(most).toBe(1)
    expect(run.body.fold).toBeLessThan(1)
  })

  it("does not reward doing nothing: most untouched flights end before the first new paper", () => {
    let far = 0
    for (let seed = 1; seed <= 200; seed++) {
      const run = newRun(seed)
      while (!run.over && run.body.x < 60) stepRun(run)
      if (!run.over) far++
    }
    expect(far).toBeLessThan(20)
  })

  it("counts stars caught in a row, and starts again after a missed one", () => {
    const run = newRun(1)
    const star = (ahead: number, up = 0) => ({ x: run.body.x + ahead, y: run.body.y + up, taken: false })
    run.course.stars.splice(0, Infinity, star(0.1), star(0.2), star(0.3))
    stepRun(run)
    expect(run.happenings.map((h) => h.type === "star" && h.streak)).toEqual([1, 2, 3])
    expect(run.stars).toBe(3)

    run.course.stars.splice(0, Infinity, star(0, 4))
    const missed = run.course.stars[0]
    while (run.body.x < missed.x + 1.5) stepRun(run)
    expect(missed.taken).toBe(false)
    run.happenings.length = 0
    run.course.stars.splice(0, Infinity, star(0.1))
    stepRun(run)
    expect(run.happenings).toMatchObject([{ type: "star", streak: 1 }])
  })

  it("folds enough stars into a spare sheet and never holds more than two", () => {
    const run = followLine(4, 700)
    const sheets = run.happenings.filter((h) => h.type === "sheet").length
    expect(sheets).toBe(MAX_SHEETS)
    expect(run.sheets).toBe(MAX_SHEETS)
    expect(run.stars).toBeLessThan(STARS_PER_SHEET)
  })

  it("spends a sheet on a crash, then ends on the next one", () => {
    const run = newRun(1)
    run.sheets = 1
    press(run, true)
    while (!run.happenings.some((h) => h.type === "saved")) stepRun(run)
    expect(run.over).toBe(false)
    expect(run.sheets).toBe(0)
    for (let i = 0; i < seconds(8) && !run.over; i++) stepRun(run)
    expect(run.over).toBe(true)
  })

  it("pays for riding a whole gust open, and not for cutting through it", () => {
    expect(followLine(4, 120).happenings.some((h) => h.type === "ride")).toBe(true)
    const run = newRun(4)
    const [gust] = run.course.gusts.length ? run.course.gusts : (run.course.layTo(60), run.course.gusts)
    while (run.body.x < gust.to + 1) {
      run.safe = 1
      const inside = run.body.x > gust.from - 0.6 && run.body.x < gust.to
      press(run, inside)
      stepRun(run)
    }
    expect(run.happenings.some((h) => h.type === "ride")).toBe(false)
  })
})

describe("the ribbons of wind", () => {
  it("start and end their trip out of sight at every size, so none pops in or out", () => {
    for (const [w, h] of [[320, 480], [390, 788], [844, 390], [1200, 800], [1440, 900]]) {
      const g = stageFor(w, h)
      // Rising ribbons trail below their head, sinking ones above it.
      const rise = ribbonTrip(g, true)
      expect(rise.from).toBeGreaterThan(g.ground)
      expect(rise.to + RIBBON * g.s).toBeLessThan(g.valance)
      const sink = ribbonTrip(g, false)
      expect(sink.from).toBeLessThan(g.valance)
      expect(sink.to - RIBBON * g.s).toBeGreaterThanOrEqual(g.ground)
    }
  })
})

describe("the wind signs", () => {
  it("never jump or blink out on screen, from sliding in to leaving with their wind", () => {
    for (const [w, h] of [[320, 480], [390, 788], [1200, 800]]) {
      const g = stageFor(w, h)
      const size = Math.max(g.s, 34)
      const speed = 7
      let last: number | null = null
      let shown = 0
      for (let gustX = g.w + 3 * speed * g.s; gustX > -size * 4; gustX -= (speed * g.s) / 60) {
        const x = signAt(g, gustX, (gustX - g.w) / g.s / speed, size)
        if (x === null) {
          // Gone only before it slid in, or once all of it has left on the left.
          if (last !== null) expect(last).toBeLessThan(-size * 1.6)
        } else {
          shown++
          expect(Math.abs(x - (last ?? g.w))).toBeLessThan(size * 0.3)
        }
        last = x
      }
      expect(shown).toBeGreaterThan(100)
    }
  })
})
