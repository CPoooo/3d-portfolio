import type { TideEvent } from "./sim"

/**
 * Every sound is made here from tones and filtered noise. Nothing is created
 * until sound is on, and the first call comes from a tap or a key.
 */
export type Sound = {
  set(on: boolean): void
  hold(paused: boolean): void
  play(event: TideEvent): void
  /** The sea's hush follows the water line, 0 to 1. */
  sea(level: number): void
  stop(): void
}

/** A bright five-note ladder. A chain climbs it. */
const LADDER = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5]

export function createSound(): Sound {
  let on = false
  let paused = false
  let ctx: AudioContext | null = null
  let out: GainNode
  let hush: GainNode
  let noise: AudioBuffer

  function wake(): AudioContext | null {
    if (!on || paused) return null
    if (!ctx) {
      try {
        ctx = new AudioContext()
      } catch {
        on = false
        return null
      }
      out = ctx.createGain()
      out.gain.value = 0.5
      out.connect(ctx.destination)
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const loop = ctx.createBufferSource()
      loop.buffer = noise
      loop.loop = true
      const soft = ctx.createBiquadFilter()
      soft.type = "lowpass"
      soft.frequency.value = 520
      hush = ctx.createGain()
      hush.gain.value = 0
      loop.connect(soft).connect(hush).connect(out)
      loop.start()
    }
    // An iPhone calls it "interrupted" after a call or a locked screen, so ask for anything but running.
    if (ctx.state !== "running") void ctx.resume().catch(() => {})
    return ctx
  }

  function tone(from: number, to: number, length: number, volume: number, type: OscillatorType = "triangle", delay = 0) {
    const t = ctx!.currentTime + delay
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + length)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    osc.connect(gain).connect(out)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }

  function rustle(from: number, to: number, length: number, volume: number, q = 1) {
    const t = ctx!.currentTime
    const source = ctx!.createBufferSource()
    source.buffer = noise
    const band = ctx!.createBiquadFilter()
    band.type = "bandpass"
    band.Q.value = q
    band.frequency.setValueAtTime(from, t)
    band.frequency.exponentialRampToValueAtTime(to, t + length)
    const gain = ctx!.createGain()
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    source.connect(band).connect(gain).connect(out)
    source.start(t, Math.random())
    source.stop(t + length + 0.02)
  }

  return {
    set(next) {
      on = next
      if (on) wake()
      else void ctx?.suspend().catch(() => {})
    },
    hold(next) {
      paused = next
      if (paused) void ctx?.suspend().catch(() => {})
      else wake()
    },
    sea(level) {
      if (ctx && on && !paused) hush.gain.setTargetAtTime(0.03 + level * 0.16, ctx.currentTime, 0.25)
    },
    play(e) {
      if (!wake()) return
      if (e.type === "throw") tone(240, 150, 0.06, 0.05, "sine")
      else if (e.type === "hit") rustle(2400, 1400, 0.05, 0.14)
      else if (e.type === "tink") tone(1900, 1750, 0.07, 0.06, "sine")
      else if (e.type === "pop") {
        const note = LADDER[Math.min(LADDER.length - 1, e.chain - 1)]
        rustle(3200, 900, 0.13, 0.26, 0.7)
        tone(note, note * 1.01, 0.18, 0.16)
        if (e.stranded) tone(note * 2, note * 2, 0.22, 0.07, "sine", 0.05)
        if (e.kind === "whale") LADDER.slice(2, 8).forEach((n, i) => tone(n, n, 0.4, 0.12, "triangle", 0.1 + i * 0.09))
      } else if (e.type === "burst") rustle(900, 200, 0.3, 0.5, 0.6)
      else if (e.type === "bite") {
        tone(150, 55, 0.3, 0.4)
        rustle(500, 160, 0.28, 0.4)
      } else if (e.type === "breach") {
        rustle(300, 1200, 1.3, 0.6, 0.5)
        ;[440, 392, 330, 262].forEach((n, i) => tone(n, n * 0.97, 0.35, 0.16, "triangle", i * 0.17))
      } else if (e.type === "undertow") {
        rustle(1800, 180, 0.9, 0.7, 0.8)
        tone(320, 60, 0.8, 0.22, "sine")
      } else if (e.type === "charged") [784, 988, 1175].forEach((n, i) => tone(n, n, 0.16, 0.1, "sine", i * 0.06))
      else if (e.type === "wave") [523, 659].forEach((n, i) => tone(n, n, 0.2, 0.1, "triangle", i * 0.1))
      else if (e.type === "clear") [523, 659, 784, 1047].forEach((n, i) => tone(n, n, 0.28, 0.13, "triangle", i * 0.09))
    },
    stop() {
      on = false
      void ctx?.close().catch(() => {})
      ctx = null
    },
  }
}
