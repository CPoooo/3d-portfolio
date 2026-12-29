import { gameAudio, type Speaker } from "../audio"
import { drawNote, drawRoom, lengthOf, RATE, TONES, type ToneName } from "./voice"
import { HIGHEST, LOWEST } from "./keys"

/** One note in three is drawn. The two beside it are the same strings, wound a half step tighter or looser. */
const EVERY = 3
const drawnFor = (note: number) => Math.round(note / EVERY) * EVERY
/** Strings this high have no damper on a real piano either. */
const UNDAMPED = 90
/** A phone can keep up with this many strings. The quietest old ones go first. */
const MOST = 40

type Ringing = { note: number; out: GainNode; source: AudioBufferSourceNode; held: boolean }

export function createSound(on: boolean, tone: ToneName) {
  const drawn = new Map<number, AudioBuffer>()
  let ringing: Ringing[] = []
  let desk: { dry: AudioNode; room: GainNode } | null = null
  let drawing = 0

  /** Rounds off the top of a big chord instead of letting it crackle. */
  function ceiling(ctx: AudioContext) {
    const shaper = ctx.createWaveShaper()
    const curve = new Float32Array(1025)
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 512 - 1) * 1.6
      curve[i] = Math.tanh(x) * 0.92
    }
    shaper.curve = curve
    return shaper
  }

  function onOpen({ ctx, out }: Speaker) {
    const top = ceiling(ctx)
    top.connect(out)
    const dry = ctx.createGain()
    dry.gain.value = 0.62
    dry.connect(top)
    const hall = ctx.createConvolver()
    const [left, right] = drawRoom(ctx.sampleRate)
    const air = ctx.createBuffer(2, left.length, ctx.sampleRate)
    air.copyToChannel(left, 0)
    air.copyToChannel(right, 1)
    hall.buffer = air
    const room = ctx.createGain()
    room.gain.value = TONES[tone].room
    room.connect(hall).connect(top)
    desk = { dry, room }
  }

  const audio = gameAudio({ on, volume: 0.9, onOpen })

  function sampleOf(note: number) {
    const at = drawnFor(note)
    let buffer = drawn.get(at)
    if (!buffer) {
      const [left, right] = drawNote(at, TONES[tone])
      buffer = new AudioBuffer({ length: Math.ceil(lengthOf(at) * RATE), numberOfChannels: 2, sampleRate: RATE })
      buffer.copyToChannel(left, 0)
      buffer.copyToChannel(right, 1)
      drawn.set(at, buffer)
    }
    return buffer
  }

  function damp(voice: Ringing, when: number, time: number) {
    voice.held = false
    voice.out.gain.setTargetAtTime(0, when, time)
    voice.source.stop(when + time * 9)
  }

  return {
    ...audio,
    wake() {
      // An iPhone's ring switch silences a page, unless the page says that sound is the point of it.
      const session = (navigator as { audioSession?: { type: string } }).audioSession
      if (session) session.type = "playback"
      audio.wake()
    },
    /** Draw every string, nearest the middle first, without holding the page up. Says how far it is. */
    prepare(told?: (done: number) => void) {
      const mine = ++drawing
      const all: number[] = []
      for (let n = drawnFor(LOWEST); n <= drawnFor(HIGHEST); n += EVERY) all.push(n)
      all.sort((a, b) => Math.abs(a - 63) - Math.abs(b - 63))
      return new Promise<void>((done) => {
        const next = (i: number) => {
          if (mine !== drawing) return done()
          told?.(i / all.length)
          if (i === all.length) return done()
          sampleOf(all[i])
          setTimeout(next, 0, i + 1)
        }
        next(0)
      })
    },
    setTone(next: ToneName, told?: (done: number) => void) {
      if (next === tone) return Promise.resolve()
      tone = next
      drawn.clear()
      if (desk) desk.room.gain.value = TONES[tone].room
      return this.prepare(told)
    },
    /** The sound's own clock, or null when nothing can be heard. */
    clock: () => audio.live()?.ctx.currentTime ?? null,
    down(note: number, force: number, when = 0) {
      const live = audio.live()
      if (!live || !desk) return
      const { ctx } = live
      const at = Math.max(ctx.currentTime, when)
      for (const v of ringing) if (v.note === note) damp(v, at, 0.05)
      if (ringing.length >= MOST) damp(ringing.find((v) => !v.held) ?? ringing[0], at, 0.03)
      const source = ctx.createBufferSource()
      source.buffer = sampleOf(note)
      source.playbackRate.value = 2 ** ((note - drawnFor(note)) / 12)
      // Played softer, a hammer brings out less of the top.
      const felt = ctx.createBiquadFilter()
      felt.type = "lowpass"
      felt.Q.value = 0.2
      felt.frequency.value = Math.min(12000, 500 + 440 * 2 ** ((note - 69) / 12) * 1.5 + 9000 * force ** 2.2)
      const out = ctx.createGain()
      out.gain.value = 0.18 + 0.82 * force ** 1.4
      source.connect(felt).connect(out)
      out.connect(desk.dry)
      out.connect(desk.room)
      source.start(at)
      const voice = { note, out, source, held: true }
      ringing.push(voice)
      source.onended = () => {
        ringing = ringing.filter((v) => v !== voice)
        out.disconnect()
      }
    },
    up(note: number, when = 0) {
      const live = audio.live()
      if (!live || note > UNDAMPED) return
      const at = Math.max(live.ctx.currentTime, when)
      // Long strings take longer to stop.
      for (const v of ringing) if (v.note === note && v.held) damp(v, at, 0.07 + 0.11 * Math.max(0, (72 - note) / 36))
    },
    hush() {
      const live = audio.live()
      if (live) for (const v of ringing) damp(v, live.ctx.currentTime, 0.08)
    },
    close() {
      drawing++
      audio.close()
    },
  }
}
export type Sound = ReturnType<typeof createSound>
