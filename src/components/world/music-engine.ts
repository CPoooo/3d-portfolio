/**
 * Plays the island's music (spec 33). It lives in the same context as the
 * effects and is loaded with them, after the first tap on the speaker.
 *
 *   note ─ side ─ layer ─┬─ dry ──────────┐
 *                        └─ room (echo) ──┴─ bright ─ level ─ duck ─ `to`
 *
 * `to` should be the effects' ceiling, so nothing together can pass -12 dB.
 */
import { DUCKED, gainOf } from "@/lib/sound"
import { darkness, HALL, LAYERS, mixAt, MUSIC_DB, SPARKLE_CHANCE, type Layer, type Place, type Voice } from "@/lib/music"

import { beatsIn, highAt, notesFor, PIECES, scaleOf, TRANSITIONS, type Note, type Piece, type TransitionId } from "./music-scores"
import { drawNote, drawRoom, EVEN, HELD } from "./music-voices"
import { RATE, render } from "./sound-scores"

export type MusicEngine = {
  /** Start a piece from the top, or cross over to it from the one playing. */
  play(piece: Piece, from?: { pass: number }): void
  stop(): void
  /** Walk somewhere else. The music changes its clothes over a few seconds. */
  place(place: Place): void
  /** The day's wheel: 0 noon, 0.25 sunset, 0.5 midnight, 0.75 sunrise. Call it as often as the wheel turns. */
  day(turn: number): void
  /** True while a card or game covers the world. */
  duck(covered: boolean): void
  /** The visitor's own taste: 1 is the island's level. */
  volume(v: number): void
  /** The sound of a transition, starting now. */
  transition(id: TransitionId): void
  /** Where the piece is: which time through, and how far from 0 to 1. Null when nothing plays. */
  position(): { pass: number; at: number } | null
  /** Hands the context every note up to this many seconds. It runs by itself; tests and offline rendering call it. */
  fill(until: number): void
  close(): void
}

/** How far ahead notes are handed over, and how often. A phone can stall this long without a gap. */
const AHEAD = 0.45
const EVERY_MS = 90
/** Seconds to change clothes between places, and to come and go. */
const WALK = 0.9
/** The wheel is under a finger, so the music keeps close to it. */
const TURN = 0.18
const FADE = 0.35
/** Nobody plays quite on the beat, or twice at the same strength. */
const LOOSE_S = 0.011
const LOOSE_AMP = 0.14
const TRANSITION_DB = { air: -29, notes: -25 }

const SIDE: Partial<Record<Layer, number>> = { pick: 0.22, pad: 0.55, sparkle: 0.6, pulse: 0.3, toy: 0.35 }

