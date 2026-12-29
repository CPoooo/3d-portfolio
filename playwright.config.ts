import { defineConfig, devices } from "@playwright/test"

const port = 3100

/** Optional: a Chromium binary to use instead of Playwright's download (for sandboxes that block it). */
/** Tests visit as someone who has closed the first-visit welcome, which would cover part of what they look at. `welcome.spec.ts` doesn't. */
const returning = { cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: "cp-welcome", value: "seen" }] }] }

const chromiumPath = process.env.PW_CHROMIUM_PATH
const chromium = chromiumPath ? { launchOptions: { executablePath: chromiumPath, args: ["--no-sandbox"] } } : {}

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: ["zz-why.spec.ts", "arcade-games.spec.ts"],
  repeatEach: 150,
  grep: /why/,
  fullyParallel: true,
  use: { baseURL: `http://localhost:${port}`, storageState: returning },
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
