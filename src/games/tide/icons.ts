import { PALETTE as P } from "@/components/world/palette"
import type { UpgradeId } from "./rules"

const svg = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`
const dot = (x: number, y: number, r: number, fill: string = P.visor) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`
const line = (d: string, stroke: string, w = 4) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const pail = path("M9 25h30l-5 20H14z", P.skyTop) + path("M10.5 31h27l-1.3 5H11.8z", P.white) + path("M8 23h32v4H8z", P.visor)
const water = path("M2 34q5-7 11 0t11 0 11 0 11 0v12H2z", P.seaDeep)

/** Cut-paper pictures for the cards. */
export const ICONS: Record<UpgradeId, string> = {
  quick: svg(pail + dot(24, 19, 4) + dot(24, 10, 3.4) + dot(24, 3.5, 2.6)),
  heavy: svg(path("M10 27 16 11l16-3 9 14-5 16-18 3z", P.visor) + path("M16 11l16-3-6 13z", P.rock)),
  skip: svg(water + line("M4 24q6-15 13 5 7-17 13 2 5-12 10-13", P.mesaDark, 3) + dot(41, 17, 5)),
  fan: svg(pail + line("M24 20V7M16 21 7 10M32 21l9-11", P.mesaDark)),
  sand: svg(path("M7 44V28h7v4h6v-4h8v4h6v-4h7v16z", P.wetSand) + path("M15 27V14h5v3h8v-3h5v13z", P.mesaLight)),
  pearl: svg(path("M4 24q20-30 40 0z", P.mesaLight) + line("M24 22V9M15 22l-3-8M33 22l3-8", P.mesaDark, 2.5) + path("M4 32q20 22 40 0z", P.mesaLight) + dot(24, 28, 8, P.visor) + dot(24, 28, 6.5, P.white)),
  slack: svg(path("M2 12q5-6 11 0t11 0 11 0 11 0v6H2z", P.seaDeep) + line("M24 24v15M17 33l7 7 7-7", P.mesaDark)),
  comb: svg(path("M24 5 29.5 18l14 1-11 9 4 14-12.5-8-12.5 8 4-14-11-9 14-1z", P.accent)),
}

export const SHELL =
  `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 2 11a10 9 0 0 1 20 0z" fill="${P.mesaLight}"/><path d="M12 20V4M12 20 6 6M12 20l6-14" stroke="${P.mesaDark}" stroke-width="1.6"/></svg>`
export const PAUSE = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z" fill="currentColor"/></svg>`
