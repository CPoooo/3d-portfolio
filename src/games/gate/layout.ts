/**
 * Where every gate and every wire goes.
 *
 * The chip is a grid of blocks. In a block, parts stack in rows of 32 with bit 0 on the
 * right. A gate's inputs come in at the top and its output leaves at the bottom. Wires run
 * down the gutters between columns and across the channels between rows, and no two wires
 * lie on top of each other: each gets the first free track, like trains in a yard.
 */
import type { Bus, Circuit, Wire } from "./hdl"

export const FLOORPLAN = [
  ["Decoder", "Load", "Write back", "Register read"],
  ["Registers 0 to 7", "Registers 8 to 15", "Registers 16 to 23", "Registers 24 to 31"],
  ["Number", "Operands", "Store", "Answer"],
  ["Shifter", "Program counter", "Compare", "Adder"],
]
const COLUMNS = 32
const TRACK = 0.045 // from one wire to the next
const GATE_HEIGHT = 0.62
/** Where on a gate its wires meet it, from its middle. */
export const PIN = { a: -0.13, b: 0.13, out: 0 }
/** How far above the chip the button's wire begins. */
export const OUTSIDE = 10
const GUTTER = 0.27 // the first track, right of the gate's middle

export type Block = { name: string; x: number; y: number; width: number; height: number; gates: number; wires: [number, number]; cells: [number, number]; /** This many of its wires, the first ones, are long enough to see from far away. */ long: number }
export type Layout = {
  width: number
  height: number
  blocks: Block[]
  /** Gates and flip-flops: x, y of the middle. */
  cells: { at: Float32Array; id: Uint32Array; kind: Uint8Array }
  /** Straight pieces of wire: x0, y0, x1, y1, and whose output they carry. */
  wires: { at: Float32Array; id: Uint32Array }
  /** The wires between blocks come first. */
  between: [number, number]
  find(w: Wire): { x: number; y: number } | undefined
}
/** One number for one output: 32 to a part. */
export const wireId = (w: Wire) => w.part * 32 + w.lane

/** Gives each span the lowest track where it touches no other. Returns how many tracks it took. */
function yard() {
  const ends: [number, number][][] = []
  return {
    get size() {
      return ends.length
    },
    place(from: number, to: number) {
      const [low, high] = from < to ? [from, to] : [to, from]
      let t = 0
      while (ends[t]?.some(([a, b]) => low < b + 0.05 && high > a - 0.05)) t++
      ;(ends[t] ??= []).push([low, high])
      return t
    },
  }
}

type Spot = { row: number; column: number }
type Net = { id: number; from: Spot; to: { spot: Spot; pin: number }[]; leaves: boolean }

