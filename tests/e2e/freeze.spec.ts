import { test } from "@playwright/test"
import { openWorld } from "./world"
for (let i = 0; i < 160; i++) test(`open ${i}`, async ({ page }) => openWorld(page))
