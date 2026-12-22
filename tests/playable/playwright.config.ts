import { resolve } from "node:path"
import { defineConfig } from "@playwright/test"

import base from "../../playwright.config"

/** The site's three devices, pointed at this folder's own page instead of the site. */
export default defineConfig({
  ...base,
  testDir: __dirname,
  use: { baseURL: "http://localhost:3200" },
  webServer: {
    command: "npx vite --config tests/playable/vite.config.ts",
    cwd: resolve(__dirname, "../.."),
    port: 3200,
    reuseExistingServer: true,
  },
})
