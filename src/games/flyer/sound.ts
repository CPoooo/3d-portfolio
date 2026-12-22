import type { Wind } from "./flight"

/**
 * Paper, air and a thumb piano, all made on the spot. Nothing exists until
 * sound is on and the visitor presses something in the game.
 */
export type Sound = {
  /** Call from inside a press: browsers only start sound there. */
  wake(): void
  setOn(on: boolean): void
  setPaused(paused: boolean): void
  /** Every frame in flight: how fast the air is, 0 to 1, and which wind. */
  air(rush: number, wind: Wind | null): void
  fold(): void
  open(swoop: number): void
  star(streak: number): void
  sheet(): void
  ride(): void
  crumple(): void
  destroy(): void
}

/** A five-note scale, so any run of stars sounds like a tune. */
const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5]

export function makeSound(startOn: boolean): Sound {
  let on = startOn
  let paused = false
  let ctx: AudioContext | null = null
  let out: GainNode | null = null
  let air: { gain: GainNode; tone: BiquadFilterNode } | null = null
  let noise: AudioBuffer | null = null

  function build() {
    if (ctx || typeof AudioContext === "undefined") return
    ctx = new AudioContext()
    // Starting and stopping take time. When one lands, check it is still what we want.
    ctx.onstatechange = settle
    out = ctx.createGain()
    out.gain.value = 0.9
    out.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const tone = ctx.createBiquadFilter()
    tone.type = "bandpass"
    tone.frequency.value = 400
    tone.Q.value = 0.7
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(tone).connect(gain).connect(out)
    source.start()
    air = { gain, tone }
  }

  function settle() {
    if (!ctx) return
    const wanted = on && !paused
    // Not only "suspended": iPhones also say "interrupted", after a call.
    if (wanted && ctx.state !== "running" && ctx.state !== "closed") void ctx.resume().catch(() => {})
    if (!wanted && ctx.state === "running") void ctx.suspend().catch(() => {})
  }

  const ready = () => (on && !paused && ctx && out ? { ctx, out } : null)

  /** One flick of paper. */
  function flick(pitch: number, loud: number, long: number, delay = 0) {
    const a = ready()
    if (!a || !noise) return
    const t = a.ctx.currentTime + delay
    const source = a.ctx.createBufferSource()
    source.buffer = noise
    const filter = a.ctx.createBiquadFilter()
    filter.type = "bandpass"
    filter.frequency.setValueAtTime(pitch, t)
    filter.frequency.exponentialRampToValueAtTime(pitch * 0.55, t + long)
    filter.Q.value = 1.1
    const gain = a.ctx.createGain()
    gain.gain.setValueAtTime(loud, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + long)
    source.connect(filter).connect(gain).connect(a.out)
    source.start(t, Math.random() * 1.5, long + 0.02)
  }

  function pluck(pitch: number, loud: number, delay = 0) {
    const a = ready()
    if (!a) return
    const t = a.ctx.currentTime + delay
    for (const [times, share, long] of [[1, 1, 0.5], [3.02, 0.22, 0.14]]) {
      const tone = a.ctx.createOscillator()
      tone.type = "sine"
      tone.frequency.value = pitch * times
      const gain = a.ctx.createGain()
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(loud * share, t + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + long)
      tone.connect(gain).connect(a.out)
      tone.start(t)
      tone.stop(t + long + 0.02)
    }
  }

  return {
    wake() {
      if (on) build()
      settle()
    },
    setOn(next) {
      on = next
      settle()
    },
    setPaused(next) {
      paused = next
      settle()
    },
    air(rush, wind) {
      if (!ctx || !air) return
      const t = ctx.currentTime
      air.gain.gain.setTargetAtTime(rush * (wind ? 0.2 : 0.1), t, 0.08)
      air.tone.frequency.setTargetAtTime(wind === "rise" ? 900 : wind === "sink" ? 260 : 380 + rush * 500, t, 0.12)
    },
    fold: () => flick(2600, 0.16, 0.06),
    open: (swoop) => flick(1300 + swoop * 500, 0.14 + swoop * 0.16, 0.1 + swoop * 0.12),
    star: (streak) => pluck(NOTES[Math.min(NOTES.length - 1, Math.max(0, streak - 1))], 0.3),
    sheet() {
      flick(2200, 0.25, 0.08)
      flick(1700, 0.25, 0.1, 0.09)
      ;[523.25, 659.25, 783.99].forEach((n, i) => pluck(n, 0.28, 0.12 + i * 0.07))
    },
    ride: () => [587.33, 880].forEach((n, i) => pluck(n, 0.24, i * 0.08)),
    crumple() {
      for (let i = 0; i < 7; i++) flick(900 + Math.random() * 2600, 0.42 - i * 0.04, 0.05 + Math.random() * 0.05, i * 0.045)
    },
    destroy() {
      on = false
      if (ctx) ctx.onstatechange = null
      void ctx?.close().catch(() => {})
      ctx = out = air = null
    },
  }
}
