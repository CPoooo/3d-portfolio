import { expect, test } from "@playwright/test"

/** The visitor's clock, somewhere that isn't this machine's time zone. Only the date is set: timers keep running. */
test.use({ timezoneId: "Asia/Tokyo" })
const at = (hour: string) => new Date(`2026-06-15T${hour}:00+09:00`)

for (const [hour, phase] of [["06:30", "dawn"], ["12:00", null], ["18:30", "dusk"], ["23:00", "night"]] as const) {
  test(`at ${hour} on the visitor's clock the still sky is ${phase ?? "the day"}`, async ({ page }) => {
    await page.clock.setFixedTime(at(hour))
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/play")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(await page.locator("html").getAttribute("data-sky")).toBe(phase)
    // The words take the picture's own ink: pale on the dark skies, dark on the bright ones.
    const lightness = await page.getByRole("heading", { level: 1 }).evaluate((el) => Number(getComputedStyle(el).color.match(/[\d.]+/)![0]))
    expect(lightness > 0.5).toBe(phase === "dusk" || phase === "night")
    // Still means still.
    expect(await page.locator(".still-sky").first().evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  })
}

test("the world never asks where the visitor is", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { asked: number }
    w.asked = 0
    navigator.geolocation.getCurrentPosition = () => void w.asked++
    navigator.geolocation.watchPosition = () => ++w.asked
  })
  await page.clock.setFixedTime(at("23:00"))
  await page.goto("/play")
  await expect(page.locator("canvas")).toBeVisible({ timeout: 15_000 })
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0)
})
