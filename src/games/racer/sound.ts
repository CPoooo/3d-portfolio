import { clamp } from "./math"
import type { Fold } from "./sim"

/**
 * Every sound is made here from tones and noise, after the first tap, and
 * only while sound is on. The engine is a bit of card flapping in spokes.
 */
export function createSound(on: boolean) {
  let audio: AudioContext | null = null
  let out: GainNode
  let hum: { flap: OscillatorNode; flapGain: GainNode; wind: BiquadFilterNode; windGain: GainNode } | null = null
  let noise: AudioBuffer
  let enabled = on
  /** True while the game is paused: nothing may sound, whatever is switched on. */
  let hushed = false

  /** Call from a tap or key press: browsers allow sound only then. */
  function wake() {
    if (!enabled || hushed) return
    if (!audio) {
      try {
        audio = new AudioContext()
      } catch {
        return
      }
      out = audio.createGain()
      out.gain.value = 0.5
      out.connect(audio.destination)
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (audio.state === "suspended") void audio.resume().catch(() => {})
  }

  function tone(freq: number, start: number, length: number, volume: number, type: OscillatorType = "triangle", to = freq) {
    if (!audio || !enabled) return
    const t = audio.currentTime + start
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + length)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0008, t + length)
    osc.connect(gain).connect(out)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }

  function rustle(freq: number, length: number, volume: number, start = 0, to = freq) {
    if (!audio || !enabled) return
    const t = audio.currentTime + start
    const src = audio.createBufferSource()
    src.buffer = noise
    const band = audio.createBiquadFilter()
    band.type = "bandpass"
    band.Q.value = 1.1
    band.frequency.setValueAtTime(freq, t)
    band.frequency.exponentialRampToValueAtTime(to, t + length)
    const gain = audio.createGain()
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0008, t + length)
    src.connect(band).connect(gain).connect(out)
    src.start(t, Math.random() * 0.4)
    src.stop(t + length)
  }

  function startHum() {
    if (!audio || hum) return
    const flap = audio.createOscillator()
    flap.type = "sawtooth"
    const soft = audio.createBiquadFilter()
    soft.type = "lowpass"
    soft.frequency.value = 520
    const flapGain = audio.createGain()
    flapGain.gain.value = 0
    flap.connect(soft).connect(flapGain).connect(out)
    const src = audio.createBufferSource()
    src.buffer = noise
    src.loop = true
    const wind = audio.createBiquadFilter()
    wind.type = "bandpass"
    wind.Q.value = 2.4
    const windGain = audio.createGain()
    windGain.gain.value = 0
    src.connect(wind).connect(windGain).connect(out)
    flap.start()
    src.start()
    hum = { flap, flapGain, wind, windGain }
  }

  return {
    wake,
    set(value: boolean) {
      enabled = value
      if (value) wake()
      else if (audio) void audio.suspend().catch(() => {})
    },
    /** The running sounds, set once a frame. They fade by themselves if the frames stop. */
    run(speed: number, drift: number, boost: boolean) {
      if (!audio || !enabled) return
      startHum()
      const t = audio.currentTime
      const live = (param: AudioParam, value: number) => {
        param.cancelScheduledValues(t)
        param.setTargetAtTime(value, t, 0.04)
        param.setTargetAtTime(0, t + 0.3, 0.06)
      }
      hum!.flap.frequency.setTargetAtTime(26 + speed * 3.2 + (boost ? 24 : 0), t, 0.05)
      live(hum!.flapGain.gain, speed > 0.5 ? 0.05 + clamp(speed / 25, 0, 1) * 0.05 : 0)
      hum!.wind.frequency.setTargetAtTime(700 + drift * 1500, t, 0.04)
      live(hum!.windGain.gain, drift > 0 ? 0.16 : 0)
    },
    tick: () => tone(392, 0, 0.12, 0.25),
    go: () => tone(784, 0, 0.32, 0.3),
    gold: () => tone(1318, 0, 0.09, 0.12, "sine"),
    fold(fold: Fold, streak: number) {
      if (fold === "crumpled") {
        for (let i = 0; i < 4; i++) rustle(900 - i * 120, 0.09, 0.5, i * 0.05)
        tone(170, 0, 0.25, 0.2, "triangle", 90)
      } else if (fold === "crisp") {
        const up = 2 ** (Math.min(streak - 1, 5) / 6)
        rustle(3200, 0.07, 0.6)
        tone(523 * up, 0.01, 0.16, 0.26)
        tone(784 * up, 0.08, 0.26, 0.26)
        rustle(500, 0.5, 0.3, 0.03, 2200)
      } else rustle(1400, 0.06, 0.25)
    },
    wall: (hard: number) => rustle(420, 0.12, clamp(hard / 14, 0.15, 0.6)),
    jump: () => tone(300, 0, 0.45, 0.16, "sine", 720),
    land: () => rustle(260, 0.16, 0.7),
    lap: (best: boolean) => (best ? [659, 831, 988, 1319] : [659, 831]).forEach((f, i) => tone(f, i * 0.08, 0.22, 0.2)),
    finish: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 0.22)),
    hush(value: boolean) {
      hushed = value
      // Never makes the first sound: that waits for a tap or a key.
      if (audio && !value) wake()
      else if (audio) void audio.suspend().catch(() => {})
    },
    close() {
      if (audio) void audio.close().catch(() => {})
      audio = hum = null
      enabled = false
      hushed = true
    },
  }
}
export type Sound = ReturnType<typeof createSound>
