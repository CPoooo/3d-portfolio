/**
 * A RISC-V processor (RV32I) that finishes one instruction every tick.
 *
 * Read it top to bottom: fetch, decode, read registers, calculate, use memory, write back.
 * It has no interrupts and no multiply. ECALL, EBREAK and FENCE do nothing.
 */
import { Circuit, constant, down, fan, flip, pad, up, ONE, ZERO, type Bus, type Wire } from "./hdl"

/** Where a program starts. Reading any address with bit 30 set and bit 31 clear, like 0x4000_0000, reads the button. */
export const START = 0x8000_0000

export type Cpu = {
  circuit: Circuit
  pc: Bus
  instruction: Bus
  /** Registers 0 to 31. Register 0 is no part at all, only zeros. */
  registers: Bus[]
  /** What the memory is told to write, if `on` is 1. */
  store: { on: Wire; address: Bus; data: Bus; bytes: Bus }
  /** 1 while the program is asking about the button. */
  looking: Wire
  button: Wire
  /** The first gate the button's wire reaches. */
  buttonGate: Wire
}

export function buildCpu(): Cpu {
  const c = new Circuit()
  const make = <T>(block: string, label: string, parts: () => T) => c.inside(block, () => c.label(label, parts))
  /** v where `on` is 1, else all ones: the first half of "choose one of these". */
  const gate = (v: Bus, on: Wire) => c.nand(v, fan(on, v.length))

  // ---- Fetch: the program counter says where the next instruction is.
  const pc = c.inside("Program counter", () => c.flops("program counter", 32, START))
  const instruction = c.inside("Decoder", () => c.input("instruction", 32, { is: "code", address: pc }))
  const field = (high: number, low: number) => instruction.slice(low, high + 1)
  const rd = field(11, 7)
  const f3 = field(14, 12)

  // ---- Decode: what kind of instruction is it?
  const d = make("Decoder", "what kind of instruction?", () => {
    const off = c.not(field(6, 0))
    /** Do the lowest seven bits spell this? */
    const is = (opcode: number) => c.all(...off.map((n, i) => ((opcode >> i) & 1 ? instruction[i] : n)))
    const load = is(0b0000011)
    const store = is(0b0100011)
    const branch = is(0b1100011)
    const jal = is(0b1101111)
    const jalr = is(0b1100111)
    const lui = is(0b0110111)
    const auipc = is(0b0010111)
    const mathNumber = is(0b0010011) // a register and a number
    const mathRegister = is(0b0110011) // two registers
    const math = c.any([mathNumber, mathRegister])
    const jump = c.any([jal, jalr])
    const upper = c.any([lui, auipc])
    const n3 = c.not(f3)
    return {
      load, store, branch, jal, jump, math, mathNumber, upper, n3,
      formI: c.any([load, jalr, mathNumber]),
      notLui: c.not([lui])[0],
      usePc: c.any([auipc, jal, branch]),
      useNumber: c.not([mathRegister])[0],
      subtract: c.all(mathRegister, instruction[30], ...n3),
      writes: c.any([math, load, jump, upper]),
      isLess: c.all(math, n3[2], f3[1]),
      isXor: c.all(math, f3[2], n3[1], n3[0]),
      isOr: c.all(math, f3[2], f3[1], n3[0]),
      isAnd: c.all(math, f3[2], f3[1], f3[0]),
      isShift: c.all(math, n3[1], f3[0]),
    }
  })

  // ---- The number written inside the instruction. Its bits are scattered, in five ways.
  const number = make("Number", "number inside the instruction", () => {
    const sign = instruction[31]
    const I = pad(field(31, 20), 32, sign)
    const S = pad([...field(11, 7), ...field(31, 25)], 32, sign)
    const B = pad([ZERO, ...field(11, 8), ...field(30, 25), instruction[7]], 32, sign)
    const U = [...fan(ZERO, 12), ...field(31, 12)]
    const J = pad([ZERO, ...field(30, 21), instruction[20], ...field(19, 12)], 32, sign)
    const one = c.nand(gate(I, d.formI), gate(S, d.store))
    const two = c.nand(gate(B, d.branch), gate(U, d.upper))
    return c.nand(c.not(c.or(one, two)), gate(J, d.jal))
  })

  // ---- Registers: 31 numbers the program is working with.
  const all = Array.from({ length: 32 }, (_, i) => i)
  const bank = (i: number) => `Registers ${i & 24} to ${(i & 24) + 7}`
  const registers = all.map((i) => (i ? c.inside(bank(i), () => c.flops(`register ${i}`, 32)) : constant(0, 32)))
  /** Halves the choices five times, like a knockout cup. */
  const read = (which: Bus, label: string) => {
    const nots = make("Register read", label, () => c.not(which))
    let left = registers
    which.forEach((bit, round) => {
      left = Array.from({ length: left.length / 2 }, (_, k) =>
        make(round < 3 ? bank(k << (round + 1)) : "Register read", label, () =>
          c.mux(bit, left[2 * k], left[2 * k + 1], nots[round])
        )
      )
    })
    return left[0]
  }
  const a = read(field(19, 15), "read the first register")
  const b = read(field(24, 20), "read the second register")

  // ---- Calculate.
  const x = make("Operands", "first number", () => c.and(c.mux(d.usePc, a, pc), fan(d.notLui, 32)))
  const y = make("Operands", "second number", () => c.mux(d.useNumber, b, number))
  const sum = make("Adder", "add", () => add(c, x, c.xor(y, fan(d.subtract, 32)), d.subtract).sum)

  const shifted = make("Shifter", "shift", () => {
    const left = d.n3[2]
    const by = y.slice(0, 5)
    const byNot = c.not(by)
    const fill = c.all(instruction[30], x[31], f3[2])
    // Shifting left is shifting right in a mirror.
    let v = c.mux(left, x, flip(x), f3[2])
    by.forEach((bit, i) => (v = c.mux(bit, v, down(v, 1 << i, fill), byNot[i])))
    return c.mux(left, v, flip(v), f3[2])
  })

  const compare = make("Compare", "compare", () => {
    const other = c.mux(d.mathNumber, b, number)
    const difference = add(c, a, c.not(other), ONE)
    const below = c.not([difference.carry])[0]
    const signsDiffer = c.xor([a[31]], [other[31]])[0]
    return {
      below,
      less: c.mux(signsDiffer, [difference.sum[31]], [a[31]])[0],
      same: c.not([c.any(c.xor(a, other))])[0],
    }
  })

  const answer = make("Answer", "choose the answer", () => {
    const both = c.nand(x, y)
    const and = c.not(both)
    const or = c.or(x, y)
    const xor = c.nand(c.nand(x, both), c.nand(y, both))
    const less = c.mux(f3[0], [compare.less], [compare.below])
    const plain = c.not([c.any([d.isLess, d.isXor, d.isOr, d.isAnd, d.isShift])])[0]
    const one = c.nand(gate(sum, plain), gate(pad(less, 32), d.isLess))
    const two = c.nand(gate(xor, d.isXor), gate(or, d.isOr))
    const three = c.nand(gate(and, d.isAnd), gate(shifted, d.isShift))
    return c.or(c.or(one, two), three)
  })

  // ---- Memory: the address is always the adder's sum.
  const button = c.inside("Load", () => c.input("button", 1, { is: "button" }))[0]
  const word = c.inside("Load", () => c.input("memory's reply", 32, { is: "data", address: sum }))
  const looking = make("Load", "is the game asking about the button?", () =>
    c.all(d.load, sum[30], c.not([sum[31]])[0])
  )
  const buttonGate = make("Load", "your button", () => c.nand([button], [looking]))[0]
  const loaded = make("Load", "load", () => {
    const fromMemory = c.nand(word, fan(c.not([looking])[0], 32))
    const reply = c.nand(fromMemory, pad([buttonGate], 32, ONE))
    // Bytes and halves slide down to the bottom.
    const halves = c.mux(sum[1], reply, down(reply, 16, ZERO))
    const bytes = c.mux(sum[0], halves, down(halves, 8, ZERO))
    const asByte = pad(bytes.slice(0, 8), 32, c.all(bytes[7], d.n3[2]))
    const asHalf = pad(bytes.slice(0, 16), 32, c.all(bytes[15], d.n3[2]))
    return c.mux(f3[1], c.mux(f3[0], asByte, asHalf), bytes)
  })
  const store = make("Store", "store", () => {
    const moved = c.mux(sum[0], b, up(b, 8))
    const data = c.mux(sum[1], moved, up(moved, 16))
    const [even, low] = c.not(sum.slice(0, 2))
    const wide = c.any(f3.slice(0, 2)) // more than one byte
    const byte = (half: Wire, place: Wire) => c.any([f3[1], c.all(half, c.any([wide, place]))])
    return { data, bytes: [byte(low, even), byte(low, sum[0]), byte(sum[1], even), byte(sum[1], sum[0])] }
  })

  // ---- The next instruction: the one after this, or somewhere else.
  const after = make("Program counter", "the one after", () => add(c, pc, constant(4, 32), ZERO).sum)
  make("Program counter", "where next?", () => {
    const less = c.mux(f3[1], [compare.less], [compare.below])
    const yes = c.mux(f3[2], [compare.same], less)
    const taken = c.all(d.branch, c.xor(yes, [f3[0]])[0])
    c.connect(pc, c.mux(c.any([taken, d.jump]), after, [ZERO, ...sum.slice(1)]))
  })

  // ---- Write the answer back into a register.
  const back = make("Write back", "write back", () => c.mux(d.jump, c.mux(d.load, answer, loaded), after))
  const chosen = make("Write back", "which register?", () => {
    // 32 detectors, each wired to know its own number.
    const nots = c.not(rd)
    const bit = (k: number) => all.map((i) => ((i >> k) & 1 ? rd[k] : nots[k]))
    return c.and(c.and(c.and(bit(0), bit(1)), c.and(bit(2), bit(3))), c.and(bit(4), fan(d.writes, 32)))
  })
  for (const i of all.slice(1))
    make(bank(i), `keep or replace register ${i}`, () =>
      c.connect(registers[i], c.mux(chosen[i], registers[i], back))
    )

  return {
    circuit: c, pc, instruction, registers, looking, button, buttonGate,
    store: { on: d.store, address: sum, data: store.data, bytes: store.bytes },
  }
}

/**
 * Adds two numbers without waiting for the carry to walk through 32 places. Each round
 * doubles how far every carry has travelled: 1, 2, 4, 8, 16. After five it is home.
 */
function add(c: Circuit, a: Bus, b: Bus, carryIn: Wire) {
  const notBoth = c.nand(a, b)
  const either = c.nand(c.nand(a, notBoth), c.nand(b, notBoth)) // exactly one: passes a carry on
  const both = c.not(notBoth) // makes a carry
  let carry: Bus = [carryIn, ...both.slice(0, 31)] // the carry coming into each place
  let passes: Bus = [ZERO, ...either.slice(0, 31)]
  for (const far of [1, 2, 4, 8, 16]) {
    carry = c.nand(c.not(carry), c.nand(passes, up(carry, far)))
    if (far < 16) passes = c.and(passes, up(passes, far))
  }
  const last = c.nand([either[31]], [carry[31]])
  return { sum: c.xor(either, carry), carry: c.nand([notBoth[31]], last)[0] }
}
