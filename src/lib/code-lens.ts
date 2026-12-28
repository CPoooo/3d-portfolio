/**
 * The code lens (spec 40), as pure functions: cutting a part's lines out of the island's own source, colouring
 * them, and framing the windmill beside the panel. The words are in src/content/lens.ts.
 */
import type { LensPart } from "@/content/lens"

/** `indent` is what its whole stretch is set in by, so each stretch can start at the edge. */
export type Line = { n: number; text: string; indent: number }

/** A part's lines, with their numbers in the file. Throws when a named text is gone: a unit test runs it on the real file. */
export function cutCode(source: string, part: Pick<LensPart, "id" | "code">): Line[] {
  const lines = source.split("\n")
  const find = (text: string, from = 0) => {
    const at = lines.findIndex((l, i) => i >= from && l.includes(text))
    if (at < 0) throw new Error(`The code lens shows "${text}" for ${part.id}, and it is no longer in the file`)
    return at
  }
  return part.code.flatMap(([from, to]) => {
    const first = find(from)
    const stretch = lines.slice(first, find(to, first) + 1)
    const indent = Math.min(...stretch.map((l) => l.length - l.trimStart().length))
    return stretch.map((text, i) => ({ n: first + i + 1, text, indent }))
  })
}

/** A line that only sets a number, like `blades: 8,`: its name and value, and what stands around the value. */
export function numberIn(text: string) {
  const m = /^(\s*(\w+): )(-?\d+(?:\.\d+)?)(,?)$/.exec(text)
  return m && { name: m[2], value: Number(m[3]), before: m[1], after: m[4] }
}

/** At most two decimals, as a person would write it. */
export const plain = (n: number) => String(Number(n.toFixed(2)))

/** The line as it reads with the numbers the visitor has set. */
export function withNumbers(text: string, tuned: Readonly<Record<string, number>>) {
  const n = numberIn(text)
  return n && n.name in tuned ? n.before + plain(tuned[n.name]) + n.after : text
}

export type Ink = "comment" | "string" | "tag" | "number" | "keyword" | "plain"
const INKS: Ink[] = ["comment", "string", "tag", "number", "keyword"]
const WORDS = /(\/\/.*$)|(".*?")|(<\/?\w+)|(-?\b\d+(?:\.\d+)?\b)|(\b(?:const|return|if|import|export|function)\b)/g

/** A line in coloured pieces, in order, with nothing left out. */
export function inWords(text: string): { text: string; ink: Ink }[] {
  const out: { text: string; ink: Ink }[] = []
  let at = 0
  for (const m of text.matchAll(WORDS)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), ink: "plain" })
    out.push({ text: m[0], ink: INKS[m.slice(1).findIndex((g) => g !== undefined)] })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at), ink: "plain" })
  return out
}

/* ------------------------------------------------------------------- framing */

/** How big the windmill is: half its width with the blades turning, and its height. */
export const MILL_SIZE = { half: 1.85, height: 7.1 }
/** What a finger may touch to mean the windmill, wide and high enough for the longest blades. */
export const MILL_TOUCH = { radius: 2.1, height: 7.5 }
/** Room left around it, as a share of its size, and the depth it takes up toward the camera. */
const MARGIN = 1.06
const DEPTH = 1.5

export type Free = { top: number; right: number; bottom: number }

/**
 * Where to look, from how far, and how many pixels to slide the picture so that point lands in the middle of what
 * the header and the panel leave free.
 */
export function lensFrame(screen: { width: number; height: number; fov: number }, free: Free, part: Pick<LensPart, "look" | "reach">) {
  const width = screen.width - free.right
  const height = screen.height - free.top - free.bottom
  // Beside the panel there is room to move in on the part. Over it, on a phone, the whole windmill stays in view.
  const beside = free.right > 0
  const [up, side] = beside ? [part.reach, part.reach] : [(MILL_SIZE.height / 2) * MARGIN, MILL_SIZE.half * MARGIN]
  // The slope of the view at the edge of the free area, from the middle of it.
  const slope = Math.tan((screen.fov * Math.PI) / 360) / screen.height
  return {
    look: beside ? part.look : ([0, MILL_SIZE.height / 2, 0] as const),
    distance: Math.max(up / (slope * height), side / (slope * width)) + DEPTH,
    slide: [free.right / 2, (free.bottom - free.top) / 2] as const,
  }
}

/** Which part a tap meant when it fell between two pieces: the nearest one at that height. */
export function partAtHeight(y: number) {
  return y < 0.4 ? "base" : y < 4.6 ? "legs" : "blades"
}
