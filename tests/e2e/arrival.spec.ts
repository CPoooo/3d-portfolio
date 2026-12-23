import { expect, test } from "@playwright/test"

import { site } from "../../src/content/site"

/** Spec 11: land in the world, with an instant arrival screen and a way out from the first second. */

test("a first-time visitor to / lands in the world, with no flash of the website", async ({ page }) => {
  const painted: string[] = []
  await page.exposeFunction("seenPath", (p: string) => painted.push(p))
  // Record whether the website's intro ever became visible on "/".
  await page.addInitScript(() => {
    if (location.pathname !== "/") return
    new MutationObserver(() => {
      const intro = document.getElementById("about")
      if (intro && intro.getBoundingClientRect().height > 0 && getComputedStyle(document.body).visibility !== "hidden")
        (window as unknown as { seenPath: (p: string) => void }).seenPath("/")
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto("/")
  await expect(page).toHaveURL(/\/play$/)
  expect(painted).toEqual([])
})

test("the arrival screen shows at once, with the way out and the quick links", async ({ page }) => {
  // Hold every animation frame, so the world never finishes and the screen stays put.
  await page.clock.install()
  await page.goto("/play")
  const arrival = page.getByTestId("arrival")
  await expect(arrival).toBeVisible()
  await expect(arrival.getByText("No, you're not being hacked. This is a portfolio.")).toBeAttached()
  await expect(arrival.getByRole("progressbar", { name: "Loading the world" })).toBeVisible()
  await expect(arrival.getByRole("link", { name: /Take me to the website/ })).toHaveAttribute("href", "/")
  await expect(arrival.getByRole("link", { name: "Resume (PDF)" })).toHaveAttribute("href", site.resume)
  await expect(arrival.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", site.socials.github)
  await expect(arrival.getByRole("link", { name: "Email" })).toHaveAttribute("href", `mailto:${site.email}`)
  for (const link of await arrival.getByRole("link").all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test("after six seconds the website button speaks up", async ({ page }) => {
  await page.clock.install()
  await page.goto("/play")
  const arrival = page.getByTestId("arrival")
  await expect(arrival.getByRole("link", { name: "Take me to the website" })).toBeVisible()
  await page.clock.fastForward(6500)
  await expect(arrival.getByRole("link", { name: /Taking a while\? The website loads instantly/ })).toBeVisible()
})

test("the way out goes to the website and stays there", async ({ page }) => {
  await page.clock.install()
  await page.goto("/play")
  await page.getByTestId("arrival").getByRole("link", { name: /Take me to the website/ }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.reload()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator("#about")).toBeVisible()
})

test("the way out works before the page's script has loaded", async ({ page }) => {
  // A slow phone: hold back every script, so the link is still a plain link.
  let hold = true
  await page.route("**/_next/static/chunks/*.js", (route) => (hold ? route.abort() : route.continue()))
  await page.goto("/play")
  await page.getByTestId("arrival").getByRole("link", { name: /Take me to the website/ }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator("#about")).toBeVisible()
  hold = false
  await page.reload()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator("#about")).toBeVisible()
})

test("the arrival screen clears once the world is ready", async ({ page }) => {
  test.slow()
  await page.goto("/play")
  await expect(page.getByTestId("arrival")).toHaveCount(0, { timeout: 40_000 })
  await expect(page.getByTestId("world-canvas").locator("canvas")).toBeVisible()
})

test("a #section link stays on the website", async ({ page }) => {
  await page.goto("/#projects")
  await expect(page).toHaveURL(/\/#projects$/)
  await expect(page.locator("#projects")).toBeVisible()
})

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" })
  test("/ stays the website and /play shows no arrival screen", async ({ page }) => {
    await page.goto("/")
    await expect(page.locator("#about")).toBeVisible()
    await expect(page).toHaveURL(/\/$/)
    await page.goto("/play")
    await expect(page.getByRole("navigation", { name: "Places" })).toBeVisible()
    await expect(page.getByTestId("arrival")).toHaveCount(0)
  })
})

test.describe("as a crawler", () => {
  test.use({ userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })
  test("/ stays the server-rendered website", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator("#about")).toBeVisible()
  })
})
