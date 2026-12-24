import { PALETTE } from "@/components/world/palette"
import { round, snip, strip } from "./cut"

/**
 * The flat pieces. Each is a stack of paper sheets, drawn bottom sheet first in a box `100` wide
 * whose bottom edge is the ground. All of it is our own island: the same places, materials and
 * accents as the 3D landmarks, and nothing from anywhere else.
 */
export type Sheet = {
  d: string
  fill: string
  /** Part of the piece's silhouette: the white card behind it, and its shadow on the ground, follow it. */
  edge?: boolean
  /** Printed on the sheet below, so it has no thickness of its own. */
  ink?: boolean
}

export type Cutout = {
  /** Size on the map, in ground units. */
  width: number
  height: number
  /** Height of the drawing box, for a width of 100. */
  tall: number
  sheets: Sheet[]
}

export const CARD = "#fffdf7"

export const rect = (x: number, y: number, w: number, h: number, seed = 1) =>
  snip([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], seed, 0.6)

export function cutout(width: number, tall: number, sheets: Sheet[]): Cutout {
  return { width, height: (width * tall) / 100, tall, sheets }
}

/** Our own explorer: a white suit, a wide dark visor and a backpack, waving. The world's welcome uses it too, so it lives here, apart from the website's other pieces. */
export function explorer(): Cutout {
  return cutout(4.3, 140, [
    { d: snip([[20, 62], [80, 62], [84, 102], [16, 102]], 2), fill: "#9fb2cc", edge: true },
    { d: strip(39, 108, 37, 128, 19, 3), fill: "#dfe5ee", edge: true },
    { d: strip(61, 108, 63, 128, 19, 4), fill: "#dfe5ee", edge: true },
    { d: strip(74, 74, 91, 48, 15, 5), fill: PALETTE.suit, edge: true },
    { d: strip(27, 74, 14, 96, 15, 6), fill: PALETTE.suit, edge: true },
    { d: snip([[31, 60], [69, 60], [76, 88], [72, 112], [28, 112], [24, 88]], 7), fill: PALETTE.suit, edge: true },
    { d: rect(39, 84, 22, 12, 8), fill: PALETTE.accent },
    { d: round(50, 34, 33, 31, 9, 26), fill: PALETTE.suit, edge: true },
    { d: round(50, 36, 25, 18, 10, 22), fill: PALETTE.visor },
    { d: snip([[34, 30], [44, 25], [47, 28], [37, 34]], 11, 0.3), fill: "#6f87ad", ink: true },
  ])
}

const SHADE = PALETTE.shade
/** How far each sheet floats above the one below, in drawing units. */
const LIFT = 1.5

/** The white card a piece is mounted on, as one path. */
const silhouette = (c: Cutout) => c.sheets.filter((s) => s.edge).map((s) => s.d).join("")

/** One piece, face on. */
export function CutoutArt({ cutout: c }: { cutout: Cutout }) {
  const back = silhouette(c)
  return (
    <svg viewBox={`-4 -4 108 ${c.tall + 4}`} aria-hidden>
      <path d={back} fill={SHADE} fillOpacity={0.28} transform="translate(2.4 2)" />
      <path d={back} fill={CARD} stroke={CARD} strokeWidth={4.5} strokeLinejoin="round" />
      {c.sheets.map((s, i) =>
        s.ink ? (
          <path key={i} d={s.d} fill={s.fill} {...(s.fill === "none" && { stroke: "#2f7d3c", strokeWidth: 1.6, strokeDasharray: "5 6", strokeLinecap: "round" as const })} />
        ) : (
          <g key={i}>
            <path d={s.d} fill={SHADE} fillOpacity={0.22} transform={`translate(${LIFT} ${LIFT})`} />
            <path d={s.d} fill={s.fill} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.9} strokeLinejoin="round" />
          </g>
        )
      )}
    </svg>
  )
}

/** The same piece's shadow: its silhouette, laid on the ground. */
export function CutoutShadow({ cutout: c }: { cutout: Cutout }) {
  return (
    <svg viewBox={`-4 -4 108 ${c.tall + 4}`} aria-hidden>
      <path d={silhouette(c)} fill={SHADE} />
    </svg>
  )
}
