/**
 * Plays the island's music (spec 33). It lives in the same context as the
 * effects and is loaded with them, after the first tap on the speaker.
 *
 *   note ─ side ─ layer ─┬─ dry ──────────┐
 *                        └─ room (echo) ──┴─ bright ─ level ─ duck ─ door ─ `to`
 *
 * `to` should be the effects' ceiling, so nothing together can pass -12 dB.
 */
import { DUCKED, gainOf, listen, type Said } from "@/lib/sound"
import { darkness, HALL, LAYERS, mixAt, MUSIC_DB, SPARKLE_CHANCE, type Layer, type Place, type Voice } from "@/lib/music"

import { beatsIn, CHIMES, highAt, notesFor, scaleOf, SLOW_BOAT as piece, type Note } from "./music-scores"
import { drawNote, drawRoom, EVEN, HELD } from "./music-voices"
import { RATE } from "./sound-scores"

export type MusicEngine = {
  /** Start from the top, or from a later time through. */
  play(pass?: number): void
  /** Walk somewhere else. The music changes its clothes over a few seconds. */
  place(place: Place): void
  /** The day's wheel: 0 noon, 0.25 sunset, 0.5 midnight, 0.75 sunrise. Call it as often as the wheel turns. */
  day(turn: number): void
  /** True while a card or game covers the world. Hushed, there is nothing left of it: someone is playing the piano. */
  duck(covered: boolean, hushed?: boolean): void
  /** Hands the context every note up to this many seconds. It runs by itself; tests and offline rendering call it. */
  fill(until: number): void
  /** Fade out, in under half a second. The context has to stay open that long. */
  close(): void
}

/** How far ahead notes are handed over, and how often. A phone can stall this long without a gap. */
const AHEAD = 0.45
const EVERY_MS = 90
/** Seconds to change clothes between places, and to come and to go. */
const WALK = 0.9
/** The wheel is under a finger, so the music keeps close to it. */
const TURN = 0.18
const COME = 0.8
const GO = 0.1
/** Nobody plays quite on the beat, or twice at the same strength. */
const LOOSE_S = 0.011
const LOOSE_AMP = 0.14
/** The loudest note that goes with a transition. */
const CHIME_DB = -25

const SIDE: Partial<Record<Layer, number>> = { pick: 0.22, pad: 0.55, sparkle: 0.6, pulse: 0.3, riff: 0.35 }

const BEAT = 60 / piece.bpm
const WHOLE = beatsIn(piece)

