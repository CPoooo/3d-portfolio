import { expect, test } from "@playwright/test"

import { buildLineup } from "../../src/lib/lineup"

const lineup = buildLineup()

test("the Play link opens the ballpark and remembers the choice", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("link", { name: /^Play/ }).click()
  await expect(page).toHaveURL(/\/play$/)
  expect(await page.evaluate(() => localStorage.getItem("cp-mode"))).toBe("play")
})

test("every at-bat is a big enough button on the lineup card", async ({ page }) => {
  await page.goto("/play")
  const rows = page.getByRole("region", { name: "Lineup card" }).getByRole("button")
  await expect(rows).toHaveCount(lineup.length)
  for (const row of await rows.all()) {
    const box = await row.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
})

test("an at-bat opens its card with real content and closes", async ({ page, isMobile }) => {
  await page.goto("/play")
  const second = lineup[1]
  await page.getByRole("region", { name: "Lineup card" }).getByRole("button", { name: new RegExp(second.title) }).click()
  const card = page.getByTestId("at-bat-card")
  await expect(card).toBeVisible()
  await expect(card.getByRole("heading", { name: second.title })).toBeVisible()
  await expect(card.getByRole("link", { name: "Same thing on the regular site" })).toHaveAttribute("href", second.lameHref)
  if (isMobile) await card.getByRole("button", { name: "Close" }).click()
  else await page.keyboard.press("Escape")
  await expect(card).toBeHidden()
})

test("Lame mode goes back to the regular site and is remembered", async ({ page }) => {
  await page.goto("/play")
  await page.getByRole("link", { name: "Lame mode" }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => localStorage.getItem("cp-mode"))).toBe("lame")
})
