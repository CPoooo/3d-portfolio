/**
 * How every game here opens sound, and the only place that decides when it may be heard: while it is
 * switched on and the game isn't paused. A game makes its own voices, from tones and noise, on top.
 */

export type Speaker = {
  ctx: AudioContext
  /** Everything a game plays goes through here. */
  out: GainNode
  /** Two seconds of even noise, to filter into waves, paper and wind. */
  noise: AudioBuffer
}

type Options = {
  on: boolean
  /** How loud the whole game is, 0 to 1. */
  volume: number
  /** Called once, when sound first opens: for a hush or an engine that runs all the time. */
  onOpen?: (speaker: Speaker) => void
}

const NOISE_SECONDS = 2

export function gameAudio({ on, volume, onOpen }: Options) {
  let paused = false
  let closed = false
  let speaker: Speaker | null = null

  const wanted = () => on && !paused && !closed

  function open() {
    let ctx: AudioContext
    try {
      ctx = new AudioContext()
    } catch {
      return // Some browsers have none, or have given out all they will. The game plays on in silence.
    }
    // Starting and stopping take time. When one lands, check it is still what we want.
    ctx.onstatechange = settle
    const out = ctx.createGain()
    out.gain.value = volume
    out.connect(ctx.destination)
    const noise = ctx.createBuffer(1, ctx.sampleRate * NOISE_SECONDS, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    speaker = { ctx, out, noise }
    onOpen?.(speaker)
  }

  function settle() {
    if (!speaker || closed) return
    const { ctx } = speaker
    // Anything but running, not only "suspended": an iPhone says "interrupted" after a call.
    if (wanted() && ctx.state !== "running") void ctx.resume().catch(() => {})
    if (!wanted() && ctx.state === "running") void ctx.suspend().catch(() => {})
  }

  return {
    /** Call from a tap or a key: the only time a browser lets sound begin. Does nothing while sound is off. */
    wake() {
      if (wanted() && !speaker) open()
      settle()
    },
    /** Switching on doesn't open sound by itself. Follow it with `wake` where the switch is a press. */
    setOn(next: boolean) {
      on = next
      settle()
    },
    setPaused(next: boolean) {
      paused = next
      settle()
    },
    /** What to play through now, or null when nothing may be heard. */
    live: () => (wanted() && speaker?.ctx.state !== "interrupted" ? speaker : null),
    close() {
      closed = true
      if (speaker) speaker.ctx.onstatechange = null
      void speaker?.ctx.close().catch(() => {})
      speaker = null
    },
  }
}
