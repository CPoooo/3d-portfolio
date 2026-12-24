import { Fragment, type CSSProperties } from "react"

import { PALETTE } from "@/components/world/palette"
import type { Vec2 } from "@/lib/walk"
import { path, round, scallops } from "./cut"
import { CutoutArt, CutoutShadow, explorer, type Cutout } from "./cutout"
import { landmarkCutout, SCENERY } from "./cutouts"
import { coast, meadow, mesa, paperPieces, stones, tagLines } from "./map"
import { PaperMotion } from "./paper-motion"
import "./paper.css"

const pieces = paperPieces()

/** The lighter of the two sea papers. */
const SEA = "#2f97e2"

/** Half the width of the paper the map is cut from, in ground units. */
const HALF = 34

/** Scenery, placed by hand in its own biome, clear of the places and their trails. */
const PROPS: [keyof typeof SCENERY, number, number][] = [
  ["pine", -11.6, -15.6],
  ["tree", -15.2, -12.2],
  ["pine", -18.4, -8.6],
  ["tree", -2.8, -19.8],
  ["tree", -17.2, -2.4],
  ["tree", -10.6, -8],
  ["pine", -8.6, -11],
  ["butte", 9.6, -16.2],
  ["butte", 16.6, -9.6],
  ["saguaro", 10.6, -10.4],
  ["saguaro", 18.8, -2.2],
  ["redRock", 7.4, -6.4],
  ["redRock", 13.2, -5.2],
  ["palm", -14.6, 13.2],
  ["palm", 13.4, 13.6],
  ["palm", -9.2, 17.2],
  ["rock", 7.8, 17.6],
  ["rock", -6, 8.4],
  ["tuft", -5.8, -6.6],
  ["tuft", -15, 5],
  ["tuft", 9.4, 9.4],
  ["tuft", -4, 15.6],
  ["flower", -7.6, -3.6],
  ["flower", -12.8, -4.6],
  ["flower", -2.4, -8.8],
  ["flower", -8.4, 5.6],
]

const u = (n: number) => `calc(var(--u) * ${Math.round(n * 100) / 100})`

/** Where a flat piece stands. Its style is only numbers from the map. */
function spot([x, z]: Vec2, c: Cutout, order = 0): CSSProperties {
  return { left: u(x), top: u(z), "--w": u(c.width), "--h": u(c.height), "--i": order } as CSSProperties
}

