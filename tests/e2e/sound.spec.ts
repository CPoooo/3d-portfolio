import { expect, test, type Page } from "@playwright/test"

import { openWorld, skipPixels, step } from "./world"

/** Count the audio contexts a page makes, and keep hold of them. */
const watchAudio = (page: Page) =>
  page.addInitScript(() => {
    const made: AudioContext[] = ((window as unknown as { made: AudioContext[] }).made = [])
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options)
        made.push(this)
      }
    }
  })
const states = (page: Page) => page.evaluate(() => (window as unknown as { made: AudioContext[] }).made.map((c) => c.state))
/** The page you came from stays in the document, hidden, so only the one in sight counts. */
const speaker = (page: Page) => page.getByTestId("sound").filter({ visible: true })

test.beforeEach(({ page }) => watchAudio(page))

test("the island is silent until the speaker is pressed, then remembers", async ({ page }) => {
  await openWorld(page)
  await expect(speaker(page)).toHaveAccessibleName("Turn sound on")
  // Walking about is a tap too, and it must not start anything.
  await page.keyboard.press("w")
  expect(await states(page)).toEqual([])

  // It grows into place, so give it a moment.
  await expect.poll(async () => Math.min(...(await speaker(page).boundingBox().then((b) => [b!.width, b!.height])))).toBeGreaterThanOrEqual(44)
  await speaker(page).click()
  await expect(speaker(page)).toHaveAccessibleName("Turn sound off")
  await expect.poll(() => states(page)).toEqual(["running"])
  expect(await page.evaluate(() => localStorage.getItem("cp-sound"))).toBe("on")

  // Nothing plays in a tab nobody can see.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true })
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await expect.poll(() => states(page)).toEqual(["suspended"])
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: false, configurable: true })
    document.dispatchEvent(new Event("visibilitychange"))
  })
  await expect.poll(() => states(page)).toEqual(["running"])

  await speaker(page).click()
  await expect.poll(() => states(page)).toEqual(["closed"])
  expect(await page.evaluate(() => localStorage.getItem("cp-sound"))).toBe("off")
})

test("a visitor who left it on hears it from their first tap, and not before", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cp-sound", "on"))
  await openWorld(page)
  await expect(speaker(page)).toHaveAccessibleName("Turn sound off")
  expect(await states(page)).toEqual([])
  await page.getByTestId("world-canvas").click({ position: { x: 180, y: 420 } })
  await expect.poll(() => states(page)).toEqual(["running"])
})

test("pressing the speaker first means off, even if it was on last time", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cp-sound", "on"))
  await openWorld(page)
  await speaker(page).click()
  await expect(speaker(page)).toHaveAccessibleName("Turn sound on")
  expect(await states(page)).toEqual([])
})

test("the music crosses to the website, where it can be stopped", async ({ page }) => {
  await openWorld(page)
  await speaker(page).click()
  await expect.poll(() => states(page)).toEqual(["running"])
  await page.getByRole("link", { name: /website mode/i }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByTestId("crossing")).toHaveCount(0)
  expect(await states(page)).toEqual(["running"])
  await speaker(page).click()
  await expect(speaker(page)).toHaveCount(0)
  await expect.poll(() => states(page)).toEqual(["closed"])
})

test("without sound the website has no speaker, and the paper leaves nothing behind", async ({ page }) => {
  // The paper lifts after the world's first frames, which take seconds on a machine that has to draw them itself.
  await skipPixels(page)
  await page.goto("/projects")
  await expect(speaker(page)).toHaveCount(0)
  await page.getByRole("link", { name: /^Play:/ }).click()
  await expect(page).toHaveURL(/\/play$/)
  await expect(page.getByTestId("crossing")).toHaveCount(0)
  expect(await states(page)).toEqual([])
})

test("sound survives a walk, a card and a map", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(String(e)))
  await openWorld(page)
  await speaker(page).click()
  await expect.poll(() => states(page)).toEqual(["running"])
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "About me" }).click()
  await step(page, 8)
  await expect(page.getByTestId("place-card")).toBeVisible()
  await page.getByTestId("place-card").getByRole("button", { name: "Close" }).click()
  await expect(page.getByTestId("place-card")).toBeHidden()
  await page.getByTestId("minimap").click()
  await page.getByRole("button", { name: "Close the map" }).click()
  expect(await states(page)).toEqual(["running"])
  expect(errors).toEqual([])
})
