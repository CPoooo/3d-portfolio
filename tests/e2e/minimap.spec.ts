import { expect, test } from "@playwright/test"

import { buildPlaces } from "../../src/lib/world"

const places = buildPlaces()
const label = (p: (typeof places)[number]) => (p.kind === "about" ? "About me" : p.title)

/** The map appears once the explorer has landed; a software GPU takes a while to play the drop. */
const LANDED = { timeout: 40_000 }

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

  test("opens a big map where every place is a real, big enough button", async ({ page }) => {
    await page.goto("/play")
    await page.getByRole("button", { name: "Open the map" }).click(LANDED)
    const big = page.getByTestId("world-map")
    await expect(big).toBeVisible()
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
    await page.goto("/play")
    await page.getByRole("button", { name: "Open the map" }).click(LANDED)
    const target = places.find((p) => p.kind === "resume")!
    await page.getByTestId("world-map").getByRole("button", { name: label(target), exact: true }).click()
    await expect(page.getByTestId("world-map")).toBeHidden()
    // The hint (its wrapper fades) goes away once the explorer has been asked to move.
    const hint = page.getByText("Tap to walk", { exact: false }).locator("..")
    await expect(hint).toHaveCSS("opacity", "0", { timeout: 20_000 })
  })
})