type Run = {
  piece: Piece
  started: number
  pass: number
  notes: Note[]
  next: number
  live: Set<AudioBufferSourceNode>
}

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
  let current: Run | null = null

  /* ---------------------------------------------------------- the room */

  const taste = gain(1, to)
  const ducked = gain(1, taste)
  const level = gain(1, ducked)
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

  /** Draws the rest of a piece one note at a time between frames, so walking somewhere new never stutters. */
  let drawTimer: ReturnType<typeof setTimeout> | undefined
  const drawAhead = (piece: Piece) => {
    clearTimeout(drawTimer)
    const notes = [0, 1].flatMap((pass) => notesFor(piece, pass))
    const step = () => {
      const had = kept.size
      while (notes.length && kept.size === had) {
        const n = notes.shift()!
        bufferFor(n.voice, n.note, (n.held * 60) / piece.bpm)
      }
      if (notes.length) drawTimer = setTimeout(step, 30)
    }
    drawTimer = setTimeout(step, 200)
  }

  const sound = (buffer: AudioBuffer, at: number, amp: number, next: AudioNode, live?: Set<AudioBufferSourceNode>, end?: number) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const env = gain(amp, next)
    source.connect(env)
    source.start(at)
    if (end) {
      env.gain.setTargetAtTime(0, end, 0.13)
      source.stop(end + 0.9)
    }
    live?.add(source)
    source.onended = () => {
      env.disconnect()
      live?.delete(source)
    }
  }

  /* ---------------------------------------------------------- keeping time */

  const heard = (layer: Layer) => (mix.layers[layer] ?? 0) > 0
  let count = 0

  const put = (run: Run, n: Note, beat: number) => {
    const at = run.started + ((run.pass * beatsIn(run.piece) + n.at) * beat) + random() * LOOSE_S
    // Too late to be on time: after a stall, better a missing note than a stumble. A pad may join late.
    if (at < ctx.currentTime - (HELD.has(n.voice) ? 0.6 : 0.05)) return
    const held = n.held * beat
    const { sides } = layers[n.layer]
    const amp = n.amp * EVEN[n.voice] * (1 - random() * LOOSE_AMP)
    sound(bufferFor(n.voice, n.note, held), Math.max(at, ctx.currentTime), amp, via(run, sides[count++ % sides.length]), run.live, HELD.has(n.voice) ? undefined : at + held)
  }

  /** Each run fades on its own, so its notes pass through its own gain into the shared sides. */
  const doors = new WeakMap<Run, Map<AudioNode, GainNode>>()
  const via = (run: Run, side: AudioNode) => {
    let mine = doors.get(run)
    if (!mine) doors.set(run, (mine = new Map()))
    let g = mine.get(side)
    if (!g) {
      g = gain(1, side)
      mine.set(side, g)
    }
    return g
  }

  const fill = (until: number) => {
    const run = current
    if (!run) return
    const beat = 60 / run.piece.bpm
    const whole = beatsIn(run.piece)
    for (;;) {
      const n = run.notes[run.next]
      if (!n) {
        run.pass++
        run.notes = withSparkle(run.piece, run.pass)
        run.next = 0
        continue
      }
      if (run.started + (run.pass * whole + n.at) * beat > until) return
      if (heard(n.layer)) put(run, n, beat)
      run.next++
    }
  }

  /** The written notes, and a few that aren't. */
  const withSparkle = (piece: Piece, pass: number) => {
    const notes = notesFor(piece, pass)
    for (let b = 0; b < beatsIn(piece); b++) {
      if (random() > SPARKLE_CHANCE) continue
      const choice = highAt(piece, b)
      notes.push({ layer: "sparkle", voice: piece.sparkle, note: choice[Math.floor(random() * choice.length)], at: b + (random() < 0.5 ? 0 : 0.5), held: 2.5, amp: piece.parts.sparkle * (0.6 + random() * 0.4) })
    }
    return notes.sort((a, b) => a.at - b.at)
  }

  const live = "resume" in ctx && !("startRendering" in ctx)
  const timer = live ? setInterval(() => ctx.state === "running" && fill(ctx.currentTime + AHEAD), EVERY_MS) : undefined

  const trimOf = (piece: Piece) => {
    const [noon, midnight] = piece.trim[here]
    return gainOf(MUSIC_DB + noon + (midnight - noon) * dark)
  }

  const dress = (time: number) => {
    mix = mixAt(here, dark)
    for (const id of LAYERS) glide(layers[id].gain, mix.layers[id] ?? 0, time)
    glide(bright.frequency, mix.bright, time)
    if (current) glide(level.gain, trimOf(current.piece), time)
  }

  const stop = () => {
    const run = current
    current = null
    if (!run) return
    doors.get(run)?.forEach((g) => glide(g.gain, 0, FADE))
    run.live.forEach((s) => s.stop(ctx.currentTime + FADE * 5))
  }

  return {
    play(piece, { pass } = { pass: 0 }) {
      const crossing = current !== null
      stop()
      const beat = 60 / piece.bpm
      const started = ctx.currentTime + (live ? 0.12 : 0) - pass * beatsIn(piece) * beat
      current = { piece, started, pass, notes: withSparkle(piece, pass), next: 0, live: new Set() }
      level.gain.cancelScheduledValues(ctx.currentTime)
      if (crossing) glide(level.gain, trimOf(piece), FADE)
      else level.gain.setValueAtTime(trimOf(piece), ctx.currentTime)
      if (!live) return
      fill(ctx.currentTime + AHEAD)
      drawAhead(piece)
    },
    stop,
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
    duck: (covered) => glide(ducked.gain, covered ? DUCKED : 1, 0.2),
    volume: (v) => glide(taste.gain, Math.max(0, v), 0.05),
    transition(id) {
      const { air: paper, notes } = TRANSITIONS[id]
      const now = ctx.currentTime + 0.01
      let b = kept.get(id)
      if (!b) {
        const x = render(paper)
        b = ctx.createBuffer(1, x.length, RATE)
        b.copyToChannel(x, 0)
        kept.set(id, b)
      }
      sound(b, now, gainOf(TRANSITION_DB.air), taste)
      const piece = current?.piece ?? PIECES[0]
      const scale = scaleOf(piece)
      for (const n of notes) {
        const g = gain(1, taste)
        g.connect(gain(0.3, room))
        sound(bufferFor(n.voice ?? piece.hand, scale[n.step], 0), now + n.at, n.amp * EVEN[n.voice ?? piece.hand] * gainOf(TRANSITION_DB.notes), g)
      }
    },
    position() {
      if (!current) return null
      const passes = Math.max(0, ((ctx.currentTime - current.started) * current.piece.bpm) / 60 / beatsIn(current.piece))
      return { pass: Math.floor(passes), at: passes % 1 }
    },
    fill,
    close() {
      clearInterval(timer)
      clearTimeout(drawTimer)
      stop()
      kept.clear()
      taste.disconnect()
    },
  }
}
