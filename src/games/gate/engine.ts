/**
 * Runs the gates.
 *
 * A phone's own processor can NAND 32 bits at once, so parts that sit 32 in a row are worked
 * out together. This writes a small WebAssembly program in which every NAND part of the
 * circuit is one `and` and one `xor`, in the order the parts were put down. No gate is
 * skipped or merged: `slow.ts` works them out one at a time and must agree on every wire.
 */
import type { Bus, Wire } from "./hdl"
import type { Cpu } from "./cpu"
import { assemble, Code } from "./wasm"

/** A gate that is stuck: whatever its inputs say, its output is `at`. */
export type Break = { part: number; lane: number; at: 0 | 1 }

export const RAM_BYTES = 0x1_0000
const STATE = RAM_BYTES // each part's flip-flops, at STATE + 4 * part
const SEEN = STATE + 0x4000 // each part's output in the last tick that `step` ran
const BUTTON = SEEN + 0x4000
const PAGES = 2

export class Engine {
  readonly memory = new WebAssembly.Memory({ initial: PAGES })
  readonly ram = new Uint8Array(this.memory.buffer, 0, RAM_BYTES)
  readonly state: Uint32Array
  readonly seen: Uint32Array
  private readonly button = new Uint32Array(this.memory.buffer, BUTTON, 1)
  private code!: { run(ticks: number, untilLooking: number): number; step(): void }
  readonly cpu: Cpu

  constructor(cpu: Cpu) {
    this.cpu = cpu
    const count = cpu.circuit.parts.length
    if (count * 4 > SEEN - STATE) throw new Error("too many parts for the memory map")
    this.state = new Uint32Array(this.memory.buffer, STATE, count)
    this.seen = new Uint32Array(this.memory.buffer, SEEN, count)
    this.wire([])
    this.reset(new Uint8Array())
  }

  /** Builds the program again, with these gates broken. */
  wire(broken: readonly Break[]) {
    const compiled = new WebAssembly.Module(assemble(write(this.cpu, broken, false), write(this.cpu, broken, true), PAGES))
    this.code = new WebAssembly.Instance(compiled, { e: { m: this.memory } }).exports as typeof this.code
  }

  reset(program: Uint8Array) {
    this.ram.fill(0)
    this.ram.set(program)
    this.cpu.circuit.parts.forEach((p, i) => (this.state[i] = p.kind === "flops" ? p.reset : 0))
  }

  press(down: boolean) {
    this.button[0] = down ? 1 : 0
  }

  /** Runs this many ticks. Returns how many were left. */
  run(ticks: number) {
    return this.code.run(ticks, 0)
  }
  /** Stops just before the tick in which the program looks at the button. Returns the ticks left. */
  runUntilLooking(ticks: number) {
    return this.code.run(ticks, 1)
  }
  /** Runs one tick and writes down what every gate said. */
  step() {
    this.code.step()
  }

  value(bus: Bus, from: Uint32Array = this.seen) {
    return bus.reduce((v, w, i) => (v | (bit(from, w) << i)) >>> 0, 0)
  }
}

export const bit = (values: Uint32Array, w: Wire) => (w.part < 0 ? w.lane : (values[w.part] >>> w.lane) & 1)

