import { gameAudio, type Speaker } from "../audio"

/** Every sound is made here, from a few tones and some noise. No files. */

/** The sea: soft noise that swells every seven seconds or so. */
function sea({ ctx, out, noise }: Speaker) {
  const water = ctx.createBufferSource()
  water.buffer = noise
  water.loop = true
  const low = ctx.createBiquadFilter()
  low.type = "lowpass"
  low.frequency.value = 420
  const swell = ctx.createGain()
  swell.gain.value = 0.045
  const tide = ctx.createOscillator()
  tide.frequency.value = 0.14
  const reach = ctx.createGain()
  reach.gain.value = 0.03
  tide.connect(reach).connect(swell.gain)
  water.connect(low).connect(swell).connect(out)
  water.start()
  tide.start()
}

export function newSound(on: boolean) {
  const audio = gameAudio({ on, volume: 0.5, onOpen: sea })
  let clickAt = 0

  /** Only once sound is really running: a reel ticks many times a second, and ticks saved up would all come at once. */
  const live = () => {
    const s = audio.live()
    return s?.ctx.state === "running" ? s : null
  }

  function tone(from: number, to: number, seconds: number, volume: number, wait = 0, type: OscillatorType = "sine") {
    const s = live()
    if (!s) return
    const at = s.ctx.currentTime + wait
    const o = s.ctx.createOscillator()
    const g = s.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + seconds)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(volume, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    o.connect(g).connect(s.out)
    o.start(at)
    o.stop(at + seconds + 0.02)
  }

  function hiss(pitch: number, seconds: number, volume: number) {
    const s = live()
    if (!s) return
    const at = s.ctx.currentTime
    const n = s.ctx.createBufferSource()
    n.buffer = s.noise
    const band = s.ctx.createBiquadFilter()
    band.type = "bandpass"
    band.frequency.setValueAtTime(pitch, at)
    band.frequency.exponentialRampToValueAtTime(pitch * 0.4, at + seconds)
    const g = s.ctx.createGain()
    g.gain.setValueAtTime(volume, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    n.connect(band).connect(g).connect(s.out)
    n.start(at, Math.random())
    n.stop(at + seconds)
  }

  return {
    wake: audio.wake,
    set(next: boolean) {
      audio.setOn(next)
      audio.wake()
    },
    pause: audio.setPaused,
    close: audio.close,
    cast: () => hiss(2400, 0.32, 0.22),
    plop: () => (tone(520, 150, 0.16, 0.4), hiss(900, 0.2, 0.12)),
    nibble: () => tone(340, 260, 0.07, 0.22),
    bite: () => (tone(300, 120, 0.2, 0.5), tone(880, 880, 0.12, 0.2, 0.04, "triangle")),
    splash: () => hiss(1500, 0.45, 0.3),
    tell: () => (tone(660, 660, 0.06, 0.14, 0, "triangle"), tone(740, 740, 0.08, 0.14, 0.09, "triangle")),
    snap: () => (hiss(3200, 0.09, 0.4), tone(240, 90, 0.3, 0.25, 0.05)),
    sigh: () => tone(330, 220, 0.35, 0.16, 0, "triangle"),
    /** The reel ticks faster and higher as the line tightens. */
    reel(tension: number, dt: number) {
      if ((clickAt -= dt) > 0) return
      clickAt = 0.1 - 0.05 * tension
      const pitch = 900 + 900 * tension
      tone(pitch, pitch * 0.8, 0.025, 0.07, 0, "square")
    },
    caught(rarity: number, isNew: boolean) {
      const notes = [392, 494, 587, 740, 880].slice(0, 3 + rarity)
      if (isNew) notes.push(988)
      notes.forEach((n, i) => tone(n, n, 0.32, 0.2, i * 0.085, "triangle"))
    },
    over: () => [587, 494, 440, 294].forEach((n, i) => tone(n, n, 0.6, 0.17, i * 0.2, "triangle")),
  }
}
