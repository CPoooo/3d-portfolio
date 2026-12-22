/**
 * The stops on the rewind lever (spec 26): which commits they are, and the words around them.
 *
 * Only titles, retold decisions and photo descriptions are written here. Every date, author, message and count
 * comes from git, through scripts/history.mjs, into history.generated.json.
 *
 * To add a stop, once its commit is on main: add it to `stopNotes`, then run
 *   node scripts/photos.mjs && node scripts/history.mjs
 */

export type StopPhoto = {
  /** The page the photo is of. */
  page: "/" | "/play"
  /** Which moment: the loading screen, or the explorer standing on the island. Left out: the page as it opens. */
  moment?: "loading" | "landed"
  /** Taken as a touch screen, for the things only a touch screen shows. */
  touch?: true
  /** Walk to the place with this name first, as the places list called it that day. */
  visit?: string
  /** What it shows, for someone who can't see it. */
  alt: string
}

export type StopNote = {
  /** The first seven characters of its hash. The stop is found by this everywhere. */
  commit: string
  title: string
  /** What Cameron decided, retold. Never a quote. The id is its line in docs/DECISIONS.md. */
  decision?: { id: `D${number}`; told: string }
} & (
  | { photo: StopPhoto }
  /** Said in the photo's place, when that commit can't be photographed. */
  | { photo?: undefined; noPhoto: string }
)

/** Oldest first. A selection: the page says how many commits there really were. */
export const stopNotes: StopNote[] = [
  {
    commit: "038c4a9",
    title: "The first site",
    photo: { page: "/", alt: "A dark page with \"Cameron Pool\" in huge letters, stars, and a glowing purple and orange planet." },
  },
  {
    commit: "e56953b",
    title: "The ballpark",
    decision: { id: "D6", told: "Cameron turned the ballpark down and asked for a world with simple places." },
    photo: { page: "/play", alt: "A baseball field at night. A paper lineup card lists eight things to open, each with its own pitch." },
  },
  {
    commit: "3633d2f",
    title: "The island",
    decision: { id: "D7", told: "Cameron asked for the plain website to be one obvious tap away." },
    photo: { page: "/play", moment: "landed", alt: "The island seen from above. The explorer stands on a round plaza between green trees and red rocks, with a note on a pole and a printer nearby." },
  },
  {
    commit: "35d286e",
    title: "Color, wind and surf",
    decision: { id: "D12", told: "Cameron decided this look stays, so later work builds on it." },
    noPhoto: "This commit didn't build by itself. It went live together with the next one, so the next photo shows this look too.",
  },
  {
    commit: "2913653",
    title: "The explorer comes alive",
    photo: { page: "/play", moment: "landed", alt: "The explorer seen from lower down, with softer trees, banded red rocks and a deep blue sea reaching to far islands." },
  },
  {
    commit: "cd40c48",
    title: "Places that notice you",
    photo: { page: "/play", moment: "landed", visit: "Résumé", alt: "The explorer has walked up to the printer, and a sheet of paper is coming out of it." },
  },
  {
    commit: "202ae1c",
    title: "A joystick for phones",
    decision: { id: "D18", told: "Cameron later asked for the stick in one hand and the camera in the other, with a choice of side." },
    photo: { page: "/play", moment: "landed", touch: true, alt: "The island on a touch screen, with a round joystick in the bottom right corner." },
  },
  {
    commit: "129f66b",
    title: "The map",
    decision: { id: "D10", told: "Cameron asked for a small map in the world." },
    photo: { page: "/play", moment: "landed", alt: "The same view with a small round map of the island in the top right corner." },
  },
  {
    commit: "7f41c6e",
    title: "Straight into the world",
    decision: { id: "D14", told: "Cameron asked for visitors to land in the world at once, behind a loading screen." },
    photo: {
      page: "/play",
      moment: "loading",
      alt: "The loading screen: the explorer peeks out of a cloud above the line \"No, you're not being hacked. This is a portfolio.\"",
    },
  },
  {
    commit: "e5e6516",
    title: "The camera, attached",
    decision: { id: "D17", told: "Cameron asked for a camera that stays attached to the explorer, sits further back and zooms out with a pinch." },
    photo: { page: "/play", moment: "landed", alt: "The explorer from further back, so that the house on the left comes into view." },
  },
]

/** The first stop with an island. Everything still standing arrived in this one commit. */
export const islandCommit = "3633d2f"

/** Where a stop's photo is served from. */
export const photoPath = (commit: string) => `/history/${commit}.avif`

export const historyWords = {
  /** On the card at `islandCommit`. */
  allAtOnce: "All of this arrived in one commit.",
  /** Under every photo, so nobody takes the folding for a recording. */
  photoCaption:
    "The island shows today's parts, put back in the order they were made. The photo is how it looked that day, taken by building that commit again.",
  /** Says that the stops are a selection. */
  selection: (stops: number, commits: number) => `${stops} of ${commits} commits`,
} as const

/** Cameron's own words, exactly as he chose them (D31). No other quotes of his go on the site. */
export const cameronsWords = {
  /** When everything has folded away. */
  bareGround: "Minecraft survival island, day 1",
  /** When the island is back to today. */
  rebuilt: "Kinda cool, isn't it?",
  /** Beside the link to the specs. */
  besideSpecs: "It's not vibe coding if it's cool enough.",
} as const

export const specsUrl = "https://github.com/CPoooo/3d-portfolio/blob/main/docs/specs/MASTER.md"
