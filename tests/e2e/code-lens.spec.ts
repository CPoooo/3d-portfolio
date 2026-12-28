import { expect, test, type Page } from "@playwright/test"

import { LENS_PARTS } from "../../src/content/lens"
import { fingers, openWorld, step, type Point } from "./world"

/** The windmill made of code (spec 40). Everything here is one press away, and one press puts it all back. */

const WINDMILL = "project-tic-tac-toe-minimax"
const world = (page: Page) => page.evaluate(() => window.__world!.read())
const panel = (page: Page) => page.getByTestId("code-panel")
const part = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true })

/** Press the lens and wait for what it downloads. */
async function press(page: Page) {
  await page.getByTestId("lens").click()
  await expect(page.getByTestId("lens-hint")).toBeVisible()
  await expect(async () => {
    await step(page, 0.1)
    expect(await page.getByTestId("lens-edge").evaluate((el) => el.style.width)).not.toBe("")
  }).toPass()
}
const openCode = async (page: Page) => {
  await press(page)
  await page.getByTestId("lens-hint").click()
  await expect(panel(page)).toBeVisible()
  await step(page, 2)
}

test("downloads nothing until it is pressed, then shows the real lines", async ({ page }) => {
  const scripts: string[] = []
  page.on("response", async (r) => {
    if (r.url().includes(".js")) scripts.push(await r.text().catch(() => ""))
  })
  await openWorld(page)
  // A line only the windmill's own text has: a build leaves comments out.
  const holdsTheText = () => scripts.some((s) => s.includes("Eased, so the rotor winds up"))
  expect(holdsTheText()).toBe(false)
  await expect(panel(page)).toHaveCount(0)
  await expect(page.getByTestId("lens-edge")).toHaveCount(0)
  await openCode(page)
  expect(holdsTheText()).toBe(true)
  await expect(page.getByTestId("code")).toContainText("{Array.from({ length: blades }")
  await expect(panel(page).getByRole("link", { name: "GitHub" })).toHaveAttribute("href", /windmill\.tsx#L\d+-L\d+$/)
})

test("on a phone the whole windmill stays in view over the panel, whichever part is open", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only")
  for (const [width, height] of [[390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await openWorld(page)
    await openCode(page)
    for (const { name } of LENS_PARTS) {
      await part(page, name).click()
      await step(page, 1.5)
      const [mill, sheet, header] = await Promise.all([page.getByTestId("lens-edge").boundingBox(), panel(page).boundingBox(), page.locator("header").boundingBox()])
      expect(mill!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1)
      expect(mill!.y + mill!.height).toBeLessThanOrEqual(sheet!.y + 1)
      expect(mill!.x).toBeGreaterThanOrEqual(0)
      expect(mill!.x + mill!.width).toBeLessThanOrEqual(width)
      expect(sheet!.y).toBeGreaterThan(height * 0.5)
    }
  }
})

test("a tap on the windmill opens the part under it, and closing puts back the view, the numbers and the explorer", async ({ page }) => {
  await openWorld(page)
  await page.evaluate((id) => {
    const w = window.__world!
    const [x, z] = w.obstacles()[w.places().indexOf(id)].position
    w.walkTo([x * 0.5, z * 0.5])
  }, WINDMILL)
  await step(page, 4)
  // Turn to face it, as a visitor would.
  await page.evaluate(() => window.__world!.turnTo(-1.4))
  await press(page)
  await step(page, 1)
  // Only a drawn frame tells three.js where the new things stand, and a tap has to find them.
  await page.evaluate(() => window.__world!.step(1 / 60, true))
  const before = await world(page)
  const edge = (await page.getByTestId("lens-edge").boundingBox())!
  const middle: Point = [edge.x + edge.width / 2, edge.y + edge.height * 0.62]
  await page.mouse.click(...middle)
  await expect(panel(page)).toBeVisible()
  await expect(part(page, "Legs")).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator(".world-label")).toHaveCount(0)
  await step(page, 2)
  expect((await world(page)).pos).toEqual(before.pos)
  expect((await world(page)).camera).not.toEqual(before.camera)

  await part(page, "Blades").click()
  const slider = panel(page).getByRole("slider", { name: "Blades" })
  await slider.focus()
  for (let i = 0; i < 5; i++) await slider.press("ArrowLeft")
  await expect(page.getByTestId("code")).toContainText("blades: 3,")

  // The sky, clear of everything else. A tap there closes it and walks nowhere.
  await page.mouse.click(20, 150)
  await expect(panel(page)).toHaveCount(0)
  await step(page, 2)
  const after = await world(page)
  expect(after.pos).toEqual(before.pos)
  expect(after.open).toBeNull()
  for (const k of ["yaw", "pitch", "distance"] as const) expect(after.camera[k]).toBeCloseTo(before.camera[k], 6)
  await openCode(page)
  await expect(page.getByTestId("code")).toContainText("blades: 8,")
})

test("a drag turns the windmill and not the island's own view", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only")
  await openWorld(page)
  const before = await world(page)
  await openCode(page)
  const facing = (await world(page)).camera
  const f = fingers(page)
  await f.down(0, [60, 200])
  await f.slide({ 0: [[60, 200], [180, 200]] })
  await f.up(0)
  await step(page, 1)
  expect((await world(page)).camera).not.toEqual(facing)
  await expect(panel(page)).toBeVisible()
  await panel(page).getByRole("button", { name: "Put the windmill back" }).click()
  await step(page, 2)
  for (const k of ["yaw", "pitch", "distance"] as const) expect((await world(page)).camera[k]).toBeCloseTo(before.camera[k], 6)
})

