import { expect, test } from "@playwright/test"

import { buildPlaces, placeName } from "../../src/lib/world"
import { openWorld, skipPixels, step, stepUntilOpen } from "./world"

const places = buildPlaces()
const label = placeName

test("the Play link opens the world and remembers the choice", async ({ page }) => {
  // The world starts the moment the paper has crossed (D36). Drawing it here takes longer than the link has to answer.
  await skipPixels(page)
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
  await skipPixels(page)
  await page.goto("/play")
  await expect(page.getByTestId("world-canvas").locator("canvas")).toBeVisible()
})

test("every place is a big enough button in the places list", async ({ page }) => {
  // Open, not just loaded: the server sends a list too, and the page swaps it for the world's own when it starts.
  await openWorld(page)
  const rows = page.getByRole("navigation", { name: "Places" }).getByRole("button")
  await expect(rows).toHaveCount(places.length)
  for (const row of await rows.all()) {
    const box = await row.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
})

for (const place of places)
  test(`picking ${label(place)} walks there and opens its card with real content`, async ({ page, isMobile }) => {
    await openWorld(page)
    await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: label(place), exact: true }).click()
    await stepUntilOpen(page, place.id)
    const card = page.getByTestId("place-card")
    await expect(card.getByRole("heading", { name: place.title, exact: true })).toBeVisible()
    await expect(card.getByRole("link", { name: "Same thing on the website" })).toHaveAttribute("href", place.lameHref)
    for (const link of place.links) await expect(card.getByRole("link", { name: link.label, exact: true })).toHaveAttribute("href", link.href)
    if (isMobile) await card.getByRole("button", { name: "Close" }).click()
    else await page.keyboard.press("Escape")
    await expect(card).toBeHidden()
  })

test("the resume printer links the real PDF", async ({ page }) => {
  await openWorld(page)
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Resume", exact: true }).click()
  await stepUntilOpen(page, "resume")
  await expect(page.getByTestId("place-card").getByRole("link", { name: "Resume (PDF)" })).toHaveAttribute("href", "/Cameron-Pool-Resume.pdf")
})

test("website mode is always one obvious tap away and is remembered", async ({ page }) => {
  // While the world loads, the arrival screen has its own way out (arrival.spec.ts); this checks the one that stays.
  await openWorld(page)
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
    await openWorld(page)
    const stick = page.getByTestId("touch-stick")
    const centreX = () => stick.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return r.left + r.width / 2
    })
    await expect(stick).toBeVisible()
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
    await step(page, 0.1)
    await expect(hint).toHaveClass(/opacity-0/)
    await fire("pointerup", x + 30, y - 42)
    await expect(stick).toHaveAttribute("data-active", "false")
  })

  test("is not shown on desktop", async ({ page, isMobile }) => {
    test.skip(!!isMobile, "desktop only")
    await openWorld(page) // landed: that's when a phone gets its stick
    await expect(page.getByTestId("touch-stick")).toHaveCount(0)
  })
})
