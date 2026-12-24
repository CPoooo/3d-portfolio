import type { Viewport } from "next"

import { CommandKey } from "@/components/site/command-key"
import { HashHistory } from "@/components/site/hash-history"
import { headingFont } from "@/components/site/heading-font"
import { Nav } from "@/components/site/nav"
import { PALETTE } from "@/components/world/palette"

export const viewport: Viewport = {
  themeColor: PALETTE.skyHorizon,
  colorScheme: "light",
}

/** Website mode: everything a page of reading needs, and nothing the world doesn't. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={headingFont.variable}>
      <Nav />
      <main id="main">{children}</main>
      <CommandKey />
      <HashHistory />
    </div>
  )
}
