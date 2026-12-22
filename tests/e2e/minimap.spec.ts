import { expect, test } from "@playwright/test"

import { buildPlaces, placeName } from "../../src/lib/world"

const places = buildPlaces()
const label = placeName

/** The map appears once the explorer has landed; a software GPU takes a while to play the drop. */
const LANDED = { timeout: 40_000 }

/**
 * With no graphics card (our sandboxes, and GitHub's machines) the 1440px world draws about once a second,
 * and clicks on the map time out. Spec 25 gives tests a clock to step and removes this.
 */
const softwareDesktop = (name: string) => name === "desktop" && !!(process.env.PW_CHROMIUM_PATH || process.env.CI)

/** Spec 18. */
test.describe("minimap", () => {
  test.slow()

  test("shows once the explorer lands, clear of the website button", async ({ page }) => {
    await page.goto("/play")
    const map = page.getByRole("button", { name: "Open the map" })
    await expect(map).toBeVisible(LANDED)
    await expect(map).toHaveCSS("opacity", "1")
    const mapBox = (await map.boundingBox())!
    const site = (await page.getByRole("link", { name: /website mode/i }).boundingBox())!
    expect(mapBox.y).toBeGreaterThanOrEqual(site.y + site.height)
    expect(mapBox.width).toBeGreaterThanOrEqual(44)
  })

  test("opens a big map where every place is a real, big enough button", async ({ page }, info) => {
    test.skip(softwareDesktop(info.project.name), "software GPU at desktop size; covered on the phone project")
    await page.goto("/play")
    await page.getByRole("button", { name: "Open the map" }).click(LANDED)
    const big = page.getByTestId("world-map")
    await expect(big).toBeVisible()
    // Measure after the open animation (it zooms in from 95%).
    await big.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((x) => x.finished)))
    for (const p of places) {
      const btn = big.getByRole("button", { name: label(p), exact: true })
      await expect(btn).toBeVisible()
      const box = (await btn.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    await page.keyboard.press("Escape")
    await expect(big).toBeHidden()
  })

  test("picking a place on the big map closes it and sets off toward that place", async ({ page }, info) => {
    test.skip(softwareDesktop(info.project.name), "software GPU at desktop size; covered on the phone project")
    await page.goto("/play")
    await page.getByRole("button", { name: "Open the map" }).click(LANDED)
    const target = places.find((p) => p.kind === "resume")!
    await page.getByTestId("world-map").getByRole("button", { name: label(target), exact: true }).click()
    await expect(page.getByTestId("world-map")).toBeHidden()
    // The first-visit hint fades once the explorer has been asked to move.
    await expect(page.getByTestId("hint")).toHaveCSS("opacity", "0", { timeout: 20_000 })
  })
})
