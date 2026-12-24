/**
 * Every sound, made from noise and a few plain waves. No audio files, and no
 * audio at all until sound is on and someone has touched the game.
 */
import type { Tool } from "./world"

/** How loud everything is together. The same as in the other games. */
export const MASTER = 0.5
/**
 * The hiss each material makes while it pours: filter, pitch, and loudness. It lasts as long as a finger does,
 * so it stays low and soft: Cameron found the first sand too loud. sound.test.ts holds the limit.
 */
export const HISS: Record<Tool, { type: BiquadFilterType; pitch: number; q: number; level: number }> = {
  sand: { type: "bandpass", pitch: 1500, q: 0.8, level: 0.05 },
  water: { type: "bandpass", pitch: 560, q: 1.4, level: 0.13 },
  seed: { type: "bandpass", pitch: 2000, q: 3, level: 0.01 },
  stone: { type: "lowpass", pitch: 260, q: 0.8, level: 0.18 },
  fire: { type: "lowpass", pitch: 420, q: 0.6, level: 0.14 },
  rubber: { type: "bandpass", pitch: 1100, q: 1.2, level: 0.05 },
}
/** Hold on, and the hiss sinks to this share of itself, because by then you know you're pouring. */
const HELD = 0.55
/** Five notes that sound fine in any order, because plants bloom when they like. */
const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99]

export function createSound() {
  let on = false
  let audio: AudioContext | null = null
  let master: GainNode
  let hiss: GainNode
  let filter: BiquadFilterNode
  let pouring: Tool | null = null
  let note = 0

  function start() {
    if (!on || audio) return
    try {
      audio = new AudioContext()
    } catch {
      return
    }
    master = audio.createGain()
    master.gain.value = MASTER
    master.connect(audio.destination)
    const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = audio.createBufferSource()
    source.buffer = noise
    source.loop = true
    filter = audio.createBiquadFilter()
    hiss = audio.createGain()
    hiss.gain.value = 0
    source.connect(filter).connect(hiss).connect(master)
    source.start()
  }

  function pluck(pitch: number, level: number, length: number, wave: OscillatorType = "triangle", later = 0, slide = 1) {
    if (!audio) return
    const at = audio.currentTime + later
    const wavey = audio.createOscillator()
    const gain = audio.createGain()
    wavey.type = wave
    wavey.frequency.setValueAtTime(pitch, at)
    wavey.frequency.exponentialRampToValueAtTime(pitch * slide, at + length)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    wavey.connect(gain).connect(master)
    wavey.start(at)
    wavey.stop(at + length + 0.02)
  }

  return {
    set(value: boolean) {
      on = value
      if (!on) void audio?.suspend()
      else if (audio) void audio.resume()
    },
    /** Call from a tap or a key press: browsers only allow sound from there. */
    touch() {
      if (!on) return
      start()
      if (audio?.state === "suspended") void audio.resume()
    },
    /** Which material is pouring now, or null when the finger lifts. */
    pour(tool: Tool | null) {
      if (!audio || !on) return
      if (tool !== pouring) {
        pouring = tool
        const now = audio.currentTime
        hiss.gain.cancelScheduledValues(now)
        if (tool) {
          const { type, pitch, q, level } = HISS[tool]
          filter.type = type
          filter.frequency.setTargetAtTime(pitch, now, 0.02)
          filter.Q.value = q
          hiss.gain.setTargetAtTime(level, now, 0.1)
          hiss.gain.setTargetAtTime(level * HELD, now + 0.8, 0.7)
        } else hiss.gain.setTargetAtTime(0, now, 0.07)
      }
      if (!tool) return
      const dice = Math.random()
      if (tool === "water" && dice < 0.1) pluck(500 + Math.random() * 900, 0.03, 0.07, "sine", 0, 1.7)
      if (tool === "fire" && dice < 0.14) pluck(1200 + Math.random() * 1800, 0.025, 0.025, "square")
      if (tool === "seed" && dice < 0.12) pluck(1500 + Math.random() * 700, 0.04, 0.04, "sine")
      if (tool === "stone" && dice < 0.1) pluck(150 + Math.random() * 90, 0.12, 0.09, "sine", 0, 0.6)
    },
    bloom() {
      if (!on) return
      pluck(NOTES[note++ % NOTES.length], 0.05, 0.5)
    },
    find() {
      if (!on) return
      pluck(587.33, 0.08, 0.35)
      pluck(880, 0.08, 0.6, "triangle", 0.11)
    },
    tip() {
      if (!on) return
      pluck(240, 0.2, 0.55, "triangle", 0, 0.25)
    },
    hush() {
      pouring = null
      if (audio) {
        hiss.gain.cancelScheduledValues(audio.currentTime)
        hiss.gain.value = 0
        void audio.suspend()
      }
    },
    unhush() {
      if (on && audio) void audio.resume()
    },
    close() {
      void audio?.close()
      audio = null
    },
  }
}
