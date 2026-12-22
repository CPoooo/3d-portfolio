import { fileURLToPath } from "node:url"
import type { NextConfig } from "next"

import site from "../../../next.config"

/** The site's own settings, so the game goes through the same build as the real thing. */
const config: NextConfig = {
  ...site,
  // Inside the site's own build folder, so git and the linter already skip it.
  distDir: "../../../.next/arcade-page",
  turbopack: { ...site.turbopack, root: fileURLToPath(new URL("../../..", import.meta.url)) },
}

export default config
