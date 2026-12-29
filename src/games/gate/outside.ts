import { PALETTE as P } from "@/components/world/palette"
import { WORDS } from "./words"

/** The beach and the arcade cabinet, in the game's pixels: the screen is 0,0 to 128,96. All flat paper shapes. */
const C = {
  sky: P.skyTop, sky2: P.skyMid, sky3: P.skyHorizon, sun: P.sunDisc, sea: P.seaDeep, sea2: P.seaShallow, sand: P.sand, wet: P.wetSand,
  mesa: P.mesa, mesaL: P.mesaLight, mesaD: P.mesaDark, navy: P.visor, white: P.white, orange: P.accent, rock: P.rock,
  leaf: P.leaf, leafL: P.leafLight, bark: P.bark, shade: P.shade, darkBark: "#744a2f", night: "#24385c", black: "#0f1a2e",
}
const px = (rows: string[], x: number, y: number, s: number, ink: string) => rows.map((r, j) => [...r.matchAll(/#+/g)].map((m) => `<rect x="${x + m.index * s}" y="${y + j * s}" width="${m[0].length * s}" height="${s}" fill="${ink}"/>`).join("")).join("")
const LETTERS: Record<string, string[]> = { L: ["#...", "#...", "#...", "#...", "####"], O: [".##.", "#..#", "#..#", "#..#", ".##."], W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"], T: ["###", ".#.", ".#.", ".#.", ".#."], I: ["#", "#", "#", "#", "#"], D: ["###.", "#..#", "#..#", "#..#", "###."], E: ["###", "#..", "##.", "#..", "###"] }
/** The name of the game in lights, letter by letter. */
function sign(name: string) {
  let at = 5
  return [...name].map((letter, i) => {
    const rows = LETTERS[letter]
    const x = at
    at += rows ? (rows[0].length + 1) * 3.4 : 12
    return rows ? px(rows, x, -40, 3.4, i % 2 ? C.sun : C.sea2) : ""
  }).join("")
}
const palm = (x: number, y: number, s: number, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
  <path d="M0 0C4-30 2-62 14-92l8 2C12-60 12-30 10 0z" fill="${C.bark}"/><path d="M5 0c3-32 2-60 13-91l4 1C12-60 12-30 10 0z" fill="${C.darkBark}"/>
  ${[[-46, -4], [-34, -30], [2, -44], [40, -34], [52, -4], [30, 18], [-24, 18]].map(([dx, dy], i) => `<path d="M18-90Q${18 + dx * 0.5 - dy * 0.35} ${-90 + dy * 0.7 - 12} ${18 + dx} ${-90 + dy + 10}Q${18 + dx * 0.55} ${-90 + dy * 0.45 + 6} 18-90z" fill="${i % 2 ? C.leaf : C.leafL}"/>`).join("")}
  <circle cx="16" cy="-86" r="4" fill="${C.darkBark}"/><circle cx="23" cy="-85" r="4" fill="${C.bark}"/></g>`
const BOX = [-736, -420, 1600, 1040]
/** A plain strip of the beach, all the way across, for a phone held sideways. */
const band = (top: number, bottom: number, ink: string) => `<rect x="${BOX[0]}" y="${top}" width="${BOX[2]}" height="${bottom - top}" fill="${ink}"/>`
export const outside = () => `<svg class="outside" xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.join(" ")}" width="${BOX[2]}" height="${BOX[3]}" style="left:${BOX[0]}px;top:${BOX[1]}px;transform-origin:${-BOX[0]}px ${-BOX[1]}px" aria-hidden="true">
<defs><linearGradient id="air" x2="0" y2="1"><stop stop-color="${C.sky}"/><stop offset=".62" stop-color="${C.sky2}"/><stop offset="1" stop-color="${C.sky3}"/></linearGradient></defs>
${band(-420, 140, "url(#air)")}
<circle cx="-22" cy="-122" r="26" fill="${C.sun}"/>
<g fill="${C.white}"><path d="M100-150h70a14 14 0 0 0-14-20a20 20 0 0 0-36-6a16 16 0 0 0-26 12a8 8 0 0 0 6 14z"/><path d="M-210-90h84a16 16 0 0 0-18-22a22 22 0 0 0-40-6a17 17 0 0 0-28 14a8 8 0 0 0 2 14z"/><path d="M270-60h90a16 16 0 0 0-18-22a24 24 0 0 0-44-4a17 17 0 0 0-28 12z"/></g>
<path d="M-460 120l40-30 60-6 24-34h96l20 30 46 12 34 28 660-8 30-26h50l18-34h70l22 40 30 40z" fill="${C.mesa}"/>
<path d="M-336 50h96l8 12h-112zM498 52h70v12h-78z" fill="${C.mesaL}"/>
${band(112, 184, C.sea)}${band(182, 191, C.sea2)}${band(190, 197, C.white)}${band(196, 213, C.wet)}${band(212, 620, C.sand)}
<g fill="${C.sea2}">${[-420, -330, -250, -140, -60, 180, 240, 330, 420, 500].map((x, i) => `<rect x="${x}" y="${124 + (i * 17) % 40}" width="${26 + (i % 3) * 10}" height="3" rx="1.5"/>`).join("")}</g>
<path d="M-460 182q60-10 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0V200H-460z" fill="${C.sea2}"/>
<path d="M-460 190q60-10 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0V206H-460z" fill="${C.white}"/>
<path d="M-460 196q60-10 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0V620H-460z" fill="${C.wet}"/>
<path d="M-460 212q130-16 260-4t260-4 260 4 300-4V620H-460z" fill="${C.sand}"/>
${palm(-86, 236, 1.7)}${palm(236, 230, 1.35, -1)}
<path d="M-40 214H190l-30 14H-60z" fill="${C.shade}" opacity=".18"/>
<!-- the cabinet -->
<path d="M150-56l12 8v258l-12 6z" fill="${C.mesaD}"/>
<rect x="-24" y="-58" width="176" height="274" rx="7" fill="${C.mesa}"/>
<rect x="-18" y="-52" width="164" height="262" rx="4" fill="${C.navy}"/>
<rect x="-14" y="-49" width="156" height="34" rx="4" fill="${C.night}"/>${sign("LOW TIDE")}
<rect x="-8" y="-8" width="144" height="112" rx="6" fill="${C.black}"/>
<path d="M-18 112h164l10 26H-28z" fill="${C.white}"/><path d="M-28 138h184v7H-28z" fill="${C.rock}"/>
<ellipse cx="8" cy="128" rx="9" ry="3" fill="${C.navy}"/><rect x="6.500" y="108" width="3" height="20" fill="${C.rock}"/><circle cx="8" cy="107" r="7" fill="${C.sea}"/><circle cx="6" cy="105" r="2" fill="${C.sky3}"/>
<ellipse cx="104" cy="128" rx="13" ry="5" fill="${C.mesaD}"/><ellipse cx="104" cy="125.500" rx="13" ry="5" fill="${C.orange}"/>
<rect x="24" y="152" width="80" height="44" rx="4" fill="${C.night}"/><rect x="36" y="160" width="12" height="16" rx="2" fill="${C.navy}"/><rect x="80" y="160" width="12" height="16" rx="2" fill="${C.navy}"/><rect x="41" y="163" width="2" height="10" fill="${C.orange}"/><rect x="85" y="163" width="2" height="10" fill="${C.orange}"/>
<g transform="rotate(-4 64 184)"><rect x="17" y="178" width="96" height="17" rx="1.500" fill="${C.shade}" opacity=".3" transform="translate(1.500 2)"/><rect x="17" y="178" width="96" height="17" rx="1.500" fill="${C.sun}"/><text x="65" y="190" text-anchor="middle" font-size="8.6" fill="${C.navy}">${WORDS.sign}</text></g>
</svg>`