/** `run(ticks, untilLooking)`, or `step()` when `watch` is true. */
function write(cpu: Cpu, broken: readonly Break[], watch: boolean): Code {
  const { parts } = cpu.circuit
  const [TICKS, UNTIL_LOOKING] = [0, 1]
  const code = new Code(watch ? 0 : 2)
  /** One variable for each part: its 32 outputs. */
  const local = parts.map(() => code.variable())

  // Wires that fan out, and buses in a mirror, are worked out once each tick.
  const kept = new Map<string, number>()
  const once = (key: string, work: () => void) => {
    const known = kept.get(key)
    if (known !== undefined) return void code.get(known)
    work()
    const variable = code.variable()
    kept.set(key, variable)
    code.keep(variable)
  }
  const fan = (part: number, lane: number) =>
    once(`fan ${part} ${lane}`, () => code.number(0).get(local[part]).shift(-lane).number(1).and().minus())
  const mirror = (part: number) =>
    once(`mirror ${part}`, () => {
      const v = code.variable()
      code.get(local[part])
      // Swap neighbours, then pairs, then fours, then bytes, then halves.
      for (const [mask, by] of [[0x55555555, 1], [0x33333333, 2], [0x0f0f0f0f, 4], [0x00ff00ff, 8]])
        code.keep(v).only(mask).shift(by).get(v).shift(-by).only(mask).or()
      code.turn(16)
    })

  const wire = (w: Wire) => (w.part < 0 ? code.number(w.lane) : code.get(local[w.part]).shift(-w.lane).number(1).and())

  /** Puts a bus on the stack. Wires that move together are moved together. */
  const bus = (wires: Bus) => {
    code.number(wires.reduce((ones, w, to) => (w.part < 0 && w.lane ? ones | (1 << to) : ones), 0))
    for (const g of groups(wires)) {
      const mask = g.to.reduce((m, to) => m | (1 << to), 0)
      if (g.how === "fan" && g.to.length > 1) fan(g.part, g.by)
      else if (g.how === "fan") code.get(local[g.part]).shift(g.to[0] - g.by)
      else if (g.how === "move") code.get(local[g.part]).shift(g.by)
      else {
        mirror(g.part)
        code.shift(g.by - 31)
      }
      code.only(mask).or()
    }
  }
  const memoryAt = (address: Bus) => {
    bus(address)
    code.number((RAM_BYTES - 1) & ~3).and()
  }

  const flops = parts.flatMap((p, i) => (p.kind === "flops" ? [{ next: p.next, i }] : []))
  const save = () => {
    for (const { i } of flops) code.number(STATE + 4 * i).get(local[i]).store()
  }

  for (const { i } of flops) code.loadAt(STATE + 4 * i).set(local[i])
  if (!watch) code.loop()

  parts.forEach((p, i) => {
    if (p.kind === "flops") return
    if (p.kind === "input") {
      if (p.from.is === "button") code.loadAt(BUTTON)
      else {
        memoryAt(p.from.address)
        code.load()
      }
    } else {
      // The one thing a gate does, 32 times at once: not (a and b).
      bus(p.a)
      if (p.a !== p.b) {
        bus(p.b)
        code.and()
      }
      code.number(p.width === 32 ? -1 : (1 << p.width) - 1).xor()
      const stuck = broken.filter((b) => b.part === i)
      if (stuck.length) {
        code.only(~stuck.reduce((m, b) => m | (1 << b.lane), 0))
        code.number(stuck.reduce((m, b) => m | (b.at << b.lane), 0)).or()
      }
    }
    code.set(local[i])
  })

  if (watch) parts.forEach((_, i) => code.number(SEEN + 4 * i).get(local[i]).store())
  else {
    // Asked to stop when the program looks at the button? Leave before anything changes.
    wire(cpu.looking).get(UNTIL_LOOKING).and().if()
    save()
    code.get(TICKS).return().end()
  }

  // The tick: memory takes its bytes, and every flip-flop takes its next bit, all at once.
  const { store } = cpu
  wire(store.on).if()
  const [at, bytes] = [code.variable(), code.variable()]
  memoryAt(store.address)
  code.set(at).number(0)
  store.bytes.forEach((b, i) => wire(b).number(0xff << (8 * i)).times().or())
  code.set(bytes)
  code.get(at).get(at).load().get(bytes).number(-1).xor().and()
  bus(store.data)
  code.get(bytes).and().or().store().end()
  for (const { next } of flops) bus(next)
  for (const { i } of flops.toReversed()) code.set(local[i])

  if (!watch) code.get(TICKS).number(1).minus().keep(TICKS).again().end()
  save()
  if (!watch) code.number(0)
  return code
}

type Group = { how: "move" | "fan" | "mirror"; part: number; by: number; to: number[] }
/** Sorts a bus into as few pieces as it takes: wires that moved the same way, came from one wire, or were mirrored. */
function groups(wires: Bus): Group[] {
  let left = wires.map((w, to) => ({ ...w, to })).filter((w) => w.part >= 0)
  const found: Group[] = []
  while (left.length) {
    const ways = new Map<string, Group>()
    for (const { part, lane, to } of left)
      for (const [how, by] of [["move", to - lane], ["fan", lane], ["mirror", to + lane]] as const) {
        const key = `${how} ${part} ${by}`
        const way = ways.get(key) ?? { how, part, by, to: [] }
        way.to.push(to)
        ways.set(key, way)
      }
    const best = [...ways.values()].reduce((x, y) => (y.to.length > x.to.length ? y : x))
    found.push(best)
    left = left.filter((w) => !best.to.includes(w.to))
  }
  return found
}
