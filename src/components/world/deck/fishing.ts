/**
 * Fishing off the deck: cast, watch the float, and pull when it goes right
 * under. One button does all of it. Pure: time and chance are handed in.
 */
export type Paint = { body: string; belly: string; fin: string }
export type Fish = {
  id: string
  name: string
  /** What it says on the card. */
  line: string
  /** Shortest and longest, in centimetres. */
  size: readonly [number, number]
  /** How many tickets it has in the draw. */
  tickets: number
  /** Length, height and tail of the cut-out, in the deck's measures. */
  cut: readonly [long: number, tall: number, tail: number]
  paint: Paint
}

export const FISH: readonly Fish[] = [
  { id: "carp", name: "Crease carp", line: "Folds neatly in half. Would rather not.", size: [18, 46], tickets: 10, cut: [0.8, 0.36, 0.28], paint: { body: "#ff8a3d", belly: "#fff6dc", fin: "#b44c2b" } },
  { id: "bass", name: "Dog-eared bass", line: "Someone has clearly read this one before.", size: [22, 58], tickets: 9, cut: [0.95, 0.42, 0.26], paint: { body: "#3fa37a", belly: "#d9f2c4", fin: "#22664c" } },
  { id: "sole", name: "Envelope sole", line: "Return to sender.", size: [15, 38], tickets: 8, cut: [0.85, 0.6, 0.14], paint: { body: "#f3e3bb", belly: "#fbfbf8", fin: "#e84d4d" } },
  { id: "eel", name: "Paperclip eel", line: "Holds everything together. Badly.", size: [40, 110], tickets: 7, cut: [1.5, 0.16, 0.12], paint: { body: "#8fa3b8", belly: "#d5dfe8", fin: "#5b6f86" } },
  { id: "puffer", name: "Confetti puffer", line: "Do not open indoors.", size: [9, 24], tickets: 6, cut: [0.6, 0.58, 0.14], paint: { body: "#ffd35c", belly: "#fff6dc", fin: "#ff8fab" } },
  { id: "ray", name: "Origami ray", line: "Forty-two folds, one opinion.", size: [50, 120], tickets: 4, cut: [1.05, 0.8, 0.42], paint: { body: "#5a7bd8", belly: "#cfe3f7", fin: "#33509e" } },
  { id: "boot", name: "Left boot", line: "The right one is somewhere out there.", size: [27, 31], tickets: 3, cut: [0.55, 0.55, 0], paint: { body: "#3a4760", belly: "#5b6f86", fin: "#ff8a3d" } },
  { id: "moonfish", name: "Blank page", line: "The rarest of all. Stares back.", size: [70, 140], tickets: 1, cut: [1.15, 0.86, 0.3], paint: { body: "#fbfbf8", belly: "#ffffff", fin: "#cfe3f7" } },
]

export type Catch = { fish: Fish; cm: number }
type Phase = "ready" | "cast" | "wait" | "bite" | "reel" | "landed" | "lost"

export type Fishing = {
  phase: Phase
  /** Seconds in this phase. */
  t: number
  /** When it bites, and when it only nibbles, in seconds of waiting. */
  bite: number
  nibbles: number[]
  caught: Catch | null
  /** Why it got away. */
  why: "early" | "late" | null
}

export const newFishing = (): Fishing => ({ phase: "ready", t: 0, bite: 0, nibbles: [], caught: null, why: null })

/** Seconds: the line in the air, the chance you get, the haul, and how long the news stays up. */
export const TIMES = { cast: 0.75, window: 1.15, reel: 0.8, landed: 7, lost: 2.4 } as const
const WAIT = { least: 2.2, most: 6.5 } as const
/** A nibble lasts this long. */
export const NIBBLE = 0.35

const enter = (f: Fishing, phase: Phase) => {
  f.phase = phase
  f.t = 0
}

export function cast(f: Fishing, random: () => number) {
  f.bite = WAIT.least + (WAIT.most - WAIT.least) * random()
  // Up to two false alarms, never close enough to the bite to be mistaken for it.
  f.nibbles = [random(), random()].map((r) => r * f.bite * 1.6).filter((t) => t > 0.5 && t < f.bite - NIBBLE - 0.4)
  f.caught = f.why = null
  enter(f, "cast")
}

/** The button: throws, strikes, or throws again. */
export function pull(f: Fishing, random: () => number) {
  if (f.phase === "ready" || f.phase === "landed" || f.phase === "lost") return cast(f, random)
  if (f.phase === "bite") {
    f.caught = draw(random)
    return enter(f, "reel")
  }
  if (f.phase === "wait") {
    f.why = "early"
    enter(f, "lost")
  }
}

/** Move on by `dt`. Returns the catch on the frame it lands. */
export function stepFishing(f: Fishing, dt: number): Catch | null {
  f.t += dt
  if (f.phase === "cast" && f.t >= TIMES.cast) enter(f, "wait")
  else if (f.phase === "wait" && f.t >= f.bite) enter(f, "bite")
  else if (f.phase === "bite" && f.t >= TIMES.window) {
    f.why = "late"
    enter(f, "lost")
  } else if (f.phase === "reel" && f.t >= TIMES.reel) {
    enter(f, "landed")
    return f.caught
  } else if ((f.phase === "landed" && f.t >= TIMES.landed) || (f.phase === "lost" && f.t >= TIMES.lost)) enter(f, "ready")
  return null
}

export function draw(random: () => number): Catch {
  let ticket = random() * FISH.reduce((n, f) => n + f.tickets, 0)
  const fish = FISH.find((f) => (ticket -= f.tickets) < 0) ?? FISH[0]
  // Middling ones are common, whoppers are not.
  const r = (random() + random()) / 2
  return { fish, cm: Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * r) }
}

/** How far under the float is: 0 riding high, 1 gone. */
export function dip(f: Fishing) {
  if (f.phase === "bite") return 1
  if (f.phase !== "wait") return 0
  const n = f.nibbles.find((t) => f.t >= t && f.t < t + NIBBLE)
  return n === undefined ? 0 : 0.35 * Math.sin(((f.t - n) / NIBBLE) * Math.PI)
}

/** The biggest of each kind, in centimetres. */
export type Book = Record<string, number>

/** Write a catch in the book. True if it is a new kind or the biggest yet. */
export function enterCatch(book: Book, { fish, cm }: Catch) {
  const best = book[fish.id]
  if (best !== undefined && best >= cm) return false
  book[fish.id] = cm
  return true
}

/** A book read back from the visitor's own device, whatever is in there. */
export function readBook(kept: unknown): Book {
  const book: Book = {}
  if (kept && typeof kept === "object")
    for (const { id } of FISH) {
      const cm = (kept as Record<string, unknown>)[id]
      if (typeof cm === "number" && Number.isFinite(cm) && cm > 0) book[id] = cm
    }
  return book
}
