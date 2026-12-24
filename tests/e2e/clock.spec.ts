import { expect, test, type Page } from "@playwright/test"

import { fingers, openWorld, step, type Point } from "./world"

/** The clock that turns the day: one in the square, one in the corner, and on touch screens a button that opens it. */

/** Where the clock stands, 0 to 1. Just before noon is 0.98, and a hand counts whole days on from there. */
const turn = async (page: Page) => {
  const t = Number(await page.getByTestId("day-clock").getAttribute("data-turn"))
  return ((t % 1) + 1) % 1
}
const camera = (page: Page) => page.evaluate(() => window.__world!.read().camera)
const explorer = (page: Page) => page.evaluate(() => window.__world!.read().pos)

/** Take hold at 3 o'clock on a round face and turn it clockwise by `turns`, stopping before letting go. */
async function turnBy(page: Page, { x, y, radius }: { x: number; y: number; radius: number }, turns: number, finger = false) {
  const at = (t: number): Point => [x + Math.sin((0.25 + t) * 2 * Math.PI) * radius * 0.8, y - Math.cos((0.25 + t) * 2 * Math.PI) * radius * 0.8]
  const stops = Array.from({ length: 17 }, (_, i) => at((turns * i) / 16))
  if (finger) {
    const f = fingers(page)
    await f.down(0, stops[0])
    for (let i = 1; i < stops.length; i++) await f.slide({ 0: [stops[i - 1], stops[i]] }, 2)
    await page.waitForTimeout(150)
    return f.up(0)
  }
  await page.mouse.move(...stops[0])
  await page.mouse.down()
  for (const stop of stops.slice(1)) await page.mouse.move(...stop)
  await page.waitForTimeout(150)
  await page.mouse.up()
}

async function face(page: Page) {
  // The pop-up grows into place. Measure it once it has.
  await page.getByTestId("day-clock").evaluate((el) => Promise.all(el.parentElement!.getAnimations().map((a) => a.finished)))
  const b = (await page.getByTestId("day-clock").boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, radius: b.width / 2 }
}

const apart = (a: Box, b: Box) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
type Box = { x: number; y: number; width: number; height: number }
const box = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!

test.describe("on a computer", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop only")
    await openWorld(page)
  })

  test("the corner clock is always there, and turning it turns the day but not the view", async ({ page }) => {
    const clock = page.getByRole("slider", { name: "Time of day" })
    await expect(clock).toBeVisible()
    await expect(page.getByTestId("sun-button")).toHaveCount(0)
    await expect(clock).toHaveAttribute("aria-valuetext", "noon")
    const [view, pos] = [await camera(page), await explorer(page)]
    await turnBy(page, await face(page), 0.25)
    expect(await turn(page)).toBeCloseTo(0.25, 1)
    await expect(clock).toHaveAttribute("aria-valuetext", "sunset")
    await turnBy(page, await face(page), 0.25)
    await expect(clock).toHaveAttribute("aria-valuetext", "midnight")
    await step(page, 1)
    expect(await camera(page)).toEqual(view)
    expect(await explorer(page)).toEqual(pos)
  })

  test("the scroll wheel and the arrow keys turn it, and neither zooms nor walks", async ({ page }) => {
    const { x, y } = await face(page)
    await page.mouse.move(x, y)
    const view = await camera(page)
    await page.mouse.wheel(0, 600)
    await expect.poll(async () => Math.round((await turn(page)) * 10)).toBe(1)
    const scrolled = await turn(page)
    await page.getByTestId("day-clock").focus()
    const pos = await explorer(page)
    await page.keyboard.press("ArrowLeft")
    await expect.poll(() => turn(page)).toBeLessThan(scrolled)
    await step(page, 1)
    expect(await camera(page)).toEqual(view)
    expect(await explorer(page)).toEqual(pos)
  })

  test("it stands clear of everything else on the screen, and leaves while a card is open", async ({ page }) => {
    const mine = await box(page.getByTestId("day-clock"))
    for (const other of [page.getByRole("navigation", { name: "Places" }).getByRole("button").first(), page.getByTestId("minimap")]) expect(apart(mine, await box(other))).toBe(true)
    await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Resume" }).click()
    await page.evaluate(() => window.__world!.step(12))
    await expect(page.getByTestId("place-card")).toBeVisible()
    await expect(page.getByTestId("day-clock")).toHaveCount(0)
  })
})