test("works by keyboard, and Escape puts everything back", async ({ page }) => {
  await openWorld(page)
  await page.getByTestId("lens").focus()
  await page.keyboard.press("Enter")
  await page.getByTestId("lens-hint").focus()
  await page.keyboard.press("Enter")
  await expect(part(page, "Blades")).toBeFocused()
  await part(page, "Legs").focus()
  await page.keyboard.press("Enter")
  await expect(part(page, "Legs")).toHaveAttribute("aria-pressed", "true")
  await page.keyboard.press("Escape")
  await expect(panel(page)).toHaveCount(0)
  await expect(page.getByTestId("lens")).toHaveAttribute("aria-pressed", "false")
  await expect(page.getByTestId("lens")).toBeFocused()
})

test("after a click, the keys walk again at once", async ({ page, isMobile }) => {
  test.skip(isMobile, "computers only")
  await openWorld(page)
  await press(page)
  await page.getByTestId("lens-hint").click()
  await panel(page).getByRole("button", { name: "Put the windmill back" }).click()
  await expect(panel(page)).toHaveCount(0)
  const { pos } = await world(page)
  await page.keyboard.down("d")
  await step(page, 0.5)
  await page.keyboard.up("d")
  expect((await world(page)).pos[0]).toBeGreaterThan(pos[0] + 1)
  // Space jumps, and doesn't press the button.
  await page.keyboard.press(" ")
  await step(page, 0.2)
  expect((await world(page)).height).toBeGreaterThan(0)
  await expect(page.getByTestId("lens")).toHaveAttribute("aria-pressed", "false")
})

test("the island carries on when the lens can't be downloaded", async ({ page }) => {
  await openWorld(page)
  await page.route(/\.js/, (route) => route.abort())
  await page.getByTestId("lens").click()
  await expect(page.getByTestId("lens")).toHaveCount(0)
  await step(page, 0.5)
  await expect(page.getByTestId("world-canvas")).toBeVisible()
  await expect(page.locator(".world-label").first()).toBeAttached()
})

test("walking near winds the rotor up, for real", async ({ page }) => {
  await openWorld(page)
  await openCode(page)
  await part(page, "Speed").click()
  await step(page, 1)
  const speed = async () => Number(await panel(page).getByRole("status").textContent())
  expect(await speed()).toBeCloseTo(1.1, 1)
  await part(page, "Walk near").click()
  await step(page, 6)
  await expect(part(page, "Walk away")).toBeVisible()
  expect(await speed()).toBeGreaterThan(2.5)
})
