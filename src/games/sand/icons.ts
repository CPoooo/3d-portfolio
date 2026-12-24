/** Toolbar pictures: flat paper shapes in the island's own colours. */
import { PALETTE } from "@/components/world/palette"
import type { Tool } from "./world"

const svg = (body: string) => `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${body}</svg>`
const line = `fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"`

export const TOOL_ICONS: Record<Tool, string> = {
  sand: svg(
    `<path d="M2 27 13 9.5l3 1L30 27z" fill="${PALETTE.mesa}"/><path d="M5.2 22 13 9.5l3 1L25.7 22l-5 1.5-8-2z" fill="${PALETTE.mesaLight}"/><path d="M9.3 15.4 13 9.5l3 1 4 4.7-5 1.8z" fill="${PALETTE.sand}"/>`,
  ),
  water: svg(
    `<path d="M16 3.5c5 6.5 8.5 10.5 8.5 15.5a8.5 8.5 0 0 1-17 0C7.5 14 11 10 16 3.5z" fill="${PALETTE.seaDeep}"/><path d="M16 3.5c5 6.5 8.5 10.5 8.5 15.5-4 2-6-2.5-9.5-1.5S9 21 7.5 19C7.5 14 11 10 16 3.5z" fill="${PALETTE.seaShallow}"/>`,
  ),
  seed: svg(
    `<path d="M16 28V15" stroke="${PALETTE.grassDeep}" stroke-width="3" stroke-linecap="round"/><path d="M16 17C8 18 4.5 13 4.5 7.5 11.5 7 16 10.5 16 17z" fill="${PALETTE.leaf}"/><path d="M16 14.5c0-6 4-9.5 11.5-9.5C27.5 11 23.5 15 16 14.5z" fill="${PALETTE.leafLight}"/><path d="M10 28.5c0-3 2.5-4.5 6-4.5s6 1.5 6 4.5z" fill="${PALETTE.bark}"/>`,
  ),
  stone: svg(
    `<path d="M4 25.5 6.5 14 14 7l10 2.5 4.5 9L26 26z" fill="#a7a29a"/><path d="M6.5 14 14 7l10 2.5 1.5 3-9 4.5z" fill="#e3dfd8"/>`,
  ),
  fire: svg(
    `<path d="M16 2.5c1.5 6 9.5 8.5 9.5 17a9.5 9.5 0 0 1-19 0c0-4 2-6 3.5-8.5l2.5 3C14 11 15 7 16 2.5z" fill="${PALETTE.mesa}"/><path d="M16.5 12c1 4 5 5 5 9.5a5.5 5.5 0 0 1-11 0c0-2.5 1.5-3.5 2.5-5l1.5 1.5c1-1.5 1.5-3.5 2-6z" fill="#ffc244"/>`,
  ),
  rubber: svg(
    `<path d="m4 21 13-14 10.5 8.5L15 28.5H9.5z" fill="#f26d85"/><path d="m4 21 5.5-6L20 24l-5 4.5H9.5z" fill="${PALETTE.white}" stroke="#cfd6de" stroke-width="1"/>`,
  ),
}

export const ACTION_ICONS = {
  scene: svg(`<path ${line} d="M4 25h24M7 25l6-10 4 5.5 3-4L25 25M22 10.5a2.5 2.5 0 1 0 .01 0"/>`),
  empty: svg(`<path ${line} d="M5 6v13h7M27 6v13h-7M12 19l-3 5M20 19l3 5M16 9v11M12.5 17l3.5 3.5 3.5-3.5M16 26v1"/>`),
  picture: svg(`<path ${line} d="M4 10.5h6l2-3.5h8l2 3.5h6V25H4zM16 13.5a4 4 0 1 0 .01 0"/>`),
  finds: svg(`<path ${line} d="M14 5a9 9 0 1 0 .01 0M20.5 20.5 27 27M14 9.5v.01M11 14h3v4"/>`),
}