export function lay(circuit: Circuit): Layout {
  const { parts } = circuit
  const wires: number[] = []
  const wireIds: number[] = []
  const line = (x0: number, y0: number, x1: number, y1: number, id: number) => {
    wires.push(x0, y0, x1, y1)
    wireIds.push(id)
  }
  const cells: number[] = []
  const cellIds: number[] = []
  const kinds: number[] = []
  const found = new Map<number, { x: number; y: number }>()

  // Which blocks use each output?
  const users = new Map<number, Set<string>>()
  const inputs = (i: number): [Bus, number][] => {
    const p = parts[i]
    if (p.kind === "nand") return [[p.a, PIN.a], [p.b, PIN.b]]
    if (p.kind === "flops") return [[p.next, PIN.a]]
    return []
  }
  parts.forEach((p, i) => {
    for (const [bus] of inputs(i))
      for (const w of bus)
        if (w.part >= 0) {
          const set = users.get(wireId(w)) ?? new Set()
          users.set(wireId(w), set.add(p.block))
        }
  })
  const blockOf = (id: number) => parts[id >> 5].block

  /** Lays out one block with its top left corner at 0, 0. Wires that cross its edge end in pins. */
  const block = (name: string) => {
    const mine = parts.flatMap((p, i) => (p.block === name ? [i] : []))
    // Keep a register next to the gates that decide what it remembers next.
    const register = (i: number) => {
      const m = /^(?:register|keep or replace register) (\d+)$/.exec(parts[i].name)
      return m ? +m[1] : 99
    }
    mine.sort((a, b) => register(a) - register(b) || a - b)
    const spots = new Map<number, Spot>()
    const room: number[] = [] // columns still free, for each row
    const take = (width: number, below: number) => {
      let row = room.findIndex((free, r) => r > below && free >= width)
      if (row < 0) row = room.push(COLUMNS) - 1
      room[row] -= width
      return { row, right: COLUMNS - room[row] - width }
    }

    // Pins along the top, for what comes from other blocks.
    const outside = new Map<number, number[]>()
    for (const i of mine)
      for (const [bus] of inputs(i))
        for (const w of bus)
          if (w.part >= 0 && blockOf(wireId(w)) !== name) {
            const lanes = outside.get(w.part) ?? []
            if (!lanes.includes(w.lane)) lanes.push(w.lane)
            outside.set(w.part, lanes)
          }
    const pins: { id: number; column: number }[] = []
    let used = 0
    for (const [part, lanes] of [...outside].sort((a, b) => b[1].length - a[1].length)) {
      lanes.sort((a, b) => a - b)
      for (const lane of lanes) {
        // Several pins may share a column: they stand side by side in it.
        const column = lanes.length > 16 ? COLUMNS - 1 - lane : COLUMNS - 1 - (used++ % COLUMNS)
        pins.push({ id: part * 32 + lane, column })
      }
    }
    const crowd = new Map<number, number[]>()
    for (const p of pins) crowd.set(p.column, [...(crowd.get(p.column) ?? []), p.id])
    const apart = Math.min(0.11, 0.56 / Math.max(1, ...[...crowd.values()].map((c) => c.length)))
    const pinX = new Map<number, number>()
    for (const [column, ids] of crowd)
      ids.forEach((id, n) => {
        pinX.set(id, column + 0.16 + n * apart)
        spots.set(id, { row: -1, column })
      })

    for (const i of mine) {
      const p = parts[i]
      const above = inputs(i).flatMap(([bus]) => bus.map((w) => spots.get(wireId(w))?.row ?? -1))
      const { row, right } = take(p.width, p.kind === "flops" ? room.length - 1 : Math.max(-1, ...above))
      for (let lane = 0; lane < p.width; lane++)
        spots.set(i * 32 + lane, { row, column: COLUMNS - 1 - right - lane })
    }

    // Who listens to whom, inside this block.
    const nets = new Map<number, Net>()
    const net = (id: number) => {
      let n = nets.get(id)
      if (!n) nets.set(id, (n = { id, from: spots.get(id)!, to: [], leaves: false }))
      return n
    }
    for (const i of mine) {
      for (const [bus, pin] of inputs(i))
        bus.forEach((w, lane) => w.part >= 0 && net(wireId(w)).to.push({ spot: spots.get(i * 32 + lane)!, pin }))
      for (let lane = 0; lane < parts[i].width; lane++)
        if ([...(users.get(i * 32 + lane) ?? [])].some((b) => b !== name)) net(i * 32 + lane).leaves = true
    }

    // First the gutters: one trunk for each net, long ones first so they sit close to the gates.
    const rows = room.length
    const gutters = Array.from({ length: COLUMNS }, yard)
    const plan = [...nets.values()].map((n) => {
      const goals = n.to.map((t) => t.spot.row)
      if (n.leaves) goals.push(rows)
      return { n, low: Math.min(n.from.row + 1, ...goals), high: Math.max(n.from.row + 1, ...goals), track: 0 }
    })
    plan.sort((a, b) => b.high - b.low - (a.high - a.low) || a.n.id - b.n.id)
    for (const p of plan) if (p.high > p.low) p.track = gutters[p.n.from.column].place(p.low, p.high + 0.5)
    const most = Math.max(1, ...gutters.map((g) => g.size))
    const step = Math.min(TRACK, (1 - 2 * GUTTER + 0.04) / most)

    // Then the channels. Channel r runs above row r, and the last one runs below everything.
    const channels = Array.from({ length: rows + 1 }, yard)
    const middle = (column: number) => column + 0.5
    const runs = plan.flatMap(({ n, low, high, track }) => {
      const trunk = middle(n.from.column) + GUTTER + track * step
      const start = pinX.get(n.id) ?? middle(n.from.column) + PIN.out
      const at = new Map<number, number[]>()
      const add = (channel: number, x: number) => at.set(channel, [...(at.get(channel) ?? []), x])
      add(n.from.row + 1, start)
      for (const t of n.to) add(t.spot.row, middle(t.spot.column) + t.pin)
      if (n.leaves) add(rows, high > low ? trunk : middle(n.from.column))
      if (high > low) for (const xs of at.values()) xs.push(trunk)
      const exit = high > low ? trunk : middle(n.from.column)
      return [...at].map(([channel, xs]) => ({ n, channel, xs, exit, track: channels[channel].place(Math.min(...xs), Math.max(...xs)) }))
    })

    // Now the heights are known.
    const tops: number[] = [] // where each channel begins
    let y = 0.5
    for (let r = 0; r <= rows; r++) {
      tops.push(y)
      y += 0.16 + channels[r].size * TRACK + (r < rows ? GATE_HEIGHT : 0)
    }
    const height = y + 0.5
    const gateY = (row: number) => tops[row + 1] - GATE_HEIGHT / 2
    const trackY = (channel: number, track: number) => tops[channel] + 0.08 + (track + 0.5) * TRACK

    const out = { wires: [] as [number, number, number, number, number][], leaving: [] as { id: number; x: number }[] }
    /** Where an output starts: under a gate, or in the middle of a pad, or at the block's edge. */
    const leaves = ({ id, from }: Net) => (from.row < 0 ? 0 : gateY(from.row) + (parts[id >> 5].kind === "input" ? 0 : GATE_HEIGHT / 2))
    const spans = new Map<Net, number[]>()
    for (const r of runs) {
      const ty = trackY(r.channel, r.track)
      const low = Math.min(...r.xs)
      const high = Math.max(...r.xs)
      if (high > low) out.wires.push([low, ty, high, ty, r.n.id])
      if (r.channel === r.n.from.row + 1) {
        const x = pinX.get(r.n.id) ?? middle(r.n.from.column) + PIN.out
        out.wires.push([x, leaves(r.n), x, ty, r.n.id])
      }
      for (const t of r.n.to)
        if (t.spot.row === r.channel) {
          const x = middle(t.spot.column) + t.pin
          out.wires.push([x, ty, x, gateY(t.spot.row) - GATE_HEIGHT / 2, r.n.id])
        }
      if (r.channel === rows && r.n.leaves) {
        const x = r.exit
        out.leaving.push({ id: r.n.id, x })
        out.wires.push([x, ty, x, height, r.n.id])
      }
      spans.set(r.n, [...(spans.get(r.n) ?? []), ty])
    }
    for (const { n, low, high, track } of plan)
      if (high > low) {
        const ys = spans.get(n)!
        const x = middle(n.from.column) + GUTTER + track * step
        out.wires.push([x, Math.min(...ys), x, Math.max(...ys), n.id])
      }
    const placed = mine.flatMap((i) => {
      const p = parts[i]
      return p.kind === "input" ? [] : Array.from({ length: p.width }, (_, lane) => {
        const s = spots.get(i * 32 + lane)!
        return { id: i * 32 + lane, x: middle(s.column), y: gateY(s.row), kind: p.kind === "flops" ? 1 : 0 }
      })
    })
    const pads = mine.flatMap((i) => (parts[i].kind !== "input" ? [] : Array.from({ length: parts[i].width }, (_, lane) => {
      const s = spots.get(i * 32 + lane)!
      return { id: i * 32 + lane, x: middle(s.column), y: gateY(s.row), kind: 2 }
    })))
    return { name, height, wires: out.wires, leaving: out.leaving, cells: [...placed, ...pads], pins: pinX }
  }

  // ---- The grid of blocks, and the wires between them.
  const grid = FLOORPLAN.map((row) => row.map(block))
  const at = new Map<string, { row: number; column: number }>()
  FLOORPLAN.forEach((names, row) => names.forEach((n, column) => at.set(n, { row, column })))
  for (const p of parts) if (!at.has(p.block)) throw new Error(`${p.block} has no place on the chip`)

  const streets = Array.from({ length: FLOORPLAN.length + 1 }, yard) // above each row of blocks, and one below
  const alleys = Array.from({ length: FLOORPLAN[0].length + 1 }, yard) // left of each column, and one on the right
  type Trip = { id: number; out: { row: number; x: number; column: number }; back: { row: number; x: number; column: number }; street: number; alley?: number; lane?: number; street2?: number }
  const trips: Trip[] = []
  const far = (column: number, x: number) => column * 40 + 4 + x // order matters here, not distance
  grid.flat().forEach((b) => {
    const to = at.get(b.name)!
    for (const [id, x] of b.pins) {
      const from = at.get(blockOf(id))!
      const source = grid[from.row][from.column]
      const x0 = source.leaving.find((l) => l.id === id)!.x
      trips.push({ id, out: { row: from.row + 1, x: x0, column: from.column }, back: { row: to.row, x, column: to.column }, street: 0 })
    }
  })
  // One wire that visits several blocks on the same street needs only one track there.
  const shared = new Map<string, Trip[]>()
  for (const t of trips) {
    const key = `${t.id} ${t.back.row}`
    shared.set(key, [...(shared.get(key) ?? []), t])
  }
  for (const group of shared.values()) {
    const t = group[0]
    const xs = group.map((g) => far(g.back.column, g.back.x))
    const x0 = far(t.out.column, t.out.x)
    if (t.out.row === t.back.row) {
      const s = streets[t.out.row].place(Math.min(x0, ...xs), Math.max(x0, ...xs))
      for (const g of group) g.street = s
    } else {
      const aim = (x0 + xs[0]) / 2
      const alley = Math.max(0, Math.min(alleys.length - 1, Math.round((aim - 2) / 40)))
      const ax = alley * 40 + 2
      const lane = alleys[alley].place(Math.min(t.out.row, t.back.row), Math.max(t.out.row, t.back.row) + 0.5)
      const s = streets[t.out.row].place(x0, ax)
      const s2 = streets[t.back.row].place(Math.min(ax, ...xs), Math.max(ax, ...xs))
      for (const g of group) Object.assign(g, { alley, lane, street: s, street2: s2 })
    }
  }
  const STREET = 0.075
  const alleyX: number[] = []
  const columnX: number[] = []
  let x = 0
  alleys.forEach((a, i) => {
    alleyX.push(x + 1)
    x += 2 + a.size * STREET
    if (i === FLOORPLAN[0].length) return
    columnX.push(x)
    x += COLUMNS
  })
  const width = x
  const streetY: number[] = []
  const rowY: number[] = []
  let y = 0
  streets.forEach((s, i) => {
    streetY.push(y + 1)
    y += 2 + s.size * STREET
    if (i === FLOORPLAN.length) return
    rowY.push(y)
    y += Math.max(...grid[i].map((b) => b.height))
  })
  const height = y

  const done = new Set<string>()
  const once = (x0: number, y0: number, x1: number, y1: number, id: number) => {
    const key = `${id} ${x0} ${y0} ${x1} ${y1}`
    if (done.has(key)) return
    done.add(key)
    line(x0, y0, x1, y1, id)
  }
  for (const group of shared.values())
    for (const t of group) {
      const x0 = columnX[t.out.column] + t.out.x
      const x1 = columnX[t.back.column] + t.back.x
      const y0 = rowY[t.out.row - 1] + grid[t.out.row - 1][t.out.column].height
      const y1 = rowY[t.back.row]
      const s = streetY[t.out.row] + (t.street + 0.5) * STREET
      once(x0, y0, x0, s, t.id)
      if (t.alley === undefined) {
        once(x0, s, x1, s, t.id)
        once(x1, s, x1, y1, t.id)
      } else {
        const ax = alleyX[t.alley] + (t.lane! + 0.5) * STREET
        const s2 = streetY[t.back.row] + (t.street2! + 0.5) * STREET
        once(x0, s, ax, s, t.id)
        once(ax, s, ax, s2, t.id)
        once(ax, s2, x1, s2, t.id)
        once(x1, s2, x1, y1, t.id)
      }
    }
  // Wires from outside the chip: the memory's on the right, and the button's from above.
  let from = 0
  grid.forEach((row, r) =>
    row.forEach((b, c) => {
      for (const pad of b.cells.filter((k) => k.kind === 2)) {
        const px = columnX[c] + pad.x
        const py = rowY[r] + pad.y
        if (parts[pad.id >> 5].width === 1) line(px, -OUTSIDE, px, py, pad.id)
        else {
          const height = -1.4 - from++ * 0.085
          line(width + 16, height, px, height, pad.id)
          line(px, height, px, py, pad.id)
        }
      }
    })
  )
  const between: [number, number] = [0, wireIds.length]

  const blocks: Block[] = []
  grid.forEach((row, r) =>
    row.forEach((b, c) => {
      const [bx, by] = [columnX[c], rowY[r]]
      const w0 = wireIds.length
      const c0 = cellIds.length
      const length = (w: number[]) => Math.abs(w[2] - w[0]) + Math.abs(w[3] - w[1])
      b.wires.sort((p, q) => length(q) - length(p))
      for (const [x0, y0, x1, y1, id] of b.wires) line(bx + x0, by + y0, bx + x1, by + y1, id)
      for (const cell of b.cells) {
        cells.push(bx + cell.x, by + cell.y)
        cellIds.push(cell.id)
        kinds.push(cell.kind)
        found.set(cell.id, { x: bx + cell.x, y: by + cell.y })
      }
      blocks.push({
        name: b.name, x: bx, y: by, width: COLUMNS, height: b.height,
        gates: b.cells.filter((k) => k.kind === 0).length,
        long: b.wires.filter((w) => length(w) > 1.5).length,
        wires: [w0, wireIds.length], cells: [c0, cellIds.length],
      })
    })
  )
  return {
    width, height, blocks, between,
    cells: { at: new Float32Array(cells), id: new Uint32Array(cellIds), kind: new Uint8Array(kinds) },
    wires: { at: new Float32Array(wires), id: new Uint32Array(wireIds) },
    find: (w) => found.get(wireId(w)),
  }
}
