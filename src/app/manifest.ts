import type { MetadataRoute } from "next"

import { PALETTE } from "@/components/world/palette"
import { site } from "@/content/site"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} — ${site.role}`,
    short_name: site.name,
    start_url: "/",
    display: "standalone",
    background_color: PALETTE.skyHorizon,
    theme_color: PALETTE.skyHorizon,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  }
}
