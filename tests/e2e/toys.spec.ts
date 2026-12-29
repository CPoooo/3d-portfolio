import { expect, test, type Page } from "@playwright/test"

import { fingers, openWorld, step } from "./world"

/** The island's small toys (src/content/toys.ts): the butterfly and the soft-serve cart. */

const read = (page: Page) => page.evaluate(() => window.__world!.read())
const find = (page: Page, name: string) => page.evaluate((name) => window.__world!.find(name), name)

/** Toys are downloaded after the landing, so give the page a moment and the world a frame. */
async function arrived(page: Page) {
  await expect.poll(() => step(page, 1 / 60).then(() => find(page, "soft-serve"))).not.toBeNull()
}

const beside = async (page: Page) => {
  await openWorld(page)
  await arrived(page)
  await page.evaluate(() => window.__world!.walkTo([4.4, 7.4]))
  await step(page, 3)
  await page.getByRole("button", { name: "Pour a soft serve" }).click()
  await step(page, 2)
  await expect(page.getByTestId("lever")).toBeVisible()
  // It slides in, and is measured where it stops.
  await page.getByTestId("soft-serve").evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
}

test("a butterfly lands on whoever stands still, and leaves at the first step", async ({ page }) => {
  await openWorld(page)
  await arrived(page)
  await step(page, 6)
  expect(await find(page, "butterfly")).toBeNull()
  await step(page, 12)
  const [fly, head] = [await find(page, "butterfly"), await find(page, "explorer-head")]
  expect(Math.hypot(fly![0] - head![0], fly![2] - head![2])).toBeLessThan(0.3)
  expect(fly![1]).toBeGreaterThan(head![1] + 0.5)
  await page.evaluate(() => window.__world!.walkTo([-2, 0]))
  await step(page, 0.4)
  expect((await find(page, "butterfly"))![1]).toBeGreaterThan(fly![1])
  await step(page, 3)
  expect(await find(page, "butterfly")).toBeNull()
})

test("a finger on the lever fills a cone, which stands two minutes and melts", async ({ page }) => {
  await beside(page)
  expect(await find(page, "soft-serve-cream")).toBeNull()
  const box = (await page.getByTestId("lever").boundingBox())!
  const middle: [number, number] = [box.x + box.width / 2, box.y + box.height / 2]
  const hand = fingers(page)
  // The test's fingers are not real ones, so the browser won't hold one for the lever.
  await page.evaluate(() => {
    const held = new Set<number>()
    Element.prototype.setPointerCapture = (id) => void held.add(id)
    Element.prototype.hasPointerCapture = (id) => held.has(id)
  })
  await hand.down(0, middle)
  await hand.slide({ 0: [middle, [middle[0] + 20, middle[1] - 40]] })
  await expect(page.getByTestId("lever")).toHaveAttribute("aria-pressed", "true")
  await step(page, 2)
  expect(await find(page, "soft-serve-cream")).not.toBeNull()
  await page.getByTestId("lever").dispatchEvent("lostpointercapture")
  await expect(page.getByTestId("lever")).toHaveAttribute("aria-pressed", "false")
  await page.getByRole("button", { name: "Done" }).click()
  await expect(page.getByTestId("lever")).toHaveCount(0)
  await step(page, 3)
  // Sliding on the lever is not a swipe across the world, and closing gives the old view back.
  expect((await read(page)).camera.yaw).toBeCloseTo(0, 1)
  await step(page, 100)
  expect(await find(page, "soft-serve-cream")).not.toBeNull()
  await step(page, 40)
  expect(await find(page, "soft-serve-cream")).toBeNull()
})

test("the cart works by keyboard alone", async ({ page }) => {
  await openWorld(page)
  await arrived(page)
  await page.evaluate(() => window.__world!.walkTo([4.4, 7.4]))
  await step(page, 3)
  await page.keyboard.press("e")
  await step(page, 2)
  await expect(page.getByTestId("lever")).toBeFocused()
  const { pos } = await read(page)
  await page.keyboard.press("ArrowUp")
  await page.keyboard.down("Space")
  await step(page, 6)
  await expect(page.getByText("That's a full cone.")).toBeVisible()
  await page.keyboard.up("Space")
  await step(page, 1)
  // None of it walked or jumped the explorer.
  expect((await read(page)).pos).toEqual(pos)
  expect((await read(page)).height).toBe(0)
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("lever")).toHaveCount(0)
  // The keys walk again.
  await page.keyboard.down("a")
  await step(page, 0.5)
  await page.keyboard.up("a")
  expect((await read(page)).pos[0]).toBeLessThan(pos[0] - 0.5)
})

for (const [width, height] of [[320, 568], [844, 390], [1440, 900]])
  test(`the lever and Done fit ${width} by ${height}, clear of the way to the website`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await beside(page)
    const exit = (await page.getByRole("link", { name: /website mode/i }).boundingBox())!
    for (const part of [page.getByTestId("lever"), page.getByRole("button", { name: "Done" })]) {
      const b = (await part.boundingBox())!
      expect(b.x).toBeGreaterThanOrEqual(0)
      expect(b.x + b.width).toBeLessThanOrEqual(width)
      expect(b.y + b.height).toBeLessThanOrEqual(height)
      expect(b.y).toBeGreaterThan(exit.y + exit.height)
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
    }
  })
