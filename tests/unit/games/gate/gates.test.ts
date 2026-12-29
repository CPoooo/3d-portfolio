import { gunzipSync } from "node:zlib"
import { describe, expect, it, test } from "vitest"
import { buildCpu } from "@/games/gate/cpu"
import { Engine, RAM_BYTES, type Break } from "@/games/gate/engine"
import { random } from "./random"
import riscvTests from "./riscv-tests.json"
import { Slow } from "./slow"

const cpu = buildCpu()
const { parts } = cpu.circuit

it("is made of NANDs, flip-flops and outside wires, and every NAND comes after its inputs", () => {
  parts.forEach((p, i) => {
    expect(p.width >= 1 && p.width <= 32).toBe(true)
    if (p.kind === "nand") expect([...p.a, ...p.b].every((w) => w.part < i)).toBe(true)
    if (p.kind === "flops") expect(p.next).toHaveLength(p.width)
  })
})

/** Runs both computers side by side. Says where they first differ, or nothing. */
function difference(seed: number, ticks: number, broken: Break[]) {
  const next = random(seed)
  const fast = new Engine(cpu)
  const slow = new Slow(cpu, broken)
  // Nonsense programs: most of the words are real opcodes with nonsense around them.
  const opcodes = [0x03, 0x23, 0x63, 0x6f, 0x67, 0x37, 0x17, 0x13, 0x33]
  const word = () => (next() % 8 ? (next() & ~127) | opcodes[next() % 9] : next())
  const program = new Uint8Array(new Uint32Array(RAM_BYTES / 4).map(word).buffer)
  fast.reset(program)
  fast.wire(broken)
  slow.ram.set(program)
  for (let t = 0; t < ticks; t++) {
    slow.button = next() % 2
    fast.press(slow.button === 1)
    fast.step()
    slow.step()
    for (let i = 0; i < parts.length; i++)
      for (let lane = 0; lane < parts[i].width; lane++)
        if (((fast.seen[i] >>> lane) & 1) !== slow.wires[i][lane])
          return `tick ${t}, part ${i} (${parts[i].name}), lane ${lane}`
  }
  return Buffer.compare(fast.ram, slow.ram) ? "memory" : undefined
}

describe("working out 32 gates at once", () => {
  it("gives what one at a time gives, on every wire", () => {
    for (let seed = 1; seed <= 4; seed++) expect(difference(seed, 120, [])).toBeUndefined()
  })
  it("does so with gates broken too", () => {
    const next = random(99)
    const nands = parts.flatMap((p, i) => (p.kind === "nand" ? [{ i, width: p.width }] : []))
    for (let seed = 1; seed <= 8; seed++) {
      const { i, width } = nands[next() % nands.length]
      const at = next() % 2 ? 1 : 0
      expect(difference(seed, 40, [{ part: i, lane: next() % width, at }])).toBeUndefined()
    }
  })
  it("ends in the same place whether it runs or steps", () => {
    const [a, b] = [official("st_ld"), official("st_ld")]
    a.run(500)
    for (let i = 0; i < 500; i++) b.step()
    expect(a.state).toEqual(b.state)
    expect(Buffer.compare(a.ram, b.ram)).toBe(0)
  })
})

/**
 * One of the official RISC-V tests, ready to run. They begin by setting up interrupts, which
 * this processor doesn't have, and then jump past an MRET. So it starts right after that.
 */
function official(name: keyof typeof riscvTests) {
  const program = new Uint8Array(RAM_BYTES)
  program.set(gunzipSync(Buffer.from(riscvTests[name], "base64")))
  const MRET = 0x30200073
  const start = new Uint32Array(program.buffer).indexOf(MRET) + 1
  if (!start) throw new Error(`${name} has no MRET`)
  const e = new Engine(cpu)
  e.reset(program)
  e.state[cpu.pc[0].part] = 0x8000_0000 + 4 * start
  return e
}
const names = Object.keys(riscvTests) as (keyof typeof riscvTests)[]
// Loads and stores that straddle two words. The standard leaves those optional.
const OPTIONAL = ["ma_data"]
test.each(names.filter((n) => !OPTIONAL.includes(n)))("passes the official test %s", (name) => {
  const e = official(name)
  const ECALL = 0x73
  let ticks = 0
  do e.step()
  while (e.value(cpu.instruction) !== ECALL && ++ticks < 20_000)
  // A test says it passed by calling out with 1 in gp and 0 in a0.
  expect([e.value(cpu.registers[3]), e.value(cpu.registers[10])]).toEqual([1, 0])
})
