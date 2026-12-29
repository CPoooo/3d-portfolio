import { describe, expect, it } from "vitest"

import { footprints } from "@/components/world/blockers"
import { padsFor, scatter, solid } from "@/components/world/scatter"
import { landAt, NEEDLE } from "@/components/world/land"
import { plantWilds } from "@/components/world/land-scatter"
import { SEA_LEVEL } from "@/components/world/terrain"
import { BALL_RADIUS, ballFrame, BALL_START, over, pressed, restingBall, type Ball, type BallGround, type Kicker } from "@/lib/ball"
import { JUMP_BUFFER, jumpFrame, type Jump } from "@/lib/jump"
import { coastRadius, inland, keepNear, LAND_MIDDLE } from "@/lib/coast"
import { SWIM_OUT } from "@/lib/water"
import { dist, WALK_SPEED, type Vec2 } from "@/lib/walk"
import { buildPlaces } from "@/lib/world"

/** Spec 41: the beach ball, on the real island. */

const places = buildPlaces()
const pads = padsFor(places)
const island: BallGround = {
  ground: (x, z) => landAt(x, z, pads),
  sea: SEA_LEVEL,
  obstacles: [...footprints(places), ...solid(scatter(places, pads)), ...plantWilds(pads).solid],
  home: LAND_MIDDLE,
  hold: (at) => keepNear(at, SWIM_OUT),
}
const landmarks = footprints(places)
const field: BallGround = { ground: () => 0, sea: -9, obstacles: [], home: [0, 0], hold: (at) => at }
const nobody: Kicker = { pos: [500, 500], vel: [0, 0], feet: 0 }
const flat = (b: Ball): Vec2 => [b.pos[0], b.pos[2]]

function roll(ball: Ball, seconds: number, world = island, who: (t: number) => Kicker = () => nobody, rate = 60) {
  const path: Ball[] = [ball]
  for (let i = 0; i < seconds * rate; i++) path.push(ballFrame(path.at(-1)!, who(i / rate), world, 1 / rate))
  return path
}

describe("the beach ball", () => {
  it("waits on the plaza, clear of everything, and stays where it is", () => {
    const start = restingBall(island.ground)
    for (const o of island.obstacles) expect(dist(BALL_START, o.position)).toBeGreaterThan(o.radius + BALL_RADIUS)
    expect(dist(flat(roll(start, 5).at(-1)!), BALL_START)).toBeLessThan(0.05)
  })

  it("rolls off ahead of a walk, and flies off a run", () => {
    const start: Ball = { pos: [2, BALL_RADIUS, 0], vel: [0, 0, 0] }
    const run = (speed: number) => roll(start, 3, field, (t) => ({ pos: [Math.min(t * speed, 3), 0], vel: [t * speed < 3 ? speed : 0, 0], feet: 0 }))
    const [walked, ran] = [run(3), run(WALK_SPEED * 1.35)]
    expect(Math.max(...walked.map((b) => b.pos[1]))).toBeCloseTo(BALL_RADIUS, 1)
    expect(Math.max(...ran.map((b) => b.pos[1]))).toBeGreaterThan(BALL_RADIUS + 0.5)
    expect(ran.at(-1)!.pos[0]).toBeGreaterThan(walked.at(-1)!.pos[0] + 3)
  })

  it("flies the same on a slow screen as on a fast one", () => {
    const thrown: Ball = { pos: [0, 5, 0], vel: [4, 3, 0] }
    const [slow, fast] = [20, 120].map((rate) => roll(thrown, 3, field, () => nobody, rate).at(-1)!)
    expect(Math.abs(slow.pos[0] - fast.pos[0])).toBeLessThan(0.1)
  })

  it("bounces lower every time, and settles", () => {
    const path = roll({ pos: [0, 4, 0], vel: [0, 0, 0] }, 8, field)
    const tops = path.filter((b, i) => i > 0 && i < path.length - 1 && b.pos[1] > path[i - 1].pos[1] && b.pos[1] >= path[i + 1].pos[1]).map((b) => b.pos[1])
    expect(tops.length).toBeGreaterThan(2)
    for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeLessThan(tops[i - 1])
    expect(path.at(-1)!.pos[1]).toBeCloseTo(BALL_RADIUS, 3)
  })

  it("floats, and the sea brings it back to where a foot can reach it", () => {
    for (let a = 0; a < 6.2; a += 0.7) {
      const r = coastRadius(a) + 8
      const out: Ball = { pos: [Math.sin(a) * r, 0, LAND_MIDDLE[1] - Math.cos(a) * r], vel: [0, 0, 0] }
      const afloat = roll(out, 4).at(-1)!
      expect(afloat.pos[1]).toBeGreaterThan(SEA_LEVEL)
      const back = roll(afloat, 60).at(-1)!
      expect(inland(flat(back))).toBeGreaterThan(-3)
    }
  })

  it("is never lost, stuck in something or thrown out of the world, whatever is done to it", () => {
    let seed = 3
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let ball = restingBall(island.ground)
    let at: Vec2 = [0, 0]
    const wrong: string[] = []
    for (let i = 0; i < 15000; i++) {
      // Somebody who chases it at a run, a little wide of the mark.
      const to: Vec2 = [ball.pos[0] - at[0] + random() - 0.5, ball.pos[2] - at[1] + random() - 0.5]
      const d = Math.hypot(...to) || 1
      const vel: Vec2 = [(to[0] / d) * 8.4, (to[1] / d) * 8.4]
      at = [at[0] + vel[0] / 60, at[1] + vel[1] / 60]
      ball = ballFrame(ball, { pos: at, vel, feet: Math.max(island.ground(...at), SEA_LEVEL - 1.15) }, island, 1 / 60)
      if (![...ball.pos, ...ball.vel].every(Number.isFinite)) wrong.push(`${i}: not a number`)
      if (inland(flat(ball)) < -SWIM_OUT - 1e-6 || ball.pos[1] > NEEDLE.top + 12) wrong.push(`${i}: gone, at ${ball.pos}`)
      if (landmarks.some((o) => dist(flat(ball), o.position) <= o.radius)) wrong.push(`${i}: inside a landmark, at ${ball.pos}`)
    }
    expect(wrong).toEqual([])
  })

  it("is easy to jump on: from a walk or a run, setting off two to three units short of it", () => {
    for (const speed of [WALK_SPEED, WALK_SPEED * 1.35])
      for (let short = 2; short < 3.2; short += 0.1) {
        let ball: Ball = { pos: [0, BALL_RADIUS, 0], vel: [0, 0, 0] }
        let x = -short
        let jump: Jump = { y: 0, vy: 0, wanted: JUMP_BUFFER }
        let landed = false
        for (let i = 0; i < 40 && !landed; i++) {
          jump = jumpFrame(jump, 1 / 60)
          landed = jump.vy < 0 && over(ball, [x, 0], jump.y)
          x += speed / 60
          ball = ballFrame(ball, { pos: [x, 0], vel: [speed, 0], feet: jump.y }, field, 1 / 60)
        }
        expect(landed, `${short} short at ${speed}`).toBe(true)
      }
  })

  it("holds up a landing from above, but not a walk into its side", () => {
    const ball = restingBall(() => 0)
    expect(over(ball, BALL_START, 1.6)).toBe(true)
    expect(over(ball, BALL_START, 0.4)).toBe(false)
    expect(over(ball, [BALL_START[0] + 2, BALL_START[1]], 1.6)).toBe(false)
    expect(pressed(ball).pos).toEqual(ball.pos)
  })
})
