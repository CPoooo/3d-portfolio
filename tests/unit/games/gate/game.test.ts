import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import { Computer, PICTURE, program, TICKS_A_PICTURE } from "@/games/gate/computer"
import { lay } from "@/games/gate/layout"
import { WRECKS } from "@/games/gate/wrecks"
import { findVisor } from "@/games/gate/dive"

const middle = () => 0.5
/** How high the explorer's visor is, in the picture that is on the screen. */
const visor = (c: Computer) =>
  findVisor(c.engine.ram.subarray(PICTURE.at, PICTURE.at + PICTURE.width * PICTURE.height)) ?? NaN
/** The game plays itself until the first press. After it, nothing is near for a while. */
function playing() {
  const c = new Computer()
  c.press(true)
  c.press(false)
  // That press was a jump too. Wait until it's back on the ground.
  for (let i = 0; i < 36; i++) c.picture(middle)
  return c
}
/** How many pixels a press lifts the explorer. */
function jump(c: Computer) {
  const ground = visor(c)
  c.press(true)
  c.press(false)
  let top = ground
  for (let i = 0; i < 24; i++) {
    c.picture(middle)
    top = Math.min(top, visor(c))
  }
  return ground - top
}

describe("the game on the gates", () => {
  it("draws every picture in time and never writes over its own code", () => {
    const c = new Computer()
    let slowest = 0
    for (let i = 0; i < 600; i++) {
      const patience = 60_000
      slowest = Math.max(slowest, patience - c.engine.runUntilLooking(patience))
      c.engine.step()
    }
    expect(slowest).toBeLessThan(TICKS_A_PICTURE * 1.05)
    expect(Buffer.compare(c.engine.ram.subarray(0, PICTURE.at), program().subarray(0, PICTURE.at))).toBe(0)
  })

  /**
   * The digest was made by a separate RISC-V emulator that runs instructions and knows nothing
   * of gates: where the program is and all 31 registers, before each instruction. If the game
   * changes, make it again (see docs/specs/45-down-to-one-gate.md).
   */
  it("agrees with a separate emulator on every register for the whole first picture", () => {
    const { cpu, engine } = new Computer()
    const digest = createHash("sha256")
    let steps = 0
    while (steps < 60_000) {
      engine.step()
      if (engine.value([cpu.looking])) break
      digest.update(Uint32Array.from([cpu.pc, ...cpu.registers.slice(1)], (r) => engine.value(r)))
      steps++
    }
    expect([steps, digest.digest("hex")]).toEqual([
      26_171,
      "0fff5b1f2b30eefa838f9bfea05f50c3cad02c7cffbfccabedba56d88b761810",
    ])
  })
})

describe("the button", () => {
  it("makes the explorer jump, even for a tap shorter than a picture", () => {
    expect(jump(playing())).toBeGreaterThan(8)
  })
  it("does nothing once its one gate is broken", () => {
    const c = playing()
    c.break(c.cpu.buttonGate)
    expect(jump(c)).toBe(0)
  })
  it("works again once the gate is mended", () => {
    const c = playing()
    c.break(c.cpu.buttonGate)
    c.picture(middle)
    c.mend()
    expect(jump(c)).toBeGreaterThan(8)
  })
  it("is looked at in the very tick that skipping ahead stops at", () => {
    const c = playing()
    expect(c.skipToLook()).toBe(true)
    expect(c.says(c.cpu.looking)).toBe(1)
  })
})

describe("breaking it", () => {
  const picture = (c: Computer) => c.engine.ram.slice(PICTURE.at, PICTURE.at + PICTURE.width * PICTURE.height)
  const share = (a: Uint8Array, b: Uint8Array) => a.reduce((n, v, i) => n + (v === b[i] ? 0 : 1), 0) / a.length
  const chip = lay(new Computer().cpu.circuit)

  it.each(WRECKS.map((gate, i) => ({ gate, i })))("makes a mess you can see, from gate $i on the list", ({ gate, i }) => {
    const [whole, wrecked] = [playing(), playing()]
    for (let k = 0; k < i; k++) wrecked.wreck()
    expect(wrecked.wreck()).toBe(gate)
    expect(chip.find(gate)).toBeTruthy()
    let least = 1
    for (let k = 1; k <= 90; k++) {
      whole.picture(middle)
      wrecked.picture(middle)
      // It goes on drawing: a mess that moves, not a page that hangs.
      expect(wrecked.pictureIsWhole).toBe(true)
      if (k > 5) least = Math.min(least, share(picture(whole), picture(wrecked)))
    }
    expect(least).toBeGreaterThan(0.02)
  })
  it("goes on from where it was once it's mended, whichever gate it was", () => {
    const [whole, wrecked] = [playing(), playing()]
    for (let i = 0; i < WRECKS.length; i++) {
      for (let k = 0; k < 2; k++) wrecked.wreck()
      for (let k = 0; k < 12; k++) wrecked.picture(middle)
      wrecked.mend()
      for (let k = 0; k < 8; k++) {
        whole.picture(middle)
        wrecked.picture(middle)
      }
      expect(share(picture(whole), picture(wrecked)), `after ${i}`).toBe(0)
    }
  })
})
