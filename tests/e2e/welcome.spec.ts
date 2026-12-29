import { expect, test, type Locator, type Page } from "@playwright/test"

import { welcome } from "../../src/content/welcome"
import { openWorld, step, stepUntilOpen } from "./world"

/** Spec 39: the first visit's heads up. Every other test visits as someone who has already closed it. */
test.use({ storageState: { cookies: [], origins: [] } })

const box = async (l: Locator) => (await l.boundingBox())!
const card = (page: Page) => page.getByRole("region", { name: "How to get around" })
const settled = (l: Locator) => l.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y

/** Nothing you need is under the card, and the arrow ends just below the website button. */
async function sitsWell(page: Page, isMobile: boolean) {
  await expect(page.getByTestId("welcome-arrow")).toBeVisible()
  await settled(page.getByTestId("welcome"))
  const got = page.getByRole("button", { name: "Got it" })
  const { width, height } = page.viewportSize()!
  const sheet = await box(got.locator("xpath=ancestor::section/div[last()]"))
  expect(sheet.x).toBeGreaterThanOrEqual(0)
  expect(sheet.x + sheet.width).toBeLessThanOrEqual(width)
  const others = [page.getByRole("link", { name: /website mode/i }), page.getByRole("navigation", { name: "Places" })]
  // A small upright phone has no room between the map and the joystick. The joystick wins, and the map and the speaker beside it come back with "Got it".
  if (height > 620 || width > height) others.push(page.getByRole("button", { name: "Open the map" }), page.getByTestId("sound"))
  // Held sideways there is no room for the clock's button. It comes with "Got it".
  if (isMobile && width > height) await expect(page.getByTestId("sun-button")).toBeHidden()
  else others.push(page.getByTestId(isMobile ? "sun-button" : "day-clock"))
  if (isMobile) others.push(page.getByTestId("touch-stick"), page.getByRole("button", { name: /Move the joystick/ }))
  if (isMobile && height > width) others.push(page.getByRole("button", { name: "Jump" }))
  for (const other of others) expect(apart(sheet, await box(other)), `${other} at ${width} x ${height}`).toBe(true)
  expect((await box(got)).height).toBeGreaterThanOrEqual(44)
  // The joke takes two lines, never three.
  expect((await box(card(page).getByRole("heading"))).height).toBeLessThan(50)
  // The words fit their card.
  expect(await card(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)

  const exit = await box(page.getByRole("link", { name: /website mode/i }))
  const tip = await page.getByTestId("welcome-arrow").evaluate((svg) => {
    const d = [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")!).find((d) => d.endsWith("Z"))!
    return d.slice(1).split("L")[0].split(" ").map(Number)
  })
  expect(tip[0]).toBeGreaterThan(exit.x)
  expect(tip[0]).toBeLessThan(exit.x + exit.width)
  expect(tip[1]).toBeGreaterThan(exit.y + exit.height)
  expect(tip[1]).toBeLessThan(exit.y + exit.height + 20)
}

test("greets a first visit once: the controls, the way out, and one press to close it", async ({ page, isMobile }) => {
  await openWorld(page)
  await expect(card(page)).toContainText(welcome.line.join(" "))
  await expect(card(page)).toContainText(welcome.aside)
  await expect(card(page)).toContainText(isMobile ? "Stick to walk" : "WASD to walk")
  await expect(page.getByTestId("hint")).toHaveCSS("opacity", "0") // one lesson at a time
  await sitsWell(page, !!isMobile)

  await page.getByRole("button", { name: "Got it" }).click()
  await expect(page.getByTestId("welcome")).toHaveCount(0)
  await expect(page.getByTestId("hint")).toHaveCSS("opacity", "0")

  // Coming back: no welcome, only the short reminder.
  await openWorld(page)
  await expect(page.getByTestId("hint")).toHaveCSS("opacity", "1")
  await expect(page.getByTestId("welcome")).toHaveCount(0)
})

test("waits for the loading screen to clear, and never covers its way out", async ({ page }) => {
  await openWorld(page, { land: false })
  await expect(page.getByTestId("welcome")).toHaveCount(0)
  await step(page, 3)
  await expect(card(page)).toBeVisible()
})

for (const key of ["Escape", "Enter"])
  test(`${key} closes it`, async ({ page }) => {
    await openWorld(page)
    await expect(card(page)).toBeVisible()
    await page.keyboard.press(key)
    await expect(page.getByTestId("welcome")).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem("cp-welcome"))).toBe("seen")
  })

test("a key pressed the very moment it appears still closes it", async ({ page }) => {
  await page.addInitScript(() => {
    // Runs straight after the card joins the page, before the browser has painted it: sooner than any hand.
    new MutationObserver((_, watch) => {
      if (!document.querySelector("[data-testid=welcome]")) return
      watch.disconnect()
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    }).observe(document, { childList: true, subtree: true })
  })
  await openWorld(page)
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cp-welcome"))).toBe("seen")
  await expect(page.getByTestId("welcome")).toHaveCount(0)
})

test("the world works underneath it, and opening a place closes it", async ({ page }) => {
  await openWorld(page)
  await expect(card(page)).toBeVisible()
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Resume" }).click()
  await step(page, 0.2)
  await expect(card(page)).toBeVisible() // setting off doesn't snatch it away
  await stepUntilOpen(page, "resume")
  await expect(page.getByTestId("welcome")).toHaveCount(0)
})

test("in a low window the corner clock waits for the welcome to go", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "desktop only")
  await page.setViewportSize({ width: 1366, height: 640 })
  await openWorld(page)
  await expect(card(page)).toBeVisible()
  await expect(page.getByTestId("day-clock")).toBeHidden()
  await page.getByRole("button", { name: "Got it" }).click()
  await expect(page.getByTestId("day-clock")).toBeVisible()
})

for (const [width, height] of [
  [320, 568],
  [375, 553],
  [844, 390],
])
  test(`fits a phone at ${width} x ${height}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    await page.setViewportSize({ width, height })
    await openWorld(page)
    await sitsWell(page, true)
  })
