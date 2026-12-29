/**
 * Just enough of WebAudio to run a game's sounds without a browser. Everything asked of it is
 * written down in `log`, in order, so a test can say what a visitor would hear.
 */
export class FakeAudio {
  static made: FakeAudio[] = []
  /** A browser that has run out of sound says no. */
  static refuses = false

  log: string[] = []
  state: AudioContextState = "suspended"
  currentTime = 1
  sampleRate = 50
  onstatechange: (() => void) | null = null
  destination = { id: "speakers" }
  /** An iPhone in a call answers no until the call is over. */
  resumable = true
  private count = 0

  constructor() {
    if (FakeAudio.refuses) throw new Error("no more sound on this device")
    FakeAudio.made.push(this)
  }

  /** The browser changes its mind by itself: a call comes in, the screen locks. */
  become(state: AudioContextState) {
    this.state = state
    this.onstatechange?.()
  }

  // Plain functions, not vi.fn, which would quietly deal with a refusal the code forgot about.
  // Each takes a moment, as in a browser, so a change of mind can come in between.
  async resume() {
    await null
    if (this.state === "closed" || !this.resumable) throw new Error("can't resume")
    this.become("running")
  }
  async suspend() {
    await null
    if (this.state === "closed") throw new Error("already closed")
    this.become("suspended")
  }
  async close() {
    if (this.state === "closed") throw new Error("already closed")
    this.become("closed")
  }

  createGain = () => this.node("gain", "gain")
  createOscillator = () => this.node("tone", "frequency", "detune")
  createBiquadFilter = () => this.node("filter", "frequency", "Q", "gain")
  createBufferSource = () => this.node("noise", "playbackRate")
  createConvolver = () => this.node("room")
  createWaveShaper = () => this.node("ceiling")
  /** The noise a game fills in. */
  buffer = new Float32Array()
  createBuffer = (_: number, length: number) => {
    const data = new Float32Array(length)
    // Written straight in. One a game copies its own drawing into isn't the noise.
    return { getChannelData: () => (this.buffer = data), copyToChannel() {} }
  }

  private param(name: string) {
    const write = (what: string) => (...args: number[]) => {
      // A real browser throws at these, and the game would stop in the middle of a frame.
      if (!args.every(Number.isFinite)) throw new TypeError(`${name}.${what}(${args.join(", ")}) isn't a number`)
      if (what === "curve" && args[0] <= 0) throw new RangeError(`${name} can't curve down to ${args[0]}`)
      this.log.push(`${name}.${what}(${args.join(", ")})`)
    }
    let value = 0
    return {
      id: name,
      get value() {
        return value
      },
      set value(next: number) {
        value = next
        write("value")(next)
      },
      setValueAtTime: write("set"),
      setTargetAtTime: write("toward"),
      linearRampToValueAtTime: write("line"),
      exponentialRampToValueAtTime: write("curve"),
      cancelScheduledValues: write("cancel"),
    }
  }

  private node(kind: string, ...params: string[]) {
    const id = `${kind}${++this.count}`
    const say = (what: string) => (...args: number[]) => void this.log.push(`${id}.${what}(${args.join(", ")})`)
    return {
      id,
      context: this,
      ...Object.fromEntries(params.map((p) => [p, this.param(`${id}.${p}`)])),
      connect: (to: { id: string }) => (this.log.push(`${id} -> ${to.id}`), to),
      disconnect() {},
      start: say("start"),
      stop: say("stop"),
    }
  }

  static reset() {
    FakeAudio.made = []
    FakeAudio.refuses = false
  }
}
