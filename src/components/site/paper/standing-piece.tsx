import { CutoutArt } from "./cutout"
import { landmarkCutout } from "./cutouts"
import { paperPieces } from "./map"

const pieces = new Map(paperPieces().map((p) => [p.id, p]))

/** A place's cutout on its own, beside the words about it: the same piece you tapped on the island. */
export function StandingPiece({ id, className }: { id: string; className?: string }) {
  const piece = pieces.get(id)
  if (!piece) return null
  return (
    <span aria-hidden className={`block ${className ?? ""}`}>
      <CutoutArt cutout={landmarkCutout(piece.landmark, piece.accent)} />
    </span>
  )
}
