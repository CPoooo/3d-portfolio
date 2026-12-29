/**
 * Where each place stands, by hand (spec 26). Ground units: x to the right, z toward the landing
 * camera, and the middle of the plaza is [0, 0]. No React and no three.js, so scripts can read it.
 */
export type Landmark = "pole" | "printer" | "mailbox" | "house" | "tree" | "cactus" | "windmill" | "lighthouse" | "arcade" | "piano"

export type Spot = {
  /** The place's id in src/lib/world.ts. A project's is `project-` and its slug. */
  id: string
  landmark: Landmark
  position: [number, number]
  /** Which way its trail bows on the way there: 1 or -1. Left out, a trail bows away from the middle. */
  bow?: 1 | -1
  /** For a trail with another place in its way: a point it leaves toward, and bends round, instead of bowing. */
  by?: [number, number]
}

/**
 * The places the island began with, in the order it was planted around them. Every tree, stone and
 * flower stands where it does because of this list, so it never changes: not when a project goes,
 * and not when one arrives. Those go in LATER_PLACES.
 */
export const FIRST_PLACES: readonly Spot[] = [
  { id: "about", landmark: "pole", position: [-3.4, -2.6] },
  { id: "resume", landmark: "printer", position: [3.4, -2.6] },
  { id: "project-rabbit-holes", landmark: "house", position: [-10.31, 1.99] },
  { id: "project-undead-horizon", landmark: "cactus", position: [3.43, -9.92] },
  { id: "project-typesafe-todo-api", landmark: "tree", position: [-4.91, -14.18] },
  { id: "project-tic-tac-toe-minimax", landmark: "windmill", position: [14.73, 2.84] },
  { id: "contact", landmark: "mailbox", position: [0, 10.5] },
]

/** Places added since. Each clears the scenery in its own circle and on its own trail, and moves nothing else. */
export const LATER_PLACES: readonly Spot[] = [
  // Straight ahead of the landing spot, so it is in a phone's first view. The trail bows left, around the cactus.
  { id: "arcade", landmark: "arcade", position: [2, -17.5], bow: -1 },
  // The clearing between the house and the big tree. The note on its pole stands in the straight way there.
  { id: "piano", landmark: "piano", position: [-8, -9.2], by: [-6.4, -1.2] },
]

export function spotOf(id: string): Spot {
  const spot = [...FIRST_PLACES, ...LATER_PLACES].find((s) => s.id === id)
  if (!spot) throw new Error(`"${id}" has no spot on the island. Give it one in LATER_PLACES, in src/content/map.ts.`)
  return spot
}
