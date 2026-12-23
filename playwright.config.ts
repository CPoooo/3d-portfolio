import { defineConfig, devices } from "@playwright/test"

const port = 3100

/** Optional: a Chromium binary to use instead of Playwright's download (for sandboxes that block it). */
const chromiumPath = process.env.PW_CHROMIUM_PATH
const chromium = chromiumPath ? { launchOptions: { executablePath: chromiumPath, args: ["--no-sandbox"] } } : {}

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${port}` },
  webServer: {
    command: `npm run start -- -p ${port}`,
    port,
    // In CI and `npm run check`, a server left over from an older build is an error, not a shortcut.
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 13"] } },
    { name: "android", use: { ...devices["Pixel 7"], ...chromium } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...chromium } },
  ],
})
