import { expect, test } from "@playwright/test"

import { buildPlaces, placeName } from "../../src/lib/world"

const places = buildPlaces()
const label = placeName

test("the Play link opens the world and remembers the choice", async ({ page }) => {
  await page.addInitScript(() => {
    // Only on the first load, so the choice the link stores can be checked afterwards.
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1")
      localStorage.setItem("cp-mode", "lame")
    }
  })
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
  test.slow()
  await page.goto("/play")
  // While the world loads, the arrival screen has its own way out (arrival.spec.ts); this checks the one that stays.
  await expect(page.getByTestId("arrival")).toHaveCount(0, { timeout: 60_000 })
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

test.describe("touch joystick (spec 17)", () => {
  test("rests bottom-right on phones, stays put when the world is dragged, steers, and lets go", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    test.slow() // The software GPU in CI sandboxes keeps the main thread busy.
    await page.goto("/play")
    const stick = page.getByTestId("touch-stick")
    const centreX = () => stick.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return r.left + r.width / 2
    })
    await expect(stick).toBeVisible({ timeout: 30_000 })
    const rest = (await stick.boundingBox())!
    const vw = page.viewportSize()!.width
    expect(rest.x + rest.width / 2).toBeGreaterThan(vw / 2) // right half, for the right thumb
    expect(rest.height).toBeGreaterThanOrEqual(44)

    // Synthetic touches (these run in WebKit too): each lands on whatever is under it, like a finger.
    const fire = (type: string, x: number, y: number) =>
      page.evaluate(
        ([type, x, y]) => {
          const target = type === "pointerdown" ? document.elementFromPoint(x as number, y as number)! : document.body
          target.dispatchEvent(new PointerEvent(type as string, { pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x as number, clientY: y as number, bubbles: true, cancelable: true }))
        },
        [type, x, y] as const
      )
    const hint = page.getByTestId("hint")
    await expect(hint).toHaveText("Move with the stick. Drag to look around. Tap a place to open it.")

    // On the open world: the camera's hand. The stick doesn't move or steer (spec 17, two hands).
    const restX = await centreX()
    await fire("pointerdown", 60, 420)
    for (let i = 1; i <= 6; i++) await fire("pointermove", 60 + i * 10, 420 - i * 6)
    await expect(stick).toHaveAttribute("data-active", "false")
    expect(await centreX()).toBeCloseTo(restX)
    await fire("pointerup", 120, 384)
    await expect(hint).toHaveClass(/opacity-100/)

    // On the stick: it steers from its resting spot.
    const [x, y] = [rest.x + rest.width / 2, rest.y + rest.height / 2]
    await fire("pointerdown", x, y)
    for (let i = 1; i <= 6; i++) await fire("pointermove", x + i * 5, y - i * 7)
    await expect(stick).toHaveAttribute("data-active", "true")
    expect(await centreX()).toBeCloseTo(restX) // it never jumps
    // Steering counts as moving: the first-visit hint goes away.
    await expect(hint).toHaveClass(/opacity-0/, { timeout: 15_000 })
    await fire("pointerup", x + 30, y - 42)
    await expect(stick).toHaveAttribute("data-active", "false")
  })

  test("is not shown on desktop", async ({ page, isMobile }) => {
    test.skip(!!isMobile, "desktop only")
    await page.goto("/play")
    await expect(page.getByTestId("world-canvas").locator("canvas")).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(3000)
    await expect(page.getByTestId("touch-stick")).toHaveCount(0)
  })
})
