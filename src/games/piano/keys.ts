/** The keyboard as numbers: where each key is, and which one a finger is on. No page in here. */

/** C2, the lowest key, and how many white keys there are from it: five octaves and the C on top. */
export const LOWEST = 36
export const WHITES = 36
export const HIGHEST = LOWEST + 60

const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11]
/** Black keys are this wide against a white one, and reach this far down it. */
export const BLACK_WIDE = 0.6
export const BLACK_LONG = 0.61

/** The note of a white key, counted from the lowest. */
export const whiteNote = (i: number) => LOWEST + 12 * Math.floor(i / 7) + WHITE_STEPS[((i % 7) + 7) % 7]
export const isBlack = (note: number) => !WHITE_STEPS.includes((note - LOWEST) % 12)
/** True when a black key follows this white one. */
export const hasBlack = (i: number) => i < WHITES - 1 && whiteNote(i + 1) - whiteNote(i) === 2

/** Where the middle of a key is, in white keys from the lowest. */
export function placeOf(note: number) {
  const octave = Math.floor((note - LOWEST) / 12)
  const step = (note - LOWEST) % 12
  const white = WHITE_STEPS.indexOf(step)
  return octave * 7 + (white >= 0 ? white + 0.5 : WHITE_STEPS.indexOf(step - 1) + 1)
}

/** The key under a point. `x` is in white keys from the lowest, `y` runs from 0 at the back to 1 at the front. */
export function keyAt(x: number, y: number): number | null {
  const white = Math.floor(x)
  if (white < 0 || white >= WHITES || y < 0 || y > 1) return null
  if (y < BLACK_LONG) {
    const line = Math.round(x)
    if (Math.abs(x - line) < BLACK_WIDE / 2 && line > 0 && hasBlack(line - 1)) return whiteNote(line - 1) + 1
  }
  return whiteNote(white)
}

/** A finger near the front of a key has more of a lever, so it plays louder. */
export const forceAt = (y: number) => 0.55 + 0.4 * Math.min(1, Math.max(0, y))

/** How many white keys to show across so many pixels: whole octaves where they fit, and never keys too thin for a finger. */
export function howMany(width: number, thinnest: number) {
  const fits = Math.floor(width / thinnest)
  return [22, 18, 15, 8].find((n) => n <= fits) ?? Math.max(5, fits)
}

/** Computer keys, by where they are and not by what they say, in half steps from the C under "A". */
export const TYPED: Record<string, number> = Object.fromEntries(
  ["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon", "Quote"].map((code, i) => [code, i])
)
const SAYS: Record<string, string> = { Semicolon: ";", Quote: "'" }
/** What to print on a key, by half steps from the C under "A". */
export const LETTERS = Object.keys(TYPED).map((code) => SAYS[code] ?? code.slice(3))
