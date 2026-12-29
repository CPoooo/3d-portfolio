import { expect, test, type Page } from "@playwright/test"

import { arcade } from "../../src/content/arcade"
import { cabinetButton, frame, openArcade } from "./arcade"
import { drawn, openWorld, skipPixels, step, stepUntilOpen } from "./world"

/** Spec 42: the piano on the island. How it plays is in tests/unit/games/piano.test.ts, and what every game must do in arcade-games.spec.ts. */

const { title } = arcade.games.piano
const game = (page: Page) => page.getByTestId("arcade-game")
const button = (page: Page, name: string) => game(page).getByRole("button", { name })
const playIt = (page: Page) => cabinetButton(page, title)

test("walk up to it, and one press on Play opens it, heard at once", async ({ page }) => {
  await openWorld(page)
  await page.evaluate(() => window.__world!.openPlace("piano"))
  await stepUntilOpen(page, "piano")
  await playIt(page).click()
  await expect(button(page, "Tunes")).toBeVisible()
  await expect(frame(page).getByRole("button", { name: arcade.frame.sound })).toHaveAttribute("aria-pressed", "true")
  // Asking to hear the piano isn't asking to hear the island.
  expect(await page.evaluate(() => localStorage.getItem("cp-sound"))).toBeNull()

  // It floats: only the piano and its two buttons are left, over the island.
  await button(page, "Just the piano").click()
  await expect(page.getByTestId("place-card")).toBeHidden()
  await expect(page.getByRole("navigation", { name: "Places" })).toBeHidden()
  await expect(frame(page).getByRole("button", { name: arcade.frame.back, exact: true })).toBeVisible()
  await expect(frame(page)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  const { width, height } = page.viewportSize()!
  expect(await frame(page).boundingBox()).toMatchObject({ x: 0, y: 0, width, height })

  // Escape goes back one thing at a time: the piano and its paper, the card, the island.
  await page.keyboard.press("Escape")
  await expect(button(page, "Just the piano")).toBeVisible()
  await expect(page.getByTestId("place-card")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(frame(page)).toHaveCount(0)
  await expect(playIt(page)).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("place-card")).toHaveCount(0)
  await step(page, 0.2)
})

test("closed while it floats, it leaves the island as it was", async ({ page }) => {
  await openWorld(page)
  await page.evaluate(() => window.__world!.openPlace("piano"))
  await stepUntilOpen(page, "piano")
  await playIt(page).click()
  await button(page, "Just the piano").click()
  await frame(page).getByRole("button", { name: arcade.frame.back, exact: true }).click()
  await expect(frame(page)).toHaveCount(0)
  await expect(page.getByTestId("place-card")).toBeVisible()
  await expect(page.getByRole("banner").first()).toBeVisible()
  // The next visit begins with the paper again.
  await playIt(page).click()
  await expect(button(page, "Just the piano")).toBeVisible()
})

test("the island stands still behind the paper, and lives behind the floating keys", async ({ page }) => {
  await skipPixels(page)
  await page.goto("/play")
  await expect(page.getByTestId("arrival")).toHaveCount(0, { timeout: 40_000 })
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: title }).click()
  await expect(page.getByTestId("place-card")).toBeVisible({ timeout: 40_000 })
  await playIt(page).click()
  await expect(button(page, "Tunes")).toBeVisible()
  await page.waitForTimeout(300)
  const before = await drawn(page)
  await page.waitForTimeout(700)
  expect(await drawn(page)).toBe(before)
  await button(page, "Just the piano").click()
  await expect.poll(() => drawn(page)).toBeGreaterThan(before)
})

test("on the website it floats over the page, which stays shaded", async ({ page }) => {
  await openArcade(page)
  await playIt(page).click()
  await button(page, "Just the piano").click()
  await page.keyboard.press("a")
  await page.keyboard.press("Escape")
  await expect(button(page, "Just the piano")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(playIt(page)).toBeFocused()
})