test("the clock in the square turns the same day, and not the view. A tap walks up to it", async ({ page, isMobile }) => {
  await openWorld(page)
  const start = await camera(page)
  const pos = await explorer(page)
  await turnBy(page, await page.evaluate(() => window.__world!.clockFace()), 0.25, isMobile)
  // On a phone the corner clock opens over the one in the square, so look only once that one has turned.
  const button = page.getByTestId("sun-button")
  if (isMobile) await button.tap()
  expect(await turn(page)).toBeCloseTo(0.25, 1)
  if (isMobile) await button.tap()
  await step(page, 1)
  expect((await camera(page)).yaw).toBeCloseTo(start.yaw, 3)
  expect(await explorer(page)).toEqual(pos)

  const { x, y } = await page.evaluate(() => window.__world!.clockFace())
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
  await step(page, 4)
  expect(await explorer(page)).not.toEqual(pos)
  // Near enough to take hold of, and all of it in view.
  const near = await page.evaluate(() => window.__world!.clockFace())
  const { width } = page.viewportSize()!
  expect(near.radius).toBeGreaterThan(44)
  expect(near.x - near.radius).toBeGreaterThan(0)
  expect(near.x + near.radius).toBeLessThan(width)
  expect((await camera(page)).distance).toBeLessThan(start.distance * 0.8)
})

test.describe("on a touch screen", () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, "phones only"))

  test("the sun button opens the clock and closes it again", async ({ page }) => {
    await openWorld(page)
    const button = page.getByTestId("sun-button")
    await expect(button).toHaveAttribute("aria-expanded", "false")
    await expect(page.getByTestId("day-clock")).toHaveCount(0)
    const size = await box(button)
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44)
    expect(size.x).toBeLessThan(40)
    await button.tap()
    await expect(page.getByTestId("day-clock")).toBeVisible()
    await turnBy(page, await face(page), 0.5, true)
    expect(await turn(page)).toBeCloseTo(0.5, 1)
    await button.tap()
    await expect(page.getByTestId("day-clock")).toHaveCount(0)
    await expect(button).toHaveAccessibleName(/midnight/)
  })

  test("it moves to the other side when the joystick does", async ({ page }) => {
    await openWorld(page)
    await page.getByRole("button", { name: "Move the joystick to the left" }).tap()
    const { width } = page.viewportSize()!
    await expect.poll(async () => (await box(page.getByTestId("sun-button"))).x).toBeGreaterThan(width / 2)
  })

  for (const turned of [false, true])
    test(`open${turned ? ", held sideways" : ""}, it covers no other control`, async ({ page }) => {
      const vp = page.viewportSize()!
      if (turned) await page.setViewportSize({ width: Math.max(vp.width, vp.height), height: Math.min(vp.width, vp.height) })
      await openWorld(page)
      await page.getByTestId("sun-button").tap()
      // Standing by a place, so its Open button is there too.
      await page.evaluate(() => window.__world!.walkTo([-3, -1.2]))
      await step(page, 4)
      const others = [page.getByRole("button", { name: "Open About me" }), page.getByTestId("touch-stick"), page.getByTestId("minimap"), page.getByRole("navigation", { name: "Places" }), page.getByRole("button", { name: /^Move the joystick/ })]
      await page.waitForTimeout(400) // the clock moves up for the Open button
      const mine = [await box(page.getByTestId("day-clock")), await box(page.getByTestId("sun-button"))]
      for (const other of others) {
        await expect(other).toBeVisible()
        const b = await box(other)
        for (const m of mine) expect(apart(m, b), `${JSON.stringify(m)} and ${JSON.stringify(b)}`).toBe(true)
      }
      for (const m of mine) expect(m.y).toBeGreaterThan(0)
    })
})
