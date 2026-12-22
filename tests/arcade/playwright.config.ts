import { defineConfig } from "@playwright/test"

import site from "../../playwright.config"

const port = 3107
const page = "tests/arcade/page"

/** The arcade's frame on its own test page, on the same three devices as the site. */
export default defineConfig({
  ...site,
  testDir: ".",
  outputDir: "../../test-results/arcade",
  timeout: 40_000,
  use: { ...site.use, actionTimeout: 8_000, baseURL: `http://localhost:${port}` },
  webServer: {
    command: `npx next build ${page} && npx next start ${page} -p ${port}`,
    cwd: "../..",
    port,
    reuseExistingServer: true,
    timeout: 180_000,
  },
})
