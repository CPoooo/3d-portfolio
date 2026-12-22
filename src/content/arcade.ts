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
  games: {
    ticTacToe: {
      title: "Tic-tac-toe",
      line: "Four opponents who talk back, and a look at how they think.",
      page: ticTacToe.links.live ?? `/projects/${ticTacToe.slug}`,
    },
    undeadHorizon: {
      title: undeadHorizon.title,
      line: undeadHorizon.tagline,
      href: undeadHorizon.links.live ?? `/projects/${undeadHorizon.slug}`,
    },
  },
  frame: {
    close: "Close",
    sound: "Sound",
    loading: "Warming up the cabinet",
    broken: "This cabinet is out of order",
    brokenDetail: "It wouldn't start this time. Everything else still works.",
    brokenLink: "Go to the game's own page",
  },
}
