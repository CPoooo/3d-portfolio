import { expect, test } from "@playwright/test"

import { buildPlaces } from "../../src/lib/world"

const places = buildPlaces()
const label = (p: (typeof places)[number]) => (p.kind === "about" ? "About me" : p.title)

test("the Play link opens the world and remembers the choice", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("link", { name: /^Play:/ }).click()
  await expect(page).toHaveURL(/\/play$/)
  expect(await page.evaluate(() => localStorage.getItem("cp-mode"))).toBe("play")
})

test("the 3D world mounts in Play mode", async ({ page }) => {
  await page.goto("/play")
  await expect(page.getByTestId("world-canvas").locator("canvas")).toBeVisible({ timeout: 15_000 })
})

test("every place is a big enough button in the places list", async ({ page }) => {
  await page.goto("/play")
  const rows = page.getByRole("navigation", { name: "Places" }).getByRole("button")
  await expect(rows).toHaveCount(places.length)
  for (const row of await rows.all()) {
    const box = await row.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
})

/** Sandboxes with a software GPU (PW_CHROMIUM_PATH) render the 1440px world at about 1 fps, too slow for a real walk. */
const softwareDesktop = (name: string) => name === "desktop" && !!process.env.PW_CHROMIUM_PATH

test("picking a place walks there and opens its card with real content", async ({ page, isMobile }, info) => {
  test.skip(softwareDesktop(info.project.name), "software GPU at desktop size; covered on the phone projects")
  test.slow() // The explorer really walks there.
  await page.goto("/play")
  await expect(page.getByTestId("world-canvas").locator("canvas")).toBeVisible({ timeout: 15_000 })
  const target = places.find((p) => p.kind === "project")!
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: label(target), exact: true }).click()
  const card = page.getByTestId("place-card")
  await expect(card).toBeVisible({ timeout: 40_000 })
  await expect(card.getByRole("heading", { name: target.title })).toBeVisible()
  await expect(card.getByRole("link", { name: "Same thing on the website" })).toHaveAttribute("href", target.lameHref)
  if (isMobile) await card.getByRole("button", { name: "Close" }).click()
  else await page.keyboard.press("Escape")
  await expect(card).toBeHidden()
})

test("the résumé printer links the real PDF", async ({ page }, info) => {
  test.skip(softwareDesktop(info.project.name), "software GPU at desktop size; covered on the phone projects")
  test.slow()
  await page.goto("/play")
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Résumé", exact: true }).click()
  const card = page.getByTestId("place-card")
  await expect(card).toBeVisible({ timeout: 40_000 })
  await expect(card.getByRole("link", { name: "Résumé (PDF)" })).toHaveAttribute("href", "/Cameron-Pool-Resume.pdf")
})

test("website mode is always one obvious tap away and is remembered", async ({ page }) => {
  await page.goto("/play")
  await page.getByRole("link", { name: /website mode/i }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => localStorage.getItem("cp-mode"))).toBe("lame")
})

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" })

  test("there is no 3D, and the places still open their cards", async ({ page }) => {
    await page.goto("/play")
    await expect(page.getByRole("navigation", { name: "Places" })).toBeVisible()
    await expect(page.locator("canvas")).toHaveCount(0)
    const about = places.find((p) => p.kind === "about")!
    await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "About me" }).click()
    await expect(page.getByTestId("place-card").getByRole("heading", { name: about.title })).toBeVisible()
  })
})
