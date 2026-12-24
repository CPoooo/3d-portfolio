import { gameAudio, type Speaker } from "../audio"
import { clamp } from "./math"
import type { Fold } from "./sim"

/** The engine and the wind of a drift. Both run all the time, at no volume, until `run` turns them up. */
function startHum({ ctx, out, noise }: Speaker) {
  const flap = ctx.createOscillator()
  flap.type = "sawtooth"
  const soft = ctx.createBiquadFilter()
  soft.type = "lowpass"
  soft.frequency.value = 520
  const flapGain = ctx.createGain()
  flapGain.gain.value = 0
  flap.connect(soft).connect(flapGain).connect(out)
  const src = ctx.createBufferSource()
  src.buffer = noise
  src.loop = true
  const wind = ctx.createBiquadFilter()
  wind.type = "bandpass"
  wind.Q.value = 2.4
  const windGain = ctx.createGain()
  windGain.gain.value = 0
  src.connect(wind).connect(windGain).connect(out)
  flap.start()
  src.start()
  return { flap, flapGain, wind, windGain }
}

/**
 * Every sound is made here from tones and noise, after the first tap, and
 * only while sound is on. The engine is a bit of card flapping in spokes.
 */
export function createSound(on: boolean) {
  const audio = gameAudio({ on, volume: 0.5 })
  let hum: ReturnType<typeof startHum> | null = null

  function tone(freq: number, start: number, length: number, volume: number, type: OscillatorType = "triangle", to = freq) {
    const s = audio.live()
    if (!s) return
    const { ctx, out } = s
    const t = ctx.currentTime + start
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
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
    const s = audio.live()
    if (!s) return
    const { ctx, out, noise } = s
    const t = ctx.currentTime + start
    const src = ctx.createBufferSource()
    src.buffer = noise
    const band = ctx.createBiquadFilter()
    band.type = "bandpass"
    band.Q.value = 1.1
    band.frequency.setValueAtTime(freq, t)
    band.frequency.exponentialRampToValueAtTime(to, t + length)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0008, t + length)
    src.connect(band).connect(gain).connect(out)
    src.start(t, Math.random() * 0.4)
    src.stop(t + length)
  }

  return {
    wake: audio.wake,
    set(value: boolean) {
      audio.setOn(value)
      audio.wake()
    },
    /** The running sounds, set once a frame. They fade by themselves if the frames stop. */
    run(speed: number, drift: number, boost: boolean) {
      const s = audio.live()
      if (!s) return
      hum ??= startHum(s)
      const t = s.ctx.currentTime
      const live = (param: AudioParam, value: number) => {
        param.cancelScheduledValues(t)
        param.setTargetAtTime(value, t, 0.04)
        param.setTargetAtTime(0, t + 0.3, 0.06)
      }
      hum.flap.frequency.setTargetAtTime(26 + speed * 3.2 + (boost ? 24 : 0), t, 0.05)
      live(hum.flapGain.gain, speed > 0.5 ? 0.05 + clamp(speed / 25, 0, 1) * 0.05 : 0)
      hum.wind.frequency.setTargetAtTime(700 + drift * 1500, t, 0.04)
      live(hum.windGain.gain, drift > 0 ? 0.16 : 0)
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
    hush: audio.setPaused,
    close: audio.close,
  }
}
