import { projects } from "./projects"

function project(slug: string) {
  const found = projects.find((p) => p.slug === slug)
  if (!found) throw new Error(`The arcade needs the project "${slug}"`)
  return found
}

const ticTacToe = project("tic-tac-toe-minimax")
const undeadHorizon = project("undead-horizon")

/** Every word the arcade says. The games bring their own words for what happens inside them. */
export const arcade = {
  /** The building on the island, and the part of the website that says the same. */
  place: {
    title: "Arcade",
    line: "Games you can play right here.",
    accent: "#ffd84a",
  },
  play: "Play it",
  games: {
    ticTacToe: {
      title: "Tic-tac-toe",
      line: "Four opponents who talk back, and a look at how they think.",
      project: ticTacToe.slug,
      page: ticTacToe.links.live ?? `/projects/${ticTacToe.slug}`,
    },
    undeadHorizon: {
      title: undeadHorizon.title,
      line: undeadHorizon.tagline,
      note: "Your saves here are separate from the full game's. Sign in there, not here.",
      project: undeadHorizon.slug,
      page: undeadHorizon.links.live ?? `/projects/${undeadHorizon.slug}`,
    },
  },
  frame: {
    close: "Close",
    sound: "Sound",
    fullGame: "Open the full game",
    fullGameShort: "Full game",
    loading: "Warming up the cabinet",
    broken: "This cabinet is out of order",
    brokenDetail: "It wouldn't start this time. Everything else still works.",
    brokenLink: "Go to its own page",
  },
}
