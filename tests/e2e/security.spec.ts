import { expect, test, type Page } from "@playwright/test"

import { cabinets } from "../../src/arcade/registry"
import { arcade } from "../../src/content/arcade"
import { site } from "../../src/content/site"
import { securityHeaders } from "../../src/lib/security-headers"
import { cabinetButton, frame, openArcade } from "./arcade"
import { openWorld, skipPixels, stepUntilOpen } from "./world"

/** Everything the content policy would have stopped, reported or enforced. Call before the page opens. */
async function watchPolicy(page: Page) {
  await page.addInitScript(() => {
    const stopped: string[] = []
    Object.assign(window, { stopped })
    document.addEventListener("securitypolicyviolation", (e) => stopped.push(`${e.effectiveDirective} ${e.blockedURI}`))
  })
  return () => page.evaluate(() => (window as unknown as { stopped: string[] }).stopped)
}

for (const path of ["/", "/play", "/projects/rabbit-holes", "/no-such-page", site.resume]) {
  test(`${path} carries every security header`, async ({ request }) => {
    const headers = (await request.get(path)).headers()
    for (const { key, value } of securityHeaders) expect(headers[key.toLowerCase()], key).toBe(value)
    expect(headers["x-powered-by"]).toBeUndefined()
  })
}

test("the policy notices something from another address", async ({ page }) => {
  const stopped = await watchPolicy(page)
  await page.route("https://elsewhere.example/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg'/>" }))
  await openArcade(page)
  await page.evaluate(() => void (new Image().src = "https://elsewhere.example/a.svg"))
  await expect.poll(stopped).toEqual([expect.stringMatching(/^img-src https:\/\/elsewhere\.example/)])
})

test("the website, its pages and the way to the island need nothing the policy would stop", async ({ page }) => {
  const stopped = await watchPolicy(page)
  await skipPixels(page)
  await openArcade(page)
  for (const path of ["/", "/projects", "/projects/rabbit-holes", "/no-such-page"]) {
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    expect(await stopped(), path).toEqual([])
  }
})

test("the island needs nothing the policy would stop", async ({ page }) => {
  const stopped = await watchPolicy(page)
  await openWorld(page)
  await page.evaluate(() => window.__world!.openPlace("arcade"))
  await stepUntilOpen(page, "arcade")
  expect(await stopped()).toEqual([])
})

for (const c of cabinets) {
  test(`${c.title} needs nothing the policy would stop`, async ({ page }) => {
    const stopped = await watchPolicy(page)
    // This is about our page, so the game on another address is stood in for.
    await page.route(arcade.games.undeadHorizon.page, (route) => route.fulfill({ contentType: "text/html", body: "<h1>The game</h1>" }))
    await openArcade(page)
    await cabinetButton(page, c.title).click()
    await expect(page.getByTestId("arcade-game")).toBeVisible()
    const sound = frame(page).getByRole("button", { name: arcade.frame.sound })
    if (!c.silent) await sound.click()
    // A move or a start, so that whatever the game loads late is asked for too: the opponent's worker, for one.
    await page.keyboard.press("Enter")
    await page.keyboard.press("Space")
    await page.waitForTimeout(1_000)
    expect(await stopped()).toEqual([])
  })
}
