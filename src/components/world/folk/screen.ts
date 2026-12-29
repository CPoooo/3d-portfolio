/** Where the words are on the page. The world moves these elements each frame, as it does the place names (labels.tsx), so nothing renders in React for it. */
import type { FolkId } from "@/content/folk"
import { labelEls } from "../labels"

export const screen = {
  bubble: null as HTMLElement | null,
  /** The buttons are under a thumb, not a mouse. */
  touch: false,
  /** What hangs over each of them: their name when you are close, and three dots when they have something to mention. */
  plates: new Map<FolkId, HTMLElement>(),
}

/** Room to leave between a place's name and anything of ours, in pixels. */
const GAP = 4
const moved = new Set<HTMLElement>()

/** Place names step out of the way of these elements, and come back once there is room. */
export function makeWay(mine: readonly HTMLElement[]) {
  if (!mine.length && !moved.size) return
  const boxes = mine.map((el) => el.getBoundingClientRect())
  for (const el of labelEls.values()) {
    const b = el.getBoundingClientRect()
    const covered = boxes.some((m) => m.left < b.right + GAP && b.left < m.right + GAP && m.top < b.bottom + GAP && b.top < m.bottom + GAP)
    if (covered === moved.has(el)) continue
    // The scene writes the opacity itself, so this is the one thing here that is ours to set.
    el.style.visibility = covered ? "hidden" : ""
    if (covered) moved.add(el)
    else moved.delete(el)
  }
}
