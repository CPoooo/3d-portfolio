import { expect, test } from "@playwright/test"

import { skipPixels } from "./world"

// These check the website's own pages; spec 11 would send a first-time player from "/" to the world.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cp-mode", "lame"))
})

for (const path of ["/", "/projects", "/projects/rabbit-holes", "/play"]) {
  test(`${path} fits the screen with no sideways scroll`, async ({ page }) => {
    await skipPixels(page) // only the layout matters here
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    const { scroll, inner } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      inner: window.innerWidth,
    }))
    expect(scroll).toBeLessThanOrEqual(inner)
  })
}

test("the menu button is on screen on phones", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only")
  await page.goto("/")
  const box = await page.getByRole("button", { name: "Open menu" }).boundingBox()
  const width = page.viewportSize()!.width
  expect(box).not.toBeNull()
  expect(box!.x + box!.width).toBeLessThanOrEqual(width)
})
