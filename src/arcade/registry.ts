import { arcade } from "@/content/arcade"
import type { Cabinet } from "./contract"

/**
 * The arcade's cabinets, in the order they stand. No game code in here: `load` fetches it when a
 * cabinet opens. A new game is one entry here and its words in src/content/arcade.ts.
 */
export const cabinets: Cabinet[] = [
  { id: "tic-tac-toe", ...arcade.games.ticTacToe, load: () => import("./games/tic-tac-toe/arcade.js") },
  {
    id: "undead-horizon",
    ...arcade.games.undeadHorizon,
    fullGame: true,
    silent: true, // It has its own sound settings, and one address can't mute another.
    load: () => import("./framed-site").then((m) => m.framedSite({ id: "undead-horizon", url: arcade.games.undeadHorizon.page, title: arcade.games.undeadHorizon.title })),
  },
  { id: "tide", ...arcade.games.tide, load: () => import("@/games/tide") },
  { id: "sand", ...arcade.games.sand, load: () => import("@/games/sand") },
  { id: "fishing", ...arcade.games.fishing, load: () => import("@/games/fishing") },
  { id: "cornerfold", ...arcade.games.cornerfold, load: () => import("@/games/racer") },
  { id: "flyer", ...arcade.games.flyer, load: () => import("@/games/flyer") },
  { id: "piano", ...arcade.games.piano, aloud: true, load: () => import("@/games/piano") },
  { id: "gate", ...arcade.games.gate, silent: true, load: () => import("@/games/gate") },
]

export const cabinetById = (id: string) => cabinets.find((c) => c.id === id)

/** The cabinet that plays a project, if one does. */
export const cabinetOf = (projectSlug: string) => cabinets.find((c) => c.project === projectSlug)
