/**
 * Plays the island's sounds (spec 09). Load it with `import()` after the
 * speaker button is first tapped, never before: with sound off, none of this
 * is downloaded and no audio context exists.
 *
 * Make the AudioContext inside the tap itself and hand it over. Safari only
 * lets a context start while a tap is being handled, and by the time an
 * `import()` answers, that moment can have passed.
 *
 *   world bus ─ duck ─┐
 *   ui bus ───────────┴─ ceiling ─ speakers
 */
import {
  birdWait,
  createPacer,
  DUCKED,
  gainOf,
  LEVER_DB,
  leverHz,
  listen,
  pickVariant,
  softCeiling,
  SOUNDS,
  soundFor,
  WAVES_DB,
  type Said,
  type SoundId,
} from "@/lib/sound"

import { LEVER_LOOP_HZ, RATE, render, renderLever, renderWaves, SCORES } from "./sound-scores"

export type SoundEngine = {
  /** Play one sound now. The world normally says it with `say` instead. */
  play(said: Said): void
  /** Follow the rewind slider, 0 bare plaza to 1 today. The tone fades by itself when the slider rests. */
  lever(position: number): void
  /** True while a card or game covers the world. */
  duck(covered: boolean): void
  /** True on the website, where there are no waves, birds or footsteps. */
  away(gone: boolean): void
  /** The ceiling everything passes last. The music goes through it too. */
  out: AudioNode
  /** Stop everything and close the context: what the speaker button does on its second tap. */
  close(): void
}

/** Seconds for a change of loudness to settle, so nothing clicks. */
const EASE = 0.12
/** The lever's tone holds this long after the slider last moved. */
const LEVER_HOLD = 0.18
/** Repeats of one sound differ in pitch by up to this much either way. */
const LOOSE = 0.05
/** Only these vary: a bell or a chime that changed pitch would sound like a mistake. */
const VARIES = /^(step|bird|lever-stop)/

type Deps = { random?: () => number; page?: Pick<Document, "hidden" | "addEventListener" | "removeEventListener"> }

export function createSoundEngine(ctx: AudioContext, { random = Math.random, page = document }: Deps = {}): SoundEngine {
  const gain = (value: number, to: AudioNode) => {
    const g = ctx.createGain()
    g.gain.value = value
    g.connect(to)
    return g
  }

  const ceiling = ctx.createWaveShaper()
  ceiling.curve = ceilingCurve()
  ceiling.connect(ctx.destination)
  const bus = { world: gain(1, ceiling), ui: gain(1, ceiling) }

  /* ---------------------------------------------------------- one-shots */

  const buffers = new Map<string, AudioBuffer>()
  const lastTake = new Map<SoundId, number>()
  const pace = createPacer()

  /** Drawn once, then kept. */
  const bufferFor = (id: SoundId, take: number) => {
    const key = `${id}/${take}`
    let b = buffers.get(key)
    if (!b) {
      b = toBuffer(ctx, [render(SCORES[id][take])])
      buffers.set(key, b)
    }
    return b
  }

  /** Draws the sounds one at a time between frames, so the first time a place plays its moment nothing stutters. */
  const undrawn = (Object.keys(SCORES) as SoundId[]).flatMap((id) => SCORES[id].map((_, take) => ({ id, take })))
  let drawTimer: ReturnType<typeof setTimeout>
  const drawNext = () => {
    const next = undrawn.shift()
    if (!next) return
    bufferFor(next.id, next.take)
    drawTimer = setTimeout(drawNext, 40)
  }
  drawTimer = setTimeout(drawNext, 40)

  const play = (said: Said) => {
    // A context that isn't running has a stopped clock. Anything started now would all sound at once later.
    if (ctx.state !== "running") return
    const id = soundFor(said)
    const at = pace(id, ctx.currentTime * 1000)
    if (at === null) return
    const take = pickVariant(SCORES[id].length, lastTake.get(id) ?? -1, random())
    lastTake.set(id, take)
    const source = ctx.createBufferSource()
    source.buffer = bufferFor(id, take)
    if (VARIES.test(id)) source.playbackRate.value = 1 + (random() * 2 - 1) * LOOSE
    const level = gain(gainOf(SOUNDS[id].db), bus[SOUNDS[id].bus])
    source.connect(level)
    source.onended = () => level.disconnect()
    source.start(at / 1000)
  }

  /* ---------------------------------------------------------- loops */

  const loop = (buffer: AudioBuffer, level: GainNode) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(level)
    source.start()
    return source
  }

  const sea = gain(0, bus.world)
  loop(toBuffer(ctx, renderWaves()), sea)
  sea.gain.setTargetAtTime(gainOf(WAVES_DB), ctx.currentTime, 0.8)

  let leverLoop: { source: AudioBufferSourceNode; level: GainNode } | null = null
  const lever = (position: number) => {
    if (ctx.state !== "running") return
    const now = ctx.currentTime
    const speed = leverHz(position) / LEVER_LOOP_HZ
    if (!leverLoop) {
      const level = gain(0, bus.ui)
      const source = loop(toBuffer(ctx, [renderLever()]), level)
      source.playbackRate.value = speed
      leverLoop = { source, level }
    }
    leverLoop.source.playbackRate.setTargetAtTime(speed, now, 0.03)
    const g = leverLoop.level.gain
    g.cancelScheduledValues(now)
    g.setTargetAtTime(gainOf(LEVER_DB), now, 0.04)
    g.setTargetAtTime(0, now + LEVER_HOLD, EASE)
  }

  let birdTimer: ReturnType<typeof setTimeout>
  const nextBird = () => {
    birdTimer = setTimeout(() => {
      play({ event: "bird" })
      nextBird()
    }, birdWait(random()) * 1000)
  }
  nextBird()

  let under = 1
  let there = 1
  const settleWorld = () => bus.world.gain.setTargetAtTime(under * there, ctx.currentTime, EASE)

  /* ---------------------------------------------------------- the page around it */

  let closed = false
  /** Silent in a hidden tab, and back when it's seen. Also picks up after a phone call, which stops a context by itself. */
  const settle = () => {
    if (closed) return
    const change = page.hidden ? ctx.suspend() : ctx.resume()
    // Safari refuses to resume without a touch. The next one tries again.
    change.catch(() => {})
  }
  page.addEventListener("visibilitychange", settle)
  page.addEventListener("pointerup", settle)
  settle()
  const unlisten = listen(play)

  return {
    play,
    lever,
    duck(covered) {
      under = covered ? DUCKED : 1
      settleWorld()
    },
    away(gone) {
      there = gone ? 0 : 1
      settleWorld()
    },
    out: ceiling,
    close() {
      if (closed) return
      closed = true
      clearTimeout(birdTimer)
      clearTimeout(drawTimer)
      unlisten()
      page.removeEventListener("visibilitychange", settle)
      page.removeEventListener("pointerup", settle)
      buffers.clear()
      ctx.close().catch(() => {})
    },
  }
}

function toBuffer(ctx: BaseAudioContext, channels: Float32Array<ArrayBuffer>[]) {
  const b = ctx.createBuffer(channels.length, channels[0].length, RATE)
  channels.forEach((c, i) => b.copyToChannel(c, i))
  return b
}

/** `softCeiling` as a WaveShaper table. Anything past full scale is held at the last entry, which is still under the ceiling. */
export function ceilingCurve(points = 4097) {
  return Float32Array.from({ length: points }, (_, i) => softCeiling((i / (points - 1)) * 2 - 1))
}
