import { expect, test, type Page } from "@playwright/test"

import { openWorld, step } from "./world"

/** Talking to the islanders (spec 41, stage 5): by thumb, by keyboard, and on the smallest screens. */

/** Climb the Needle and stand beside Mags, who never goes anywhere. */
async function meetMags(page: Page) {
  await openWorld(page)
  await page.evaluate(() => {
    const world = window.__world!
    world.walkTo([1.6, -62.6])
    for (let t = 0; t < 90; t += 0.1) {
      world.step(0.1)
      if (t > 1 && world.read().speed === 0) break
    }
  })
  await step(page, 0.5)
  await expect(page.getByRole("button", { name: "Talk to Mags" })).toBeVisible()
}
const bubble = (page: Page) => page.getByTestId("talk-bubble")

test("a press starts them talking, the next goes on, and the one after says goodbye", async ({ page, isMobile }) => {
  await meetMags(page)
  const talk = page.getByRole("button", { name: "Talk to Mags" })
  expect((await talk.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  if (isMobile) await talk.tap()
  else await page.keyboard.press("e")
  await step(page, 0.2)
  await expect(bubble(page)).toContainText("Mags")
  await expect(talk).toHaveCount(0)
  const more = page.getByRole("button", { name: "Go on" })
  const box = (await more.boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  const first = (await bubble(page).innerText()).length
  await more.click()
  await step(page, 0.2)
  expect((await bubble(page).innerText()).length).toBeGreaterThan(first)
  await page.getByRole("button", { name: "Bye for now" }).click()
  await expect(bubble(page)).toHaveCount(0)
})

test("the second part comes on its own, Escape ends it, and so does walking off", async ({ page }) => {
  await meetMags(page)
  const talk = page.getByRole("button", { name: "Talk to Mags" })
  await talk.click()
  await step(page, 4)
  await expect(page.getByRole("button", { name: "Bye for now" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(bubble(page)).toHaveCount(0)
  await talk.click()
  await step(page, 0.2)
  await expect(bubble(page)).toBeVisible()
  await page.evaluate(() => window.__world!.walkTo([-3.5, -66.5]))
  await step(page, 2)
  await expect(bubble(page)).toHaveCount(0)
})

for (const [width, height] of [
  [320, 568],
  [844, 390],
]) {
  test(`the bubble covers nothing at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await meetMags(page)
    await page.getByRole("button", { name: "Talk to Mags" }).click()
    await step(page, 4)
    await expect(page.getByRole("button", { name: "Bye for now" })).toBeVisible()
    // The bubble has grown by the second part, and finds its place again in the next frame.
    await step(page, 0.1)
    const mine = (await page.getByRole("button", { name: "Bye for now" }).boundingBox())!
    expect(mine.x).toBeGreaterThanOrEqual(0)
    expect(mine.x + mine.width).toBeLessThanOrEqual(width)
    for (const other of [
      page.getByTestId("touch-stick"),
      page.getByTestId("jump-button"),
      page.getByTestId("sun-button"),
      page.getByTestId("minimap"),
      page.getByRole("navigation", { name: "Places" }),
      page.getByRole("link", { name: "Website mode" }),
    ]) {
      if (!(await other.count())) continue // a computer has no stick
      const b = (await other.boundingBox())!
      const apart = mine.x + mine.width <= b.x || b.x + b.width <= mine.x || mine.y + mine.height <= b.y || b.y + b.height <= mine.y
      expect(apart, `${JSON.stringify(mine)} and ${JSON.stringify(b)}`).toBe(true)
    }
  })
}

test("the website downloads none of it", async ({ page }) => {
  const scripts: string[] = []
  page.on("response", async (r) => {
    if (r.request().resourceType() === "script") scripts.push(await r.text().catch(() => ""))
  })
  await page.addInitScript(() => localStorage.setItem("cp-mode", "lame"))
  await page.goto("/")
  await page.waitForLoadState("networkidle")
  expect(scripts.length).toBeGreaterThan(0)
  expect(scripts.some((s) => s.includes("I never worked out the money side"))).toBe(false)
})
