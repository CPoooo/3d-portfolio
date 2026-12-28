import type { Ink } from "@/lib/code-lens"

/** The code's sheet and its colours, on the windmill and in the panel. All read at 4.5 to 1 or better on the sheet. */
export const SHEET = "#14213a"
export const INK: Record<Ink, string> = {
  keyword: "#ff9d5c",
  string: "#8fe07a",
  number: "#ffd76b",
  tag: "#79c3fb",
  comment: "#a9b7d0",
  plain: "#eef3fb",
}
