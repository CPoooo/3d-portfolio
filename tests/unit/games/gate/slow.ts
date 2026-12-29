/** The same computer, one gate at a time and nothing clever. The tests trust this one. */
import type { Bus, Wire } from "@/games/gate/hdl"
import type { Cpu } from "@/games/gate/cpu"
import { RAM_BYTES, type Break } from "@/games/gate/engine"

export class Slow {
  readonly wires: Uint8Array[]
  readonly ram = new Uint8Array(RAM_BYTES)
  button = 0
  private readonly held: Uint8Array[]
  readonly cpu: Cpu
  readonly broken: readonly Break[]

  constructor(cpu: Cpu, broken: readonly Break[] = []) {
    this.cpu = cpu
    this.broken = broken
    this.wires = cpu.circuit.parts.map((p) => new Uint8Array(p.width))
    this.held = cpu.circuit.parts.map((p) =>
      Uint8Array.from({ length: p.width }, (_, i) => (p.kind === "flops" ? (p.reset >>> i) & 1 : 0))
    )
  }
  private read = (w: Wire) => (w.part < 0 ? w.lane : this.wires[w.part][w.lane])
  value = (bus: Bus) => bus.reduce((sum, w, i) => sum + this.read(w) * 2 ** i, 0)

  step() {
    const word = (address: Bus) => {
      const at = this.value(address) % RAM_BYTES
      const start = at - (at % 4)
      return [0, 1, 2, 3].reduce((sum, i) => sum + this.ram[start + i] * 256 ** i, 0)
    }
    this.cpu.circuit.parts.forEach((p, i) => {
      const outside =
        p.kind !== "input" ? 0 : p.from.is === "button" ? this.button : word(p.from.address)
      for (let lane = 0; lane < p.width; lane++) {
        if (p.kind === "nand") this.wires[i][lane] = this.read(p.a[lane]) && this.read(p.b[lane]) ? 0 : 1
        else if (p.kind === "flops") this.wires[i][lane] = this.held[i][lane]
        else this.wires[i][lane] = Math.floor(outside / 2 ** lane) % 2
      }
      for (const b of this.broken) if (b.part === i) this.wires[i][b.lane] = b.at
    })
    this.cpu.circuit.parts.forEach((p, i) => {
      if (p.kind === "flops") p.next.forEach((w, lane) => (this.held[i][lane] = this.read(w)))
    })
    const { store } = this.cpu
    if (this.read(store.on)) {
      const at = this.value(store.address) % RAM_BYTES
      const data = this.value(store.data)
      store.bytes.forEach((b, i) => {
        if (this.read(b)) this.ram[at - (at % 4) + i] = Math.floor(data / 256 ** i) % 256
      })
    }
  }
}
