/**
 * How the visitor's own boat looks: a colour for each part, and the shape they
 * cut the sail to. Kept on their device. No three.js, no React.
 */
import { PALETTE } from "../palette"
import { readCut, type Cut } from "./sail-cut"

/** The parts you can paint. The order is the number each vertex carries, from 1. */
export const PARTS = ["hull", "band", "trim", "floor", "sail", "foot", "flag", "stripe"] as const
export type Part = (typeof PARTS)[number]

export const PART_NAMES: Record<Part, string> = { hull: "Hull", band: "Waves", trim: "Rail", floor: "Floor", sail: "Sail", foot: "Sail foot", flag: "Flag", stripe: "Bench" }

/** The stack of coloured card there is to cut from. */
export const CARDS = {
  white: PALETTE.white,
  cream: PALETTE.sunDisc,
  sand: PALETTE.path,
  yellow: "#ffd35c",
  orange: PALETTE.accent,
  coral: "#ff6257",
  pink: "#ff9dbb",
  brick: PALETTE.mesaDark,
  brown: PALETTE.bark,
  green: PALETTE.grassDeep,
  mint: "#8be0b0",
  teal: PALETTE.seaShallow,
  blue: PALETTE.seaDeep,
  purple: "#8b63d6",
  grey: "#93a5b8",
  navy: PALETTE.visor,
} as const
export type CardName = keyof typeof CARDS
export const CARD_NAMES = Object.keys(CARDS) as CardName[]

export type Colours = Record<Part, CardName>
const set = (hull: CardName, band: CardName, trim: CardName, floor: CardName, sail: CardName, foot: CardName, flag: CardName, stripe: CardName): Colours => ({ hull, band, trim, floor, sail, foot, flag, stripe })

/** As it leaves the yard, then the ones "Surprise me" goes through. */
export const FIRST = set("brick", "orange", "cream", "sand", "white", "cream", "orange", "teal")
export const SURPRISES: readonly Colours[] = [
  set("navy", "blue", "white", "sand", "white", "blue", "coral", "coral"),
  set("green", "mint", "cream", "sand", "yellow", "cream", "green", "green"),
  set("purple", "pink", "white", "cream", "pink", "purple", "yellow", "purple"),
  set("navy", "navy", "yellow", "brown", "navy", "yellow", "yellow", "navy"),
  set("coral", "white", "teal", "sand", "coral", "white", "teal", "teal"),
  set("brown", "grey", "cream", "brown", "cream", "brick", "brick", "brick"),
  set("blue", "yellow", "white", "sand", "yellow", "coral", "blue", "coral"),
]

export const livery = {
  colours: { ...FIRST } as Colours,
  /** Null is the sail it came with. */
  cut: null as Cut | null,
}

const listeners = new Set<() => void>()
let version = 0
export const liveryStore = {
  get: () => version,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
}
function tell() {
  version++
  listeners.forEach((l) => l())
}
function changed() {
  tell()
  try {
    localStorage.setItem(KEY, JSON.stringify(livery))
  } catch {}
}

export function paint(part: Part, card: CardName) {
  if (livery.colours[part] === card) return
  livery.colours = { ...livery.colours, [part]: card }
  changed()
}

export function cutSail(cut: Cut | null) {
  livery.cut = cut
  changed()
}

/** The next set of colours in the stack that isn't the one it wears. */
let turn = -1
export function surprise() {
  turn = (turn + 1) % SURPRISES.length
  livery.colours = { ...SURPRISES[turn] }
  changed()
}

export function startOver() {
  livery.colours = { ...FIRST }
  livery.cut = null
  changed()
}

export const asNew = () => !livery.cut && PARTS.every((p) => livery.colours[p] === FIRST[p])

const KEY = "cp-boat"

/** Whatever is kept there, only real parts, real card and a sail that holds come out. */
export function readLivery(kept: unknown): { colours: Colours; cut: Cut | null } {
  const { colours, cut } = (kept && typeof kept === "object" ? kept : {}) as { colours?: Record<string, unknown>; cut?: unknown }
  const out = { ...FIRST }
  for (const p of PARTS) {
    const c = colours?.[p]
    if (typeof c === "string" && Object.hasOwn(CARDS, c)) out[p] = c as CardName
  }
  return { colours: out, cut: readCut(cut) }
}

export function recallLivery() {
  try {
    Object.assign(livery, readLivery(JSON.parse(localStorage.getItem(KEY) ?? "null")))
    tell()
  } catch {}
}
