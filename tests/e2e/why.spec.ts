import { expect, test } from "@playwright/test"
import { openWorld } from "./world"
// Throwaway: how often does a key miss the welcome on Safari's engine?
test.use({ storageState: { cookies: [], origins: [] } })
for (let i = 0; i < 40; i++)
  test(`run ${i}`, async ({ page }, info) => {
    test.skip(info.project.name !== "iphone")
    await openWorld(page)
    await expect(page.getByRole("region", { name: "How to get around" })).toBeVisible()
    await page.keyboard.press(i % 2 ? "Escape" : "Enter")
    await expect(page.getByTestId("welcome")).toHaveCount(0)
  })
