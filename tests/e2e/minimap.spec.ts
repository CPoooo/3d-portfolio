import { expect, test } from "@playwright/test"

import { buildPlaces, placeName } from "../../src/lib/world"
import { drawn, openWorld, skipPixels, stepUntilOpen } from "./world"

const places = buildPlaces()
const label = placeName

/** Spec 18. */
test.describe("minimap", () => {
  test("shows once the explorer lands, clear of the website button", async ({ page }) => {
    await openWorld(page)
    const map = page.getByRole("button", { name: "Open the map" })
    await expect(map).toBeVisible()
    await expect(map).toHaveCSS("opacity", "1")
    const mapBox = (await map.boundingBox())!
    const site = (await page.getByRole("link", { name: /website mode/i }).boundingBox())!
    expect(mapBox.y).toBeGreaterThanOrEqual(site.y + site.height)
    expect(mapBox.width).toBeGreaterThanOrEqual(44)
  })

  test("opens a big map where every place is a real, big enough button", async ({ page }) => {
    await openWorld(page)
    await page.getByRole("button", { name: "Open the map" }).click()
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

  test("picking a place on the big map closes it and sets off toward that place", async ({ page }) => {
    await openWorld(page)
    await page.getByRole("button", { name: "Open the map" }).click()
    const target = places.find((p) => p.kind === "resume")!
    await page.getByTestId("world-map").getByRole("button", { name: label(target), exact: true }).click()
    await expect(page.getByTestId("world-map")).toBeHidden()
    // The first-visit hint fades once the explorer has been asked to move.
    await expect(page.getByTestId("hint")).toHaveCSS("opacity", "0")
    // Under way, and there soon.
    await stepUntilOpen(page, target.id)
  })

  test("the world stops drawing behind the big map, and starts again after", async ({ page }) => {
    await skipPixels(page) // real time: a stepped world never draws by itself
    await page.goto("/play")
    await page.getByRole("button", { name: "Open the map" }).click()
    await expect(page.getByTestId("world-map")).toBeVisible()
    const frames = () => page.evaluate(async () => {
      for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame)
    })
    await frames()
    const paused = await drawn(page)
    await frames()
    expect(await drawn(page)).toBe(paused)
    await page.keyboard.press("Escape")
    await expect.poll(() => drawn(page)).toBeGreaterThan(paused)
  })
})
