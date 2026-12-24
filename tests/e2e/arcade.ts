import type { Page } from "@playwright/test"

import { arcade } from "../../src/content/arcade"

/** The arcade's part of the website: the same cabinets as on the island, with no world to draw. */
export async function openArcade(page: Page) {
  await page.addInitScript(() => localStorage.setItem("cp-mode", "lame"))
  await page.goto("/")
}

export const frame = (page: Page) => page.getByTestId("arcade-frame")

/** The button that opens a cabinet, on the island's card or on the website. */
export const cabinetButton = (page: Page, title: string) =>
  page.locator('#arcade, [data-testid="place-card"]').getByRole("button", { name: `${arcade.play}: ${title}`, exact: true })
