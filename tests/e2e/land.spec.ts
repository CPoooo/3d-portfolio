import { expect, test, type Page } from "@playwright/test"

import { openWorld, step } from "./world"

/** Spec 42: the big land. */
const read = (page: Page) => page.evaluate(() => window.__world!.read())
/** Walk somewhere, for as long as it takes, up to this many of the world's seconds. */
const go = (page: Page, to: [number, number], seconds = 60) =>
  page.evaluate(([to, seconds]) => {
    const w = window.__world!
    w.walkTo(to as [number, number])
    w.step(0.2)
    for (let t = 0; t < (seconds as number) && w.read().speed > 0; t += 0.1) w.step(0.1)
  }, [to, seconds] as const)
const jump = (page: Page, touch: boolean) => (touch ? page.getByTestId("jump-button").dispatchEvent("pointerdown") : page.keyboard.press("Space"))

test.describe("the big land", () => {
  test("a spring throws the explorer up, and a second jump opens the glider", async ({ page, hasTouch }) => {
    await openWorld(page)
    await go(page, [-5.5, -28], 30)
    // On to the spring, and stop there.
    await page.evaluate(() => window.__world!.walkTo([-5.5, -30]))
    let top = 0
    for (let i = 0; i < 40 && top < 5; i++) {
      await step(page, 0.05)
      top = Math.max(top, (await read(page)).height)
    }
    expect(top).toBeGreaterThan(5)
    const hint = page.getByTestId("glide-hint")
    await expect(hint).toContainText("again to glide")
    // Near the top of the throw, where the glider is worth having.
    for (let i = 0; i < 11; i++) await step(page, 0.05)
    await jump(page, !!hasTouch)
    const from = (await read(page)).pos
    await step(page, 1)
    const after = await read(page)
    // Still up, over ground that climbs all the way. A fall would be long over.
    expect(after.height).toBeGreaterThan(0.3)
    expect(Math.hypot(after.pos[0] - from[0], after.pos[1] - from[1])).toBeGreaterThan(6)
    await expect(hint).toHaveCount(0)
    await step(page, 12)
    expect((await read(page)).height).toBe(0)
  })

  test("a tap on the Needle's top walks all the way up it, and sparks found on the way are counted and kept", async ({ page }) => {
    await openWorld(page)
    await go(page, [0, -64], 90)
    const { pos } = await read(page)
    expect(Math.hypot(pos[0], pos[1] + 64)).toBeLessThan(1)
    const count = page.getByTestId("spark-count")
    await expect(count).toContainText(/\d+\/24/)
    const found = Number((await count.innerText()).split("/")[0])
    expect(found).toBeGreaterThanOrEqual(4)
    expect(await page.evaluate(() => localStorage.getItem("cp-sparks")!.split(" ").length)).toBe(found)
  })

  test("a place picked from far away is walked back to and opened", async ({ page }) => {
    await openWorld(page)
    await go(page, [-40, -88], 60)
    const away = await read(page)
    expect(Math.hypot(...away.pos)).toBeGreaterThan(80)
    await page.evaluate(() => {
      const w = window.__world!
      w.openPlace("resume")
      for (let t = 0; t < 60 && w.read().open !== "resume"; t += 0.1) w.step(0.1)
    })
    expect((await read(page)).open).toBe("resume")
  })

  test("the map shows the whole island from out there, and changes over at a press", async ({ page }) => {
    await openWorld(page)
    await page.getByRole("button", { name: "Open the map" }).click()
    const map = page.getByTestId("world-map")
    const zoom = map.getByTestId("map-zoom")
    await expect(zoom).toHaveText("Whole island")
    await zoom.click()
    await expect(zoom).toHaveText("The plaza")
    const box = (await zoom.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(43.9)
  })
})