export function createMusicEngine(ctx: BaseAudioContext, to: AudioNode, { random = Math.random } = {}): MusicEngine {
  const gain = (value: number, next: AudioNode) => {
    const g = ctx.createGain()
    g.gain.value = value
    g.connect(next)
    return g
  }
  const glide = (p: AudioParam, value: number, time: number) => p.setTargetAtTime(value, ctx.currentTime, time)

  let here: Place = "beach"
  let dark = 0
  let mix = mixAt(here, dark)
  /** Where the piece is: which time through, its notes, and the next one to hand over. */
  let run: { started: number; pass: number; notes: Note[]; next: number } | null = null

  /** The piece's own level here and now. */
  const loudness = () => {
    const [noon, midnight] = piece.trim[here]
    return gainOf(MUSIC_DB + noon + (midnight - noon) * dark)
  }

  /* ---------------------------------------------------------- the room */

  const door = gain(0, to)
  const ducked = gain(1, door)
  const level = gain(loudness(), ducked)
  const bright = ctx.createBiquadFilter()
  bright.type = "lowpass"
  bright.Q.value = 0.4
  bright.frequency.value = mix.bright
  bright.connect(level)
  const room = ctx.createConvolver()
  const [left, right] = drawRoom(ctx.sampleRate)
  const walls = ctx.createBuffer(2, left.length, ctx.sampleRate)
  walls.copyToChannel(left, 0)
  walls.copyToChannel(right, 1)
  room.buffer = walls
  room.connect(bright)

  /** Each layer has a left, middle and right to put notes in. */
  const seat = (id: Layer) => {
    const g = gain(mix.layers[id] ?? 0, bright)
    g.connect(gain(HALL[id], room))
    const wide = SIDE[id]
    const aside = (pan: number): AudioNode => {
      const s = ctx.createStereoPanner()
      s.pan.value = pan
      s.connect(g)
      return s
    }
    return { gain: g.gain, sides: wide ? [aside(-wide), g, aside(wide)] : [g] }
  }
  const layers = Object.fromEntries(LAYERS.map((id) => [id, seat(id)])) as Record<Layer, ReturnType<typeof seat>>

  /* ---------------------------------------------------------- notes, drawn once and kept */

  const kept = new Map<string, AudioBuffer>()
  const bufferFor = (voice: Voice, note: number, seconds: number) => {
    const held = HELD.has(voice) ? Math.round(seconds * 100) / 100 : 0
    const key = `${voice}/${note}/${held}`
    let b = kept.get(key)
    if (!b) {
      const x = drawNote(voice, note, held)
      b = ctx.createBuffer(1, x.length, RATE)
      b.copyToChannel(x, 0)
      kept.set(key, b)
    }
    return b
  }

  /** Draws everything one note at a time between frames, so walking somewhere new never stutters. */
  let drawTimer: ReturnType<typeof setTimeout> | undefined
  const drawAhead = () => {
    const notes = [0, 1].flatMap((pass) => notesFor(piece, pass))
    const step = () => {
      const had = kept.size
      while (notes.length && kept.size === had) {
        const n = notes.shift()!
        bufferFor(n.voice, n.note, n.held * BEAT)
      }
      if (notes.length) drawTimer = setTimeout(step, 30)
    }
    drawTimer = setTimeout(step, 200)
  }

  const sound = (buffer: AudioBuffer, at: number, amp: number, next: AudioNode, end?: number) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const env = gain(amp, next)
    source.connect(env)
    source.start(at)
    if (end) {
      env.gain.setTargetAtTime(0, end, 0.13)
      source.stop(end + 0.9)
    }
    source.onended = () => env.disconnect()
  }

  /* ---------------------------------------------------------- keeping time */

  let count = 0

  const put = (n: Note, on: number) => {
    const at = on + random() * LOOSE_S
    // Too late to be on time: after a stall, better a missing note than a stumble. A pad may join late.
    if (at < ctx.currentTime - (HELD.has(n.voice) ? 0.6 : 0.05)) return
    const held = n.held * BEAT
    const { sides } = layers[n.layer]
    const amp = n.amp * EVEN[n.voice] * (1 - random() * LOOSE_AMP)
    sound(bufferFor(n.voice, n.note, held), Math.max(at, ctx.currentTime), amp, sides[count++ % sides.length], HELD.has(n.voice) ? undefined : at + held)
  }

  const fill = (until: number) => {
    while (run) {
      const n = run.notes[run.next]
      if (!n) {
        run.pass++
        run.notes = withSparkle(run.pass)
        run.next = 0
        continue
      }
      const on = run.started + (run.pass * WHOLE + n.at) * BEAT
      if (on > until) return
      // A part that isn't heard here isn't played either, which spares the phone.
      if (mix.layers[n.layer]) put(n, on)
      run.next++
    }
  }

  /** The written notes, and a few that aren't. */
  const withSparkle = (pass: number) => {
    const notes = notesFor(piece, pass)
    for (let b = 0; b < WHOLE; b++) {
      if (random() > SPARKLE_CHANCE) continue
      const choice = highAt(piece, b)
      notes.push({ layer: "sparkle", voice: piece.sparkle, note: choice[Math.floor(random() * choice.length)], at: b + (random() < 0.5 ? 0 : 0.5), held: 2.5, amp: piece.parts.sparkle * (0.6 + random() * 0.4) })
    }
    return notes.sort((a, b) => a.at - b.at)
  }

  const scale = scaleOf(piece)
  /** The notes that go with paper moving. The effects engine plays the paper. */
  const chime = (said: Said) => {
    if (said.event === "step" || ctx.state !== "running") return
    const now = ctx.currentTime + 0.01
    for (const n of CHIMES[said.event] ?? []) {
      const voice = n.voice ?? piece.hand
      const dry = gain(1, to)
      dry.connect(gain(0.3, room))
      sound(bufferFor(voice, scale[n.step], 0), now + n.at, n.amp * EVEN[voice] * gainOf(CHIME_DB), dry)
    }
  }
  const unlisten = listen(chime)

  const live = "resume" in ctx && !("startRendering" in ctx)
  const timer = live ? setInterval(() => ctx.state === "running" && fill(ctx.currentTime + AHEAD), EVERY_MS) : undefined

  const dress = (time: number) => {
    mix = mixAt(here, dark)
    for (const id of LAYERS) glide(layers[id].gain, mix.layers[id] ?? 0, time)
    glide(bright.frequency, mix.bright, time)
    glide(level.gain, loudness(), time)
  }

  return {
    play(pass = 0) {
      const started = ctx.currentTime + (live ? 0.12 : 0) - pass * WHOLE * BEAT
      run = { started, pass, notes: withSparkle(pass), next: 0 }
      glide(door.gain, 1, live ? COME : 0.01)
      if (!live) return
      fill(ctx.currentTime + AHEAD)
      drawAhead()
    },
    place(place) {
      if (place === here) return
      here = place
      dress(WALK)
    },
    day(turn) {
      const next = darkness(turn)
      if (next === dark) return
      dark = next
      dress(TURN)
    },
    duck: (covered, hushed = false) => glide(ducked.gain, hushed ? 0 : covered ? DUCKED : 1, hushed ? 0.5 : 0.2),
    fill,
    close() {
      clearInterval(timer)
      clearTimeout(drawTimer)
      unlisten()
      run = null
      glide(door.gain, 0, GO)
    },
  }
}
