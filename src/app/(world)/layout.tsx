import type { Viewport } from "next"

import { PALETTE } from "@/components/world/palette"

export const viewport: Viewport = { themeColor: PALETTE.skyHorizon }

/** The world has its own header, controls and <main>. It must never download the website's (spec 31). */
export default function WorldLayout({ children }: LayoutProps<"/">) {
  return <div className="grain">{children}</div>
}
