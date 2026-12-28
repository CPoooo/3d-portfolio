/** What `npm run look` photographs (spec 25, part B). Name these in a spec's "Look changes" line. */
import type { Browser, Page } from "@playwright/test"

/** The probe adds `window.__world`; this brings in its type. */
import type {} from "../src/components/world/probe.tsx"

export const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1440, height: 900 } },
} as const
export type Size = keyof typeof SIZES

/** Photographed at the same moment every time, so nothing on the page that tells the time can differ. Noon here, because the island's sky follows the clock. */
const MOMENT = new Date(2026, 11, 22, 12)

type Shoot = (page: Page, url: string) => Promise<Buffer>

/** The island alone, straight off the 3D canvas: names, buttons and cards over it don't count as changes to it. */
const island = async (page: Page) => {
  const picture = await page.evaluate(() => {
    window.__world!.step(1 / 60, true)
    // Read in the same breath as the draw: the browser clears the canvas once it has shown it.
    return document.querySelector<HTMLCanvasElement>("[data-testid=world-canvas] canvas")!.toDataURL()
  })
  return Buffer.from(picture.split(",")[1], "base64")
}

const enter = async (page: Page, url: string, { firstVisit = false } = {}) => {
  await page.clock.setFixedTime(MOMENT)
  if (!firstVisit) await page.addInitScript(() => localStorage.setItem("cp-welcome", "seen"))
  await page.goto(`${url}/play?probe=1`)
  await page.waitForFunction(() => window.__world?.read().stage === "ready")
  await page.evaluate(() => window.__world!.step(4))
}

/** From the landing spot to a place, until its card has been open for a second. */
const visit = (page: Page, id: string) =>
  page.evaluate((id) => {
    const world = window.__world!
    world.openPlace(id)
    for (let t = 0; t < 20 && world.read().open !== id; t += 0.1) world.step(0.1)
    world.step(1)
  }, id)

/** What's drawn over the island, without the island: it would count twice. */
const overlay = async (page: Page, testId?: string) => {
  await page.addStyleTag({ content: "canvas, .world-label { visibility: hidden !important }" })
  return (testId ? page.getByTestId(testId) : page).screenshot({ animations: "disabled" })
}

const website =
  (path: string, fullPage = false): Shoot =>
  async (page, url) => {
    // As someone who chose the website, with motion turned down, so it holds still.
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.addInitScript(() => {
      localStorage.setItem("cp-mode", "lame")
    })
    await page.clock.setFixedTime(MOMENT)
    await page.goto(url + path, { waitUntil: "load" })
    await page.evaluate(() => document.fonts.ready)
    // Sections fade in by script when they come into view, so take pictures until one matches the last.
    await page.waitForLoadState("networkidle")
    const shoot = () => page.screenshot({ animations: "disabled", fullPage })
    for (let last = await shoot(), tries = 0; tries < 20; tries++) {
      await page.waitForTimeout(300)
      const next = await shoot()
      if (next.equals(last)) return next
      last = next
    }
    throw new Error(`${path} never held still`)
  }

const FIXED: Record<string, Shoot> = {
  landing: async (page, url) => {
    await enter(page, url)
    return island(page)
  },
  buttons: async (page, url) => {
    await enter(page, url)
    await page.getByTestId("minimap").waitFor()
    await page.getByTestId("arrival").waitFor({ state: "detached" })
    return overlay(page)
  },
  welcome: async (page, url) => {
    await enter(page, url, { firstVisit: true })
    // A build from before it existed has nothing here.
    await page.getByTestId("welcome-arrow").waitFor({ timeout: 5_000 }).catch(() => {})
    return overlay(page)
  },
  map: async (page, url) => {
    await enter(page, url)
    await page.getByTestId("minimap").click()
    return overlay(page, "world-map")
  },
  card: async (page, url) => {
    await enter(page, url)
    await visit(page, "about")
    return overlay(page, "place-card")
  },
  code: async (page, url) => {
    await enter(page, url)
    // A build from before it existed has no such button, and shows the landing spot here.
    const pressed = await page.getByTestId("lens").click({ timeout: 5_000 }).then(() => true, () => false)
    if (!pressed) return island(page)
    await page.getByTestId("lens-hint").click()
    await page.getByTestId("code-panel").waitFor()
    await page.waitForLoadState("networkidle")
    await page.evaluate(() => window.__world!.step(2))
    return island(page)
  },
  website: website("/"),
  "website-all": website("/", true),
  projects: website("/projects", true),
  project: website("/projects/rabbit-holes", true),
}

/** Every view of one build: the fixed ones, and each of its places from the front. */
export async function views(browser: Browser, url: string): Promise<Record<string, Shoot>> {
  const page = await browser.newPage()
  await page.goto(`${url}/play?probe=1`)
  const found = await page.waitForFunction(() => window.__world?.places(), null, { timeout: 20_000 }).catch(() => {
    throw new Error("This build has no world to step at /play?probe=1. Compare with a commit that has one.")
  })
  const places = (await found.jsonValue())!
  await page.close()
  const place =
    (id: string): Shoot =>
    async (page, url) => {
      await enter(page, url)
      await visit(page, id)
      return island(page)
    }
  return { ...FIXED, ...Object.fromEntries(places.map((id) => [id, place(id)])) }
}
