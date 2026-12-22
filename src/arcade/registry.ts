import { arcade } from "@/content/arcade"
import type { Cabinet } from "./contract"

/** The arcade's cabinets, in the order they stand. No game code in here: `load` fetches it when a cabinet opens. */
export const cabinets: Cabinet[] = [
  {
    id: "tic-tac-toe",
    kind: "module",
    ...arcade.games.ticTacToe,
    load: () => import("./games/tic-tac-toe/arcade.js"),
  },
  { id: "undead-horizon", kind: "page", ...arcade.games.undeadHorizon },
]
