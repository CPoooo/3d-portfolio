/**
 * The paper: what was played, as holes, and how it is read back. Time is seconds of paper, not of
 * the clock: the paper only runs while somebody is playing. No page and no sound in here.
 */
export type Hole = { note: number; at: number; long: number; force: number }

/** Seconds of quiet before the paper stops, and how much of it is left between two bits of playing. */
export const QUIET = 1.6
/** Five minutes is all the paper there is. */
export const LONGEST = 300
const SHORTEST = 0.06
/** The longest hole there is. By now the string has died away, whether or not the key or the pedal is still down. */
export const RINGS = 8

/** Writes down playing. */
export function createPunch(holes: Hole[] = []) {
  /** Where the paper is. It carries on from the last hole. */
  let now = holes.length ? endOf(holes) + QUIET / 2 : 0
  let quiet = QUIET
  const open = new Map<number, Hole>()
  return {
    holes,
    get now() {
      return now
    },
    get running() {
      return open.size > 0 || quiet < QUIET
    },
    /** True if the note is being held down at this moment. */
    holding: (note: number) => open.has(note),
    step(seconds: number) {
      if (!open.size && quiet >= QUIET) return
      now += seconds
      quiet = open.size ? 0 : quiet + seconds
      for (const [note, hole] of open) {
        hole.long = Math.min(RINGS, Math.max(SHORTEST, now - hole.at))
        if (hole.long === RINGS) open.delete(note)
      }
    },
    down(note: number, force: number) {
      this.up(note)
      if (now > LONGEST) return
      const hole = { note, at: now, long: SHORTEST, force }
      holes.push(hole)
      open.set(note, hole)
      quiet = 0
    },
    up(note: number) {
      open.delete(note)
    },
    lift() {
      open.clear()
    },
  }
}

export const endOf = (holes: readonly Hole[]) => holes.reduce((end, h) => Math.max(end, h.at + h.long), 0)

export type Move = { note: number; at: number; force: number; down: boolean }

/** Reads paper: every key that has to go down or come up between here and there, in order. */
export function createReader(holes: readonly Hole[]) {
  const moves: Move[] = holes
    .flatMap((h) => [
      { note: h.note, at: h.at, force: h.force, down: true },
      { note: h.note, at: h.at + h.long, force: 0, down: false },
    ])
    // A key that is struck again comes up first.
    .sort((a, b) => a.at - b.at || Number(a.down) - Number(b.down))
  let next = 0
  return {
    until(to: number): Move[] {
      const from = next
      while (next < moves.length && moves[next].at <= to) next++
      return moves.slice(from, next)
    },
    get done() {
      return next >= moves.length
    },
  }
}

/** How early a note may be played and still count, in seconds. */
const EARLY = 0.4
/** Notes this close together are one chord. */
const TOGETHER = 0.04

/** Holds the paper at each note of the tune until somebody plays it. Nothing is ever wrong, only not yet. */
export function createWaiter(yours: readonly Hole[]) {
  const left = [...yours].sort((a, b) => a.at - b.at)
  return {
    /** The furthest the paper may run for now. */
    get wall() {
      return left.length ? left[0].at : Infinity
    },
    /** What to press next. */
    get asks() {
      return left.filter((h) => h.at - left[0].at < TOGETHER)
    },
    has: (hole: Hole) => left.includes(hole),
    /** The hole this note makes, if it was one to make. */
    play(note: number, now: number): Hole | null {
      const i = left.findIndex((h) => h.note === note && h.at - now < EARLY)
      return i < 0 ? null : left.splice(i, 1)[0]
    },
  }
}
