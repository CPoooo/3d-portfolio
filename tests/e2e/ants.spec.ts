import { expect, test, type Page } from "@playwright/test"

import { openWorld, step } from "./world"

/** The anthill and its ants (spec 03): out of the landing view, there when the explorer comes near, and in the way of nobody. */

const read = (page: Page) => page.evaluate(() => window.__world!.read())
const find = (page: Page, name: string) => page.evaluate((name) => window.__world!.find(name), name)
const HILL: [number, number] = [9.5, 8.5]

test("the anthill is not there at the landing, comes up when the explorer walks over, and is walked round", async ({ page }) => {
  await openWorld(page)
  // The cart comes with the landing; the hill is still too far off to be built.
  await expect.poll(() => step(page, 1 / 60).then(() => find(page, "soft-serve"))).not.toBeNull()
  expect(await find(page, "anthill")).toBeNull()
  expect(await find(page, "ants")).toBeNull()

  // Halfway along the trail between the cart's crumbs and the hill.
  await page.evaluate(() => window.__world!.walkTo([8, 7.2]))
  await step(page, 4)
  await expect.poll(() => step(page, 1 / 60).then(() => find(page, "ants"))).not.toBeNull()
  const hill = (await find(page, "anthill"))!
  expect(Math.hypot(hill[0] - HILL[0], hill[2] - HILL[1])).toBeLessThan(0.01)

  // Straight at the door: the explorer stops at the mound's edge.
  await page.evaluate((hill) => window.__world!.walkTo(hill), HILL)
  await step(page, 3)
  const { pos } = await read(page)
  expect(Math.hypot(pos[0] - HILL[0], pos[1] - HILL[1])).toBeGreaterThan(0.8)
})
