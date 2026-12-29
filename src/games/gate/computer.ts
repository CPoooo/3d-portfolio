/**
 * The computer as the page uses it: a button to press, pictures to show, and gates to break.
 *
 * The game draws one picture, then looks at the button, and so on for ever. So a picture is
 * finished at the moment the game looks.
 */
import { buildCpu } from "./cpu"
import { bit, Engine, RAM_BYTES, type Break } from "./engine"
import type { Wire } from "./hdl"
import { wireId } from "./layout"
import { PROGRAM } from "./program"
import { WRECKS } from "./wrecks"

/** Where the picture is in memory: 96 rows of 128 bytes, each the number of a colour. */
export const PICTURE = { at: 0x4000, width: 128, height: 96 } as const
/** About how many ticks one picture takes. */
export const TICKS_A_PICTURE = 26_600
/** A broken game may never look at the button again. After this many ticks, stop waiting. */
const PATIENCE = 60_000

/** The game as it lies in memory when the computer is switched on. */
export function program(): Uint8Array {
  const ram = new Uint8Array(RAM_BYTES)
  for (const [at, base64] of PROGRAM) ram.set(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)), at)
  return ram
}

export class Computer {
  readonly cpu = buildCpu()
  readonly engine = new Engine(this.cpu)
  /** How lit each output looks, 0 to 1: the average of what it said lately. 32 to a part. */
  readonly level: Float32Array
  /** The first gate that hears the button. */
  readonly buttonGate = wireId(this.cpu.buttonGate)
  broken: readonly Break[] = []

  private readonly game = program()
  private held = false
  /** Pressed, and the game hasn't looked yet. A quick tap still counts. */
  private waiting = false
  /** The next tick is the one in which the game looks. */
  private atLook = false
  /** Pictures in a row in which the game never looked. */
  private lost = 0
  private wrecked = 0
  /** The game as it was before it was wrecked. */
  private before?: { ram: Uint8Array; state: Uint32Array; atLook: boolean }

  constructor() {
    this.level = new Float32Array(32 * this.cpu.circuit.parts.length)
    this.engine.reset(this.game)
  }

  /** The picture is whole right now: nothing of the next one is drawn yet. */
  get pictureIsWhole() {
    return this.atLook
  }

  press(down: boolean) {
    this.held = down
    if (down) this.waiting = true
  }

  /** Runs one whole picture, and peeks at every gate somewhere in the middle of it. */
  picture(random: () => number = Math.random) {
    if (this.atLook) this.look()
    this.run(Math.floor(random() * 20_000))
    this.peek(0.13)
    this.atLook = this.untilLook(PATIENCE) > 0
    this.lost = this.atLook ? 0 : this.lost + 1
  }

  /** Runs this many ticks and shows what every gate said in the last one. */
  ticks(count: number, speed: number) {
    if (this.atLook) {
      this.look()
      count--
    }
    this.run(count - 1)
    if (count > 0) this.peek(speed)
  }

  /** Skips ahead to the tick in which the game looks at the button. False if it never does. */
  skipToLook() {
    if (!this.atLook && !this.untilLook(PATIENCE)) return false
    this.look()
    this.light(1)
    return true
  }

  isBroken = (id: number) => this.broken.some((b) => wireId(b) === id)

  /** From now on this gate always says the same. The button's gate goes deaf, others say what they usually don't. */
  break(gate: Wire) {
    const id = wireId(gate)
    const at = id === this.buttonGate || this.level[id] < 0.5 ? 1 : 0
    this.broken = [...this.broken, { ...gate, at }]
    this.engine.wire(this.broken)
  }

  /** Breaks the next of the gates that make a good mess, in place of the last one. Gives that gate. */
  wreck(): Break {
    this.mend()
    this.before = { ram: this.engine.ram.slice(), state: this.engine.state.slice(), atLook: this.atLook }
    const gate = WRECKS[this.wrecked++ % WRECKS.length]
    this.broken = [gate]
    this.engine.wire(this.broken)
    return gate
  }

  mend() {
    this.broken = []
    this.engine.wire(this.broken)
    if (this.before) {
      this.engine.ram.set(this.before.ram)
      this.engine.state.set(this.before.state)
      this.atLook = this.before.atLook
      this.before = undefined
    }
    // A bad gate can make the game write over itself or lose its way. Then it has to start again.
    const code = this.game.subarray(0, PICTURE.at)
    if (this.lost > 3 || code.some((byte, i) => byte !== this.engine.ram[i])) {
      this.engine.reset(this.game)
      this.atLook = false
    }
    this.lost = 0
  }

  /** What an output said in the last tick anyone looked at. */
  says = (wire: Wire) => bit(this.engine.seen, wire)

  private get pressed() {
    return this.held || this.waiting
  }
  private untilLook(ticks: number) {
    this.engine.press(this.pressed)
    return this.engine.runUntilLooking(ticks)
  }
  private look() {
    this.engine.press(this.pressed)
    this.engine.step()
    this.waiting = false
    this.atLook = false
  }
  private run(ticks: number) {
    while (ticks > 0) {
      ticks = this.untilLook(ticks)
      if (ticks > 0) {
        this.look()
        ticks--
      }
    }
  }
  private peek(speed: number) {
    this.engine.press(this.pressed)
    this.engine.step()
    if (this.says(this.cpu.looking)) this.waiting = false
    this.light(speed)
  }
  private light(speed: number) {
    const { level } = this
    const { seen } = this.engine
    for (let part = 0, i = 0; part < seen.length; part++)
      for (let lane = 0; lane < 32; lane++, i++) level[i] += (((seen[part] >>> lane) & 1) - level[i]) * speed
  }
}
