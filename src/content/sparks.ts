/**
 * What there is to play with on the big land (spec 42), by hand: spring pads that throw the explorer up, and
 * the sparks to find. Ground units, as in map.ts. No React and no three.js.
 */
export type Spring = {
  at: readonly [x: number, z: number]
  /** Speed it throws the explorer up at. The height reached is this squared, over 60. */
  up: number
}

export const SPRINGS: readonly Spring[] = [
  // On the way out of the plaza: the first one anybody meets.
  { at: [-5.5, -30], up: 24 },
  // Up on to the red plateau, and out of its canyon.
  { at: [22, -31], up: 27 },
  { at: [51.8, -61], up: 27 },
  // Over the stream, and up the west hills.
  { at: [-30, -32], up: 24 },
  { at: [-48, -52], up: 26 },
  // The long way round, and the shore of the cove.
  { at: [-42, -78], up: 24 },
  { at: [-14, -114], up: 28 },
  // At the foot of the Needle: a short cut to its second turn.
  { at: [18.2, -64], up: 30 },
]

export type SparkSpot = readonly [x: number, z: number, /** How far above the ground it hangs. */ up: number]

/** Twenty-four, one for each hour of the day. */
export const SPARKS: readonly SparkSpot[] = [
  // Out of the plaza, over the first spring, and on to the Needle.
  [-8.6, -23.5, 1.1],
  [-5.5, -30, 6.5],
  [-3.2, -40.5, 1.1],
  // Up the Needle's walkway, and in its ring at the top.
  [10.2, -72.2, 1.1],
  [-0.7, -52.5, 1.1],
  [-5.6, -72.2, 1.1],
  [8, -61.4, 1.1],
  [0, -64, 1.4],
  // The west: over the stream, on the hilltops, at the bay.
  [-30, -32, 7],
  [-46, -14, 1.1],
  [-60, -62, 1.1],
  [-48, -52, 9],
  [-74, -41, 0.9],
  // Round the back.
  [-36, -88, 1.1],
  [-42, -78, 7],
  [-14, -114, 10],
  // On the islet in the cove, and on the hill over it.
  [0, -128, 1.1],
  [22, -112, 1.1],
  // Red country: the plateau's edge, the canyon floor, the arch over it and the far beach.
  [22, -31, 9.5],
  [35.5, -33, 1.1],
  [51.8, -61, 9.5],
  [68, -48, 1.1],
  [43.5, -76, 1.1],
  [60, -104, 1.1],
]
