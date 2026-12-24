/**
 * Every number and name the rules use. The field is five lanes wide. Down the
 * page runs from 0 (the horizon) to WALL (the sandcastles), whatever the
 * screen's size.
 */
export const LANES = 5
export const STEP = 1 / 120
/** A creature that gets this far down bites the castle in its lane. */
export const WALL = 97
/** Where the pebbles leave the bucket. */
export const MUZZLE = 106
export const LOW_WATER = 32
export const HIGH_WATER = 101
export const MAX_SAND = 3
export const PEBBLE_SPEED = 130
/** Pops closer together than this keep a chain going. */
export const CHAIN_GAP = 1.7
export const MAX_MULTIPLIER = 5

export type Kind = "fold" | "dart" | "crab" | "puffer" | "turtle" | "whale"

export type KindRules = {
  hp: number
  /** Own speed in water, before the tide pushes. */
  swim: number
  /** Speed on dry sand. Zero means the ebb strands it. */
  walk: number
  points: number
  /** Half its height, for pebbles to meet. */
  reach: number
  /** Half its width in lanes. */
  half: number
  /** Pebbles bounce off while it's in the water. */
  armoured?: true
  /** Seconds between steps to a neighbouring lane. */
  sidle?: number
}

export const KINDS: Record<Kind, KindRules> = {
  fold: { hp: 5, swim: 5, walk: 0, points: 10, reach: 4, half: 0.4 },
  dart: { hp: 3, swim: 11, walk: 0, points: 15, reach: 4, half: 0.4 },
  crab: { hp: 7, swim: 4.2, walk: 5.5, points: 20, reach: 4, half: 0.4, sidle: 2.6 },
  puffer: { hp: 10, swim: 4.4, walk: 0, points: 25, reach: 4.5, half: 0.4 },
  turtle: { hp: 10, swim: 3.8, walk: 0, points: 40, reach: 4.5, half: 0.4, armoured: true },
  whale: { hp: 190, swim: 2, walk: 0, points: 500, reach: 9, half: 1.4, sidle: 3.4 },
}

export const BURST = { damage: 7, lanes: 1.2, reach: 17 }

export type UpgradeId = "quick" | "heavy" | "skip" | "fan" | "sand" | "pearl" | "slack" | "comb"

export type Upgrade = { title: string; line: string; max: number }

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  quick: { title: "Quick pail", line: "Throw pebbles faster", max: 4 },
  heavy: { title: "Big pebbles", line: "Every hit lands half as hard again", max: 2 },
  skip: { title: "Skipping stones", line: "Pebbles carry on through one more", max: 2 },
  fan: { title: "Side pockets", line: "Every third throw hits next door too", max: 2 },
  sand: { title: "Wet sand", line: "Rebuild one layer on every castle", max: 99 },
  pearl: { title: "Pearl diver", line: "Undertow needs four fewer pearls", max: 2 },
  comb: { title: "Beachcombing", line: "Take 250 points and get on with it", max: 99 },
  slack: { title: "Long low tide", line: "They stay stranded a second longer", max: 2 },
}

export type Levels = Record<UpgradeId, number>

/** Pearls for a pop in the water, and for one on the sand. */
export const PEARLS = { afloat: 1, stranded: 2 }
/** A new round starts with some, so the first undertow comes in the first minute. */
export const FIRST_PEARLS = 8

export const fireGap = (l: Levels) => 0.27 * 0.88 ** l.quick
export const pebbleDamage = (l: Levels) => 2 + l.heavy
export const pearlsNeeded = (l: Levels) => 20 - 4 * l.pearl
