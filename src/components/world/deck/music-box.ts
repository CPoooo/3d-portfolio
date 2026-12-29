/** Plays the tune. Only ever after a press on the box itself, so it needs no other switch. */
import { compose, TUNE_SECONDS, type Note } from "./tune"

/** Notes are handed to the browser this many seconds ahead. */
const AHEAD = 0.6
const LOUD = 0.22

let ctx: AudioContext | null = null
let out: GainNode | null = null
let timer = 0

/** A comb of steel teeth: the note, a faint octave and a click of a partial that is gone at once. */
const TOOTH = [
  [1, 1, 1.7],
  [2, 0.22, 0.9],
  [5.4, 0.1, 0.16],
] as const

function pluck(at: number, { hz, loud }: Note) {
  if (!ctx || !out) return
  for (const [ratio, amp, long] of TOOTH) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = hz * ratio
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(loud * amp, at + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0005, at + long)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + long)
  }
}

/** Wind it up. `over` is called when it has run down. */
export function playTune(seed: number, over: () => void) {
  stopTune()
  if (typeof AudioContext === "undefined") return false
  ctx ??= new AudioContext()
  void ctx.resume()
  out = ctx.createGain()
  out.gain.value = LOUD
  out.connect(ctx.destination)
  const notes = compose(seed)
  const from = ctx.currentTime + 0.15
  let next = 0
  const feed = () => {
    if (!ctx) return
    // Put away in a pocket, it waits.
    if (document.hidden) return void ctx.suspend()
    void ctx.resume()
    const t = ctx.currentTime - from
    while (next < notes.length && notes[next].at < t + AHEAD) {
      const n = notes[next++]
      if (n.at > t - 0.1) pluck(from + n.at, n)
    }
    if (t > TUNE_SECONDS) {
      stopTune()
      over()
    }
  }
  feed()
  timer = window.setInterval(feed, 200)
  return true
}

export function stopTune() {
  clearInterval(timer)
  if (ctx && out) {
    const was = out
    was.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
    setTimeout(() => was.disconnect(), 600)
  }
  out = null
}
