/**
 * The whole computer is made of one part: NAND. Its output is 0 only when both inputs are 1.
 *
 * A Bus is 32 wires side by side. `nand(a, b)` puts down up to 32 NAND gates, one for each
 * pair of wires. Everything else in this file either calls nand, or only moves wires about.
 * Moving wires costs no gates.
 */

/** Wires leaving some part, rearranged. Wire i of the bus is `wires[i]`. */
export type Bus = readonly Wire[]
/** Output number `lane` of part number `part`. The constants 0 and 1 are part -1. */
export type Wire = { readonly part: number; readonly lane: number }

export type Nand = { kind: "nand"; block: string; name: string; width: number; a: Bus; b: Bus }
/** Flip-flops: each remembers one bit until the next tick, then takes `next`. */
export type Flops = { kind: "flops"; block: string; name: string; width: number; next: Bus; reset: number }
/** Wires that come from outside the gates: the memory and the button. */
export type Input = { kind: "input"; block: string; name: string; width: number; from: Source }
export type Source =
  | { is: "code"; address: Bus } // the memory's answer when asked for an instruction
  | { is: "data"; address: Bus } // the memory's answer when asked for data
  | { is: "button" }
export type Part = Nand | Flops | Input

export const ZERO: Wire = { part: -1, lane: 0 }
export const ONE: Wire = { part: -1, lane: 1 }

export class Circuit {
  readonly parts: Part[] = []
  private block = ""
  private words = ""

  /** Parts made inside belong to this block, which is how the chip is laid out and named. */
  inside<T>(block: string, make: () => T): T {
    const before = this.block
    this.block = block
    const made = make()
    this.block = before
    return made
  }

  /** What the gates made inside are for, in a few words. */
  label<T>(label: string, make: () => T): T {
    const before = this.words
    this.words = label
    const made = make()
    this.words = before
    return made
  }

  private add(part: Part): Bus {
    const index = this.parts.push(part) - 1
    return Array.from({ length: part.width }, (_, lane) => ({ part: index, lane }))
  }

  nand(a: Bus, b: Bus): Bus {
    if (a.length !== b.length) throw new Error(`nand of ${a.length} and ${b.length} wires`)
    return this.add({ kind: "nand", block: this.block, name: this.words, width: a.length, a, b })
  }

  /** The value now. Say what comes next with `connect`. */
  flops(name: string, width: number, reset = 0): Bus {
    return this.add({ kind: "flops", block: this.block, name, width, next: [], reset })
  }
  connect(flops: Bus, next: Bus) {
    const part = this.parts[flops[0].part]
    if (part.kind !== "flops" || next.length !== part.width) throw new Error("connect wants flops")
    part.next = next
  }
  input(name: string, width: number, from: Source): Bus {
    return this.add({ kind: "input", block: this.block, name, width, from })
  }

  // ---- The usual gates, each made of NANDs

  not(a: Bus) {
    return this.nand(a, a)
  }
  and(a: Bus, b: Bus) {
    return this.not(this.nand(a, b))
  }
  or(a: Bus, b: Bus) {
    return this.nand(this.not(a), this.not(b))
  }
  xor(a: Bus, b: Bus) {
    const n = this.nand(a, b)
    return this.nand(this.nand(a, n), this.nand(b, n))
  }
  /** `one` where the choice is 1, `zero` where it is 0. */
  mux(choice: Wire, zero: Bus, one: Bus, notChoice: Wire = this.not([choice])[0]) {
    const w = zero.length
    return this.nand(this.nand(zero, fan(notChoice, w)), this.nand(one, fan(choice, w)))
  }
  /** Is any wire 1? Halves the wires each round. */
  any(a: Bus): Wire {
    while (a.length > 1) {
      const half = Math.ceil(a.length / 2)
      const low = a.slice(0, half)
      const high = pad(a.slice(half), half)
      a = this.or(low, high)
    }
    return a[0]
  }
  /** Are all of these 1? */
  all(...wires: Wire[]): Wire {
    while (wires.length > 1) {
      const next: Wire[] = []
      for (let i = 0; i < wires.length; i += 2)
        next.push(i + 1 < wires.length ? this.and([wires[i]], [wires[i + 1]])[0] : wires[i])
      wires = next
    }
    return wires[0]
  }
}

// ---- Wiring only

/** One wire to every place. */
export const fan = (wire: Wire, width: number): Bus => Array.from({ length: width }, () => wire)
export const pad = (a: Bus, width: number, fill: Wire = ZERO): Bus =>
  Array.from({ length: width }, (_, i) => a[i] ?? fill)
/** Every wire moves `by` places up. Zeros come in at the bottom. */
export const up = (a: Bus, by: number): Bus => a.map((_, i) => a[i - by] ?? ZERO)
/** Every wire moves `by` places down, and `fill` comes in at the top. */
export const down = (a: Bus, by: number, fill: Wire): Bus => a.map((_, i) => a[i + by] ?? fill)
export const flip = (a: Bus): Bus => [...a].reverse()
export const constant = (value: number, width: number): Bus =>
  Array.from({ length: width }, (_, i) => ((value >>> i) & 1 ? ONE : ZERO))
