import { expect, it } from "vitest"
import { buildCpu } from "@/games/gate/cpu"
import { lay, wireId } from "@/games/gate/layout"
import { along, between, clock, depthOf, fit } from "@/games/gate/dive"

const cpu = buildCpu()
const { parts } = cpu.circuit
const chip = lay(cpu.circuit)

it("every gate has its own place on the chip", () => {
  const spots = new Set<string>()
  const ids = new Set(chip.cells.id)
  chip.cells.id.forEach((_, i) => spots.add(`${chip.cells.at[2 * i].toFixed(2)} ${chip.cells.at[2 * i + 1].toFixed(2)}`))
  expect(spots.size).toBe(chip.cells.id.length)
  expect(ids.size).toBe(parts.reduce((n, p) => n + p.width, 0))
})

it("follow the drawn wires from any gate's inputs and you reach the gates that feed it", () => {
  const { at, id } = chip.wires
  const mine = new Map<number, number[]>()
  id.forEach((w, i) => mine.set(w, [...(mine.get(w) ?? []), i]))
  const touches = (i: number, j: number) => {
    const box = (k: number) => [Math.min(at[4 * k], at[4 * k + 2]), Math.max(at[4 * k], at[4 * k + 2]), Math.min(at[4 * k + 1], at[4 * k + 3]), Math.max(at[4 * k + 1], at[4 * k + 3])]
    const [a, b] = [box(i), box(j)]
    return a[0] <= b[1] + 1e-3 && b[0] <= a[1] + 1e-3 && a[2] <= b[3] + 1e-3 && b[2] <= a[3] + 1e-3
  }
  let checked = 0
  for (const [w, pieces] of mine) {
    if (w % 7) continue // a seventh of them is thousands
    const seen = new Set([pieces[0]])
    for (const i of seen) for (const j of pieces) if (!seen.has(j) && touches(i, j)) seen.add(j)
    expect(seen.size, `pieces joined of part ${w >> 5} (${parts[w >> 5].block}), bit ${w & 31}`).toBe(pieces.length)
    checked++
  }
  expect(checked).toBeGreaterThan(1500)
})

it("no two wires of different gates lie on top of each other inside a block", () => {
  const { at, id } = chip.wires
  const clashes: string[] = []
  for (const b of chip.blocks) {
    const lines = new Map<string, { low: number; high: number; id: number }[]>()
    for (let i = b.wires[0]; i < b.wires[1]; i++) {
      const [x0, y0, x1, y1] = at.subarray(4 * i, 4 * i + 4)
      const flat = y0 === y1
      const key = flat ? `y${y0.toFixed(3)}` : `x${x0.toFixed(3)}`
      const [low, high] = flat ? [Math.min(x0, x1), Math.max(x0, x1)] : [Math.min(y0, y1), Math.max(y0, y1)]
      lines.set(key, [...(lines.get(key) ?? []), { low, high, id: id[i] }])
    }
    for (const [key, spans] of lines) {
      spans.sort((p, q) => p.low - q.low)
      let last = spans[0]
      for (const s of spans.slice(1)) {
        if (s.id !== last.id && s.low < last.high - 1e-3) clashes.push(`${b.name} ${key}: ${s.low} to ${last.high}`)
        if (s.high > last.high) last = s
      }
    }
  }
  expect(clashes).toEqual([])
})

it("the button's gate is where the page looks for it", () => {
  expect(chip.find(cpu.buttonGate)).toBeTruthy()
  expect(chip.cells.id.includes(wireId(cpu.buttonGate))).toBe(true)
})

it("the way down has no jumps, and its depth can be read back from its scale", () => {
  const free = { width: 390, height: 844, top: 90, bottom: 170, left: 10, right: 50 }
  const stops = [fit([-30, -60, 190, 250], free), fit([0, 0, 128, 96], free), fit([19, 60, 28, 28], free), fit([31, 68, 3, 4], free)]
  let last = along(stops, 0)
  for (let d = 0.01; d <= 3; d += 0.01) {
    const now = along(stops, d)
    expect(now.scale).toBeGreaterThanOrEqual(last.scale)
    expect(now.scale / last.scale).toBeLessThan(1.05)
    expect(Math.hypot(now.x - last.x, now.y - last.y) * last.scale, `at ${d}`).toBeLessThan(40)
    expect(Math.abs(depthOf(stops, now.scale) - d)).toBeLessThan(0.02)
    last = now
  }
  expect(between(stops[0], stops[1], 1)).toEqual(stops[1])
})

it("the clock runs flat out down to the chip and about once a second at the gate", () => {
  expect(clock(1, 100, 1000, 1e6, 2)).toBe(1e6)
  expect(Math.round(clock(1000, 100, 1000, 1e6, 2))).toBe(2)
  expect(clock(300, 100, 1000, 1e6, 2)).toBeGreaterThan(clock(400, 100, 1000, 1e6, 2))
})
