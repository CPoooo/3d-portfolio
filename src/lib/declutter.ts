/**
 * Which place names to show when some would overlap, e.g. zoomed far out.
 * Pure: boxes in screen pixels, most important first.
 */
export type LabelBox = {
  id: string
  /** Centre across, bottom edge down. */
  x: number
  y: number
  width: number
  height: number
  /** Shown last frame. */
  shown: boolean
}

/** A hidden name needs this much room around it to appear... */
const ROOM_TO_SHOW = 6
/** ...and a shown one may touch its neighbour by this much before it goes, so names don't flicker at the edge. */
const OVERLAP_TO_HIDE = 4

/** The ids that fit, giving way to whatever comes earlier in the list. */
export function declutter(boxes: readonly LabelBox[]): Set<string> {
  const kept: LabelBox[] = []
  for (const b of boxes) {
    const room = b.shown ? -OVERLAP_TO_HIDE : ROOM_TO_SHOW
    const clash = kept.some(
      (k) => Math.abs(k.x - b.x) < (k.width + b.width) / 2 + room && b.y - b.height < k.y + room && k.y - k.height < b.y + room
    )
    if (!clash) kept.push(b)
  }
  return new Set(kept.map((b) => b.id))
}
