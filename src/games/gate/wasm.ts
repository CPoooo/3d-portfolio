/** Writes WebAssembly by hand: just the few instructions this needs, in the bytes the standard gives them. */

const I32 = 0x7f
const NOTHING = 0x40

/** One function's instructions, in order. WebAssembly works on a stack: `get` puts a value on it, `and` takes two off. */
export class Code {
  readonly bytes: number[] = []
  private locals: number
  readonly given: number

  /** `given` is how many of its variables the caller hands over. */
  constructor(given: number) {
    this.given = this.locals = given
  }
  /** A new variable, by its number. */
  variable() {
    return this.locals++
  }

  private put(...bytes: number[]) {
    this.bytes.push(...bytes)
    return this
  }
  number = (v: number) => this.put(0x41, ...signed(v))
  get = (variable: number) => this.put(0x20, ...unsigned(variable))
  set = (variable: number) => this.put(0x21, ...unsigned(variable))
  /** Sets it and leaves the value on the stack. */
  keep = (variable: number) => this.put(0x22, ...unsigned(variable))
  and = () => this.put(0x71)
  or = () => this.put(0x72)
  xor = () => this.put(0x73)
  minus = () => this.put(0x6b)
  times = () => this.put(0x6c)
  turn = (by: number) => this.number(by).put(0x77)
  /** Moves every bit up, or down if `by` is negative. Zeros come in. */
  shift = (by: number) => (by === 0 ? this : this.number(Math.abs(by)).put(by > 0 ? 0x74 : 0x76))
  only = (mask: number) => ((mask | 0) === -1 ? this : this.number(mask).and())
  /** Takes an address off the stack and puts the word there on it. */
  load = () => this.put(0x28, 2, 0)
  loadAt = (address: number) => this.number(address).load()
  /** Takes a value and, below it, an address. */
  store = () => this.put(0x36, 2, 0)
  if = () => this.put(0x04, NOTHING)
  loop = () => this.put(0x03, NOTHING)
  again = () => this.put(0x0d, 0)
  return = () => this.put(0x0f)
  end = () => this.put(0x0b)

  /** The whole function, with its length in front. */
  finished() {
    const body = [1, ...unsigned(this.locals - this.given), I32, ...this.bytes, 0x0b]
    return [...unsigned(body.length), ...body]
  }
}

/** A program of two functions, `run(ticks, untilLooking)` and `step()`, that share the memory they are given. */
export function assemble(run: Code, step: Code, pages: number): Uint8Array<ArrayBuffer> {
  const text = (s: string) => [s.length, ...[...s].map((ch) => ch.charCodeAt(0))]
  const section = (id: number, ...body: number[]) => [id, ...unsigned(body.length), ...body]
  return new Uint8Array([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...section(1, 2, 0x60, 2, I32, I32, 1, I32, 0x60, 0, 0),
    ...section(2, 1, ...text("e"), ...text("m"), 2, 0, pages),
    ...section(3, 2, 0, 1),
    ...section(7, 2, ...text("run"), 0, 0, ...text("step"), 0, 1),
    ...section(10, 2, ...run.finished(), ...step.finished()),
  ])
}

/** Seven bits to a byte, and the eighth says whether more follow. */
function unsigned(v: number): number[] {
  return v < 128 ? [v] : [(v & 127) | 128, ...unsigned(v >>> 7)]
}
function signed(v: number): number[] {
  v |= 0
  return v >= -64 && v < 64 ? [v & 127] : [(v & 127) | 128, ...signed(v >> 7)]
}
