/**
 * What the island is made of (spec 26). No React and no three.js, so scripts and tests can read it.
 * The scene draws each part from the file of the same name in src/components/world/parts/.
 */
export type Part = {
  id: string
  /**
   * What proves when it arrived: the first commit in which this text appears in this file, as the
   * file was named then. Nobody types a hash, because a rebase would change it.
   */
  proof: { path: string; text: string }
  /** Order inside one commit, for the lever's folding only: higher goes first. Not history, and no page says it is. */
  layer: number
}

const SCENERY = "src/components/world/scenery.tsx"
const LANDMARKS = "src/components/world/landmarks.tsx"

export const PARTS = [
  { id: "sky", layer: 0, proof: { path: SCENERY, text: "export function Sky(" } },
  { id: "sea", layer: 0, proof: { path: SCENERY, text: "export function Sea(" } },
  { id: "far-islands", layer: 0, proof: { path: SCENERY, text: "export function FarIslands(" } },
  { id: "ground", layer: 1, proof: { path: SCENERY, text: "export function Island(" } },
  { id: "plaza", layer: 1, proof: { path: SCENERY, text: "The landing plaza" } },
  { id: "surf", layer: 2, proof: { path: SCENERY, text: "const foamFragment" } },
  { id: "ground-shadows", layer: 2, proof: { path: SCENERY, text: "blob ambient occlusion" } },
  { id: "trails", layer: 2, proof: { path: SCENERY, text: "Stepping-stone paths" } },
  { id: "clouds", layer: 3, proof: { path: SCENERY, text: "export function Clouds(" } },
  { id: "mesas", layer: 3, proof: { path: SCENERY, text: "const mesas: Instance[]" } },
  { id: "rocks", layer: 4, proof: { path: SCENERY, text: "const rocks: Instance[]" } },
  { id: "grass-tufts", layer: 4, proof: { path: SCENERY, text: "const tufts: Instance[]" } },
  { id: "flowers", layer: 4, proof: { path: SCENERY, text: "const flowers: Instance[]" } },
  { id: "small-cacti", layer: 5, proof: { path: SCENERY, text: "const cacti: Instance[]" } },
  { id: "palms", layer: 5, proof: { path: SCENERY, text: "const palms: Instance[]" } },
  { id: "trees", layer: 5, proof: { path: SCENERY, text: "const trunks: Instance[]" } },
  { id: "signpost", layer: 6, proof: { path: LANDMARKS, text: "export function Signpost(" } },
  { id: "pole", layer: 7, proof: { path: LANDMARKS, text: "function Pole(" } },
  { id: "printer", layer: 7, proof: { path: LANDMARKS, text: "function Printer(" } },
  { id: "mailbox", layer: 7, proof: { path: LANDMARKS, text: "function MailboxModel(" } },
  { id: "house", layer: 7, proof: { path: LANDMARKS, text: "function House(" } },
  { id: "big-tree", layer: 7, proof: { path: LANDMARKS, text: "function BigTree(" } },
  { id: "cactus", layer: 7, proof: { path: LANDMARKS, text: "function Cactus(" } },
  { id: "windmill", layer: 7, proof: { path: LANDMARKS, text: "function Windmill(" } },
  { id: "lighthouse", layer: 7, proof: { path: LANDMARKS, text: "function Lighthouse(" } },
  { id: "clock", layer: 7, proof: { path: "src/components/world/parts/clock.tsx", text: "export function Clock(" } },
  { id: "beach-ball", layer: 8, proof: { path: "src/components/world/parts/beach-ball.tsx", text: "export function BeachBall(" } },
  { id: "land", layer: 1, proof: { path: "src/components/world/parts/land.tsx", text: "export function Land(" } },
  { id: "needle", layer: 7, proof: { path: "src/components/world/parts/needle.tsx", text: "export function Needle(" } },
  { id: "stream", layer: 2, proof: { path: "src/components/world/parts/stream.tsx", text: "export function Stream(" } },
  { id: "wilds", layer: 5, proof: { path: "src/components/world/parts/wilds.tsx", text: "export function Wilds(" } },
  { id: "springs", layer: 8, proof: { path: "src/components/world/parts/springs.tsx", text: "export function Springs(" } },
  { id: "sparks", layer: 8, proof: { path: "src/components/world/parts/sparks.tsx", text: "export function Sparks(" } },
  { id: "arcade", layer: 8, proof: { path: "src/components/world/parts/arcade.tsx", text: "export function Arcade(" } },
  { id: "piano", layer: 8, proof: { path: "src/components/world/parts/piano.tsx", text: "export function Piano(" } },
] as const satisfies readonly Part[]
