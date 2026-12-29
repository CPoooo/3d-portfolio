import type { Break } from "./engine"

/**
 * One gate each, and what the game looks like without it. Most gates stop the game or change nothing
 * you can see, so these were picked by hand out of 2,681 that were tried. The order is the order they
 * come in. If the processor changes they move, and a test says so.
 */
export const WRECKS: readonly Break[] = [
  { part: 364, lane: 6, at: 0 }, // The explorer leaves a hundred explorers behind.
  { part: 334, lane: 5, at: 0 }, // The mountains grow into the sea.
  { part: 730, lane: 29, at: 0 }, // Everyone is a blue ghost.
  { part: 444, lane: 22, at: 1 }, // Everything melts sideways.
  { part: 479, lane: 3, at: 1 }, // The explorer is a green box, and so is the cactus.
  { part: 288, lane: 27, at: 0 }, // Green boxes, and nobody in them.
  { part: 780, lane: 1, at: 0 }, // The mountains turn into castles.
  { part: 602, lane: 1, at: 0 }, // Stripes, and then nothing moves any more.
]
