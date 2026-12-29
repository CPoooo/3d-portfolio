import { PALETTE } from "@/components/world/palette"

/**
 * One small paper sign for each cabinet, so a list of games can be told apart at a glance.
 * Drawn here, in a 24 by 24 box: the first path is filled, the second is a line.
 */
const SIGNS: Record<string, { paper: string; fill?: string; line?: string }> = {
  "tic-tac-toe": { paper: PALETTE.skyMid, line: "M4 5l6 6M10 5l-6 6M14 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 5h5M4 17h5" },
  "undead-horizon": { paper: PALETTE.mesaLight, fill: "M3 20a9 9 0 0 1 18 0z", line: "M12 11V4M12 7H8V5M12 8h4V6M2 20h20" },
  tide: { paper: PALETTE.seaShallow, fill: "M7 12V6h2v1.5h2V6h2v1.5h2V6h2v6z", line: "M2 16q2.5-3 5 0t5 0t5 0t5 0M2 20q2.5-3 5 0t5 0t5 0t5 0" },
  sand: { paper: PALETTE.coast, fill: "M3 20q9-14 18 0z", line: "M12 3v2M12 7.5v1M9 5v1M15 5v1" },
  fishing: { paper: PALETTE.skyHorizon, fill: "M3 13q6-7 12 0l5-4v8l-5-4q-6 7-12 0z", line: "M7 4v3" },
  flyer: { paper: PALETTE.cloudShade, fill: "M4 10L21 3l-6 17-3.5-6.5z", line: "M2.5 15.5h3M3.5 19.5h4" },
  piano: { paper: "#ff9f92", fill: "M3 20v-9h18v9z", line: "M7 11V3.5h10V11M8.5 11v5M12 11v5M15.5 11v5" },
  cornerfold: { paper: PALETTE.grassLight, fill: "M3 15l3-5h7l6 3v3H3z", line: "M7 18a1.5 1.5 0 1 0 .01 0M16 18a1.5 1.5 0 1 0 .01 0" },
  gate: { paper: PALETTE.wetSand, fill: "M7 5h4.5a7 7 0 0 1 0 14H7z", line: "M2.5 9H7M2.5 15H7M19 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0" },
}

/** A sign for every cabinet, by its id. */
export const gameSigns = Object.fromEntries(
  Object.entries(SIGNS).map(([id, sign]) => [
    id,
    <span key={id} aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl" style={{ background: sign.paper, color: PALETTE.visor }}>
      <svg viewBox="0 0 24 24" className="size-8" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {sign.fill && <path d={sign.fill} fill="currentColor" />}
        {sign.line && <path d={sign.line} stroke="currentColor" />}
      </svg>
    </span>,
  ])
)
