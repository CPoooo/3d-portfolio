/**
 * The twelve fish of the bay, and the four marks they leave on the water.
 * Every fish is invented. A fish's index is `ripple * 3 + rarity`.
 */

/** What the water shows before you ever see a fish. Learning these is the game. */
export const RIPPLES = [
  { id: "ring", name: "slow rings", clue: "Slow, wide rings" },
  { id: "pops", name: "quick pops", clue: "Quick pops that hop about" },
  { id: "wake", name: "a wake", clue: "A wake on the move" },
  { id: "bubbles", name: "bubbles", clue: "A patch of bubbles" },
] as const

export type RippleId = (typeof RIPPLES)[number]["id"]

export const HOURS = ["morning", "afternoon", "evening"] as const

export type Fish = {
  name: string
  /** One dry line for the journal. */
  line: string
  /** Shortest and longest, in centimetres. */
  size: readonly [number, number]
  points: number
  /** Hours it can be found in: indexes into HOURS. */
  hours: readonly number[]
  /** How hard it pulls. 1 is an honest fight. */
  strength: number
  /** Chance that its next move is a leap and not a dash. */
  leaps: number
  /** False tugs before the real one. */
  nibbles: readonly [number, number]
  /** Seconds you have once the float goes under. */
  window: number
}

const ALL_DAY = [0, 1, 2] as const

export const FISH: readonly Fish[] = [
  // Slow rings
  { name: "Buttonfin", line: "Holds the bay together. Nobody has thanked it.", size: [12, 22], points: 20, hours: ALL_DAY, strength: 0.6, leaps: 0.15, nibbles: [1, 2], window: 1.1 },
  { name: "Sandloaf", line: "Warm, golden and in no hurry.", size: [28, 46], points: 45, hours: ALL_DAY, strength: 0.85, leaps: 0.05, nibbles: [1, 2], window: 1 },
  { name: "Kettleback", line: "Whistles when cross. It is often cross.", size: [48, 80], points: 110, hours: [1], strength: 1.3, leaps: 0.2, nibbles: [1, 3], window: 0.85 },
  // Quick pops
  { name: "Pipsqueak", line: "Small fish. Enormous opinions.", size: [6, 12], points: 25, hours: ALL_DAY, strength: 0.55, leaps: 0.7, nibbles: [0, 1], window: 0.9 },
  { name: "Clipper", line: "Keeps important papers together. Eats them later.", size: [18, 34], points: 50, hours: ALL_DAY, strength: 0.8, leaps: 0.6, nibbles: [0, 2], window: 0.85 },
  { name: "Confettail", line: "Every splash is a party it wasn't invited to.", size: [20, 38], points: 120, hours: [0], strength: 1.2, leaps: 0.8, nibbles: [0, 2], window: 0.75 },
  // A wake
  { name: "Slipper", line: "There is only ever one.", size: [20, 32], points: 30, hours: ALL_DAY, strength: 0.7, leaps: 0.25, nibbles: [0, 1], window: 1 },
  { name: "Commuter", line: "Same route, same time, same seat.", size: [40, 70], points: 55, hours: [0, 1], strength: 1.05, leaps: 0.1, nibbles: [0, 1], window: 0.9 },
  { name: "Moon Kite", line: "Flies after dark. Somebody must be holding the string.", size: [55, 95], points: 130, hours: [2], strength: 1.3, leaps: 0.45, nibbles: [1, 2], window: 0.8 },
  // Bubbles
  { name: "Mumbler", line: "Has been telling the same story since spring.", size: [25, 44], points: 35, hours: ALL_DAY, strength: 0.75, leaps: 0.05, nibbles: [2, 3], window: 1 },
  { name: "Lampwick", line: "Leaves a light on for everyone.", size: [22, 40], points: 60, hours: [2], strength: 1, leaps: 0.1, nibbles: [2, 3], window: 0.9 },
  { name: "Brolly", line: "Opens indoors. Regrets nothing.", size: [50, 90], points: 140, hours: [0, 1], strength: 1.35, leaps: 0.3, nibbles: [2, 4], window: 0.8 },
]

export const rippleOf = (fish: number) => Math.floor(fish / 3)
export const rarityOf = (fish: number) => fish % 3

/** Where and when to look, for a fish that hasn't been caught yet. */
export function clueFor(fish: number) {
  const { hours } = FISH[fish]
  const when = hours.length === 3 ? ", any time of day" : ` in the ${hours.map((h) => HOURS[h]).join(" or ")}`
  return RIPPLES[rippleOf(fish)].clue + when
}