/** One sheet of ground. Few and large, because each is a layer the phone has to hold in memory. */
function Ground({ level, children }: { level: number; children: React.ReactNode }) {
  return (
    <svg className="paper-sheet" style={{ "--level": level } as CSSProperties} viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`} aria-hidden>
      {children}
    </svg>
  )
}

/** A shape cut from coloured paper and laid on what's below, with its shadow and its pale cut edge. */
function Laid({ points, fill }: { points: Vec2[]; fill: string }) {
  const d = path(points)
  return (
    <>
      <path d={d} fill={PALETTE.shade} fillOpacity={0.2} transform="translate(0.3 0.55)" />
      <path d={d} fill={fill} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.16} strokeLinejoin="round" />
    </>
  )
}

/** A slow waver, so a long edge looks cut by hand and not by a saw. */
const waver = (points: Vec2[], by: number): Vec2[] =>
  points.map(([x, z], i) => {
    const k = 1 + ((Math.sin(i * 0.9) + Math.sin(i * 2.3 + 1)) * by) / 24
    return [x * k, z * k]
  })

function Scene() {
  const guide = explorer()
  return (
    <>
      <Ground level={0}>
        <Laid points={waver(coast(4.6), 0.25)} fill={PALETTE.seaShallow} />
        <Laid points={waver(coast(1.7), 0.2)} fill="#a9eef0" />
        <Laid points={waver(coast(), 0.12)} fill={PALETTE.sand} />
      </Ground>
      <Ground level={2}>
        <Laid points={waver(meadow(), 0.14)} fill={PALETTE.grass} />
        <path d={path(waver(meadow(2.6), 0.2))} fill={PALETTE.grassLight} fillOpacity={0.55} />
        <Laid points={waver(mesa(), 0.14)} fill={PALETTE.mesa} />
        <path d={path(waver(mesa(2.4), 0.2))} fill={PALETTE.mesaLight} fillOpacity={0.6} />
        <path d={round(0, 0.25, 4.1, 4.1, 4, 26)} fill={PALETTE.shade} fillOpacity={0.18} />
        <path d={round(0, 0, 4, 4, 3, 26)} fill={PALETTE.path} stroke={PALETTE.pathEdge} strokeWidth={0.3} />
        {pieces
          .filter((p) => Math.hypot(...p.at) > 6)
          .flatMap((p) => stones(p.at))
          .map(([x, z], i) => (
            <path key={i} d={round(x, z, 0.62, 0.5, i + 2, 9)} fill={PALETTE.path} stroke={PALETTE.pathEdge} strokeWidth={0.12} />
          ))}
      </Ground>

      {PROPS.map(([kind, x, z], i) => (
        <div key={i} className="paper-piece" style={spot([x, z], SCENERY[kind], i % 7)} aria-hidden>
          <div className="paper-shadow">
            <CutoutShadow cutout={SCENERY[kind]} />
          </div>
          <div className="paper-stand">
            <div className="paper-turn">
              <CutoutArt cutout={SCENERY[kind]} />
            </div>
          </div>
        </div>
      ))}

      {pieces.map((p, i) => {
        const c = landmarkCutout(p.landmark, p.accent)
        return (
          <div key={p.id} className="paper-piece" style={spot(p.at, c, i + 2)}>
            <div className="paper-shadow" aria-hidden>
              <CutoutShadow cutout={c} />
            </div>
            <a href={p.href} className="paper-stand" data-piece={p.id}>
              <span className="paper-tag">
                {tagLines(p.name).map((line, n) => (
                  <Fragment key={line}>
                    {n > 0 && " "}
                    <span>{line}</span>
                  </Fragment>
                ))}
              </span>
              <span className="paper-turn">
                <CutoutArt cutout={c} />
              </span>
            </a>
          </div>
        )
      })}
      <div className="paper-piece" style={spot([5.4, 11.4], guide, 1)} aria-hidden>
        <div className="paper-shadow">
          <CutoutShadow cutout={guide} />
        </div>
        <div className="paper-stand">
          <span className="paper-turn">
            <CutoutArt cutout={guide} />
          </span>
        </div>
      </div>
    </>
  )
}

function Cloud({ className }: { className: string }) {
  return (
    <svg className={`paper-cloud ${className}`} viewBox="0 10 120 52" aria-hidden>
      <g>
        <path d="M12 54L6 44 12 33 24 31 32 18 48 12 62 17 70 27 84 21 98 26 104 38 114 43 116 52 108 57 60 58z" fill={PALETTE.shade} fillOpacity={0.14} transform="translate(1.6 2.4)" />
        <path d="M12 54L6 44 12 33 24 31 32 18 48 12 62 17 70 27 84 21 98 26 104 38 114 43 116 52 108 57 60 58z" fill="#fff" />
        <path d="M30 52L26 45 34 40 46 41 54 36 66 39 74 46 72 52z" fill="#e6f2fc" />
      </g>
    </svg>
  )
}

/** A strip of sea with a scalloped top, as wide as any screen and filled to the bottom of the stage. */
function Waves({ className, fill, seed }: { className: string; fill: string; seed: number }) {
  const { sheet, edge } = scallops(2600, 40, 58, 13, seed)
  return (
    <div className={`paper-waves ${className}`} style={{ "--fill": fill } as CSSProperties}>
      <svg width="2600" height="40" aria-hidden>
        <path d={sheet} fill={PALETTE.shade} fillOpacity={0.14} transform="translate(0 -4)" />
        <path d={sheet} fill={fill} />
        <path d={edge} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.4} />
      </svg>
    </div>
  )
}

/** The island of the 3D world, cut from paper: flat pieces, standing up in real depth (spec 31). */
export function PaperIsland() {
  return (
    <div className="paper">
      <div className="paper-back" aria-hidden>
        <Cloud className="paper-cloud-1" />
        <Cloud className="paper-cloud-2" />
        <Waves className="paper-waves-1" fill={SEA} seed={2} />
        <Waves className="paper-waves-2" fill={PALETTE.seaDeep} seed={5} />
      </div>
      <nav className="paper-stage" aria-label="The island">
        <div className="paper-tilt">
          <div className="paper-ground">
            <Scene />
          </div>
        </div>
      </nav>
      <div className="paper-front" aria-hidden>
        <Waves className="paper-waves-3" fill={SEA} seed={8} />
        <Waves className="paper-waves-4" fill={PALETTE.seaDeep} seed={11} />
        <Waves className="paper-seam" fill="var(--sky)" seed={14} />
      </div>
      <PaperMotion />
    </div>
  )
}
