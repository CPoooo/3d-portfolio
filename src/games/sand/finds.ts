/** The things to find. There is no score: these are only here to be stumbled on. */
import { Seen } from "./world"

export type Find = { bit: number; name: string; line: string; hint: string }

export const FINDS: readonly Find[] = [
  { bit: Seen.Damp, name: "Wet sand", line: "It holds its shape now. Castle, anyone?", hint: "Get some sand wet" },
  { bit: Seen.Sprout, name: "A sprout", line: "Seeds wake up on damp ground.", hint: "Give a seed a drink" },
  { bit: Seen.Bloom, name: "In bloom", line: "Flower, tree, cactus or tuft. You never know which.", hint: "Let something grow all the way up" },
  { bit: Seen.Steam, name: "Steam", line: "Fire and water never did get along.", hint: "Introduce fire to water" },
  { bit: Seen.Rain, name: "Rain", line: "The steam cooled down and came home.", hint: "Make steam, then wait" },
  { bit: Seen.Glass, name: "Glass", line: "Hot sand turns to glass. Real sand does too.", hint: "Hold fire against dry sand" },
  { bit: Seen.Popcorn, name: "Popcorn", line: "Not every seed becomes a flower.", hint: "Toast a seed" },
  { bit: Seen.Bonfire, name: "Bonfire", line: "The garden had a good run.", hint: "Take fire to something leafy" },
]

const ALL = FINDS.reduce((bits, find) => bits | find.bit, 0)

export const foundCount = (bits: number) => FINDS.filter((find) => bits & find.bit).length

/** Reads what was saved last time. Anything odd counts as nothing found yet. */
export function readFinds(saved: string | null): number {
  const bits = Number(saved)
  return Number.isInteger(bits) && bits > 0 ? bits & ALL : 0
}
