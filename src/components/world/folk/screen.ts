/** Where the words are on the page. The world moves these elements each frame, as it does the place names (labels.tsx), so nothing renders in React for it. */
import type { FolkId } from "@/content/folk"

export const screen = {
  bubble: null as HTMLElement | null,
  /** The buttons are under a thumb, not a mouse. */
  touch: false,
  /** The three dots over whoever has something to mention. */
  dots: new Map<FolkId, HTMLElement>(),
}
