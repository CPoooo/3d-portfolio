import { expect, test, type Page } from "@playwright/test"

import { fingers, openWorld, skipPixels, step, stepUntilOpen, type Point } from "./world"

/**
 * Two hands (spec 17) and the attached camera (spec 07). What the camera did is
 * read off the page: place names move with the view, and the minimap arrow is
 * the explorer.
 */
test.describe("two-handed controls", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    await openWorld(page)
  })

  test("a drag off the stick turns the view, and only a still tap walks", async ({ page }) => {
    const before = await explorer(page)
    const label = page.locator(".world-label", { hasText: "Resume" })
    const x0 = await centreX(label)
    const f = fingers(page)
    await f.down(0, [230, 420])
    await f.slide({ 0: [[230, 420], [130, 420]] })
    await f.up(0)
    await step(page, 0.5)
    // The world goes with the finger: swiping left slides it left.
    expect(await centreX(label)).toBeLessThan(x0 - 30)
    expect(await explorer(page)).toEqual(before)
    await expect(page.getByTestId("place-card")).toHaveCount(0)
    await expect(page.getByTestId("hint")).toHaveCSS("opacity", "1") // nobody walked anywhere
    // Turning again and tapping the ground straight after, with no pause, still walks there.
    const { width, height } = page.viewportSize()!
    await f.quickTapAfterDrag([[120, 420], [80, 420]], [width * 0.3, height * 0.7])
    await step(page, 1)
    expect(await explorer(page)).not.toEqual(before)
  })

  test("one thumb moves while the other looks, and up follows the view", async ({ page }) => {
    const stick = await stickCentre(page)
    const up: Point = [stick[0], stick[1] - 50]
    const f = fingers(page)
    await f.down(0, up)
    // Not for long: the signpost stands just north of the landing spot, and walking into it turns the explorer.
    await step(page, 0.3)
    // With the view untouched, up walks north on the map.
    expect(Math.abs((await explorer(page)).heading)).toBeLessThan(8)
    const start = await explorer(page)
    // The other hand lands and swipes left, turning the view about 90 degrees to the right, while the first keeps steering.
    // High up: lower down on a short phone it would land on the stick's own area, which the first thumb holds.
    await f.down(1, [290, 300])
    await f.slide({ 1: [[290, 300], [30, 300]] })
    await f.up(1)
    await expect(page.getByTestId("touch-stick")).toHaveAttribute("data-active", "true")
    await step(page, 1)
    expect((await explorer(page)).heading).toBeGreaterThan(75)
    expect((await explorer(page)).heading).toBeLessThan(105)
    expect((await explorer(page)).x).toBeGreaterThan(start.x)
    await f.up(0)
    await expect(page.getByTestId("touch-stick")).toHaveAttribute("data-active", "false")
  })

  test("a pinch zooms out and back in", async ({ page }) => {
    // Two places on screen at rest: how far apart their names sit is the zoom.
    const gap = async () =>
      Math.abs((await centreX(page.locator(".world-label", { hasText: "Resume" }))) - (await centreX(page.locator(".world-label", { hasText: "About me" }))))
    const rest = await gap()
    const f = fingers(page)
    const wide: Point[] = [[60, 250], [200, 400]]
    const tight: Point[] = [[120, 315], [140, 335]]
    await f.down(0, wide[0])
    await f.down(1, wide[1])
    await f.slide({ 0: [wide[0], tight[0]], 1: [wide[1], tight[1]] })
    await step(page, 1)
    expect(await gap()).toBeLessThan(rest * 0.5)
    await f.slide({ 0: [tight[0], wide[0]], 1: [tight[1], wide[1]] })
    await f.up(0, 1)
    await step(page, 1)
    expect(await gap()).toBeGreaterThan(rest * 0.9)
    await expect(page.getByTestId("place-card")).toHaveCount(0)
  })

  test("taps still walk to a place after the view has turned", async ({ page }) => {
    const f = fingers(page)
    await f.down(0, [80, 420])
    await f.slide({ 0: [[80, 420], [130, 420]] })
    await f.up(0)
    await step(page, 1)
    const label = page.locator(".world-label", { hasText: "Resume" })
    await page.touchscreen.tap(await centreX(label), await centreY(label))
    await stepUntilOpen(page, "resume")
    await expect(page.getByTestId("place-card").getByRole("heading", { name: "Resume" })).toBeVisible()
  })

  test("a drag that starts on a place's name turns the view and doesn't open it", async ({ page }) => {
    const label = page.locator(".world-label", { hasText: "About me" })
    const at: Point = [await centreX(label), await centreY(label)]
    const before = await explorer(page)
    const f = fingers(page)
    await f.down(0, at)
    await f.slide({ 0: [at, [at[0] - 90, at[1]]] })
    await f.up(0)
    await step(page, 0.5)
    expect(await centreX(label)).toBeLessThan(at[0] - 30)
    expect(await explorer(page)).toEqual(before)
  })

  test("the stick flips to the left, is remembered, and still steers", async ({ page }) => {
    const vw = page.viewportSize()!.width
    const flip = page.getByRole("button", { name: "Move the joystick to the left" })
    const box = (await flip.boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    await flip.tap()
    await expect.poll(async () => (await stickCentre(page))[0]).toBeLessThan(vw / 2)
    await openWorld(page) // a fresh visit
    const [x, y] = await stickCentre(page)
    expect(x).toBeLessThan(vw / 2)
    await expect(page.getByRole("button", { name: "Move the joystick to the right" })).toBeVisible()
    const f = fingers(page)
    await f.down(0, [x + 45, y])
    await step(page, 1)
    expect((await explorer(page)).x).toBeGreaterThan(1)
    await f.up(0)
  })
})

for (const side of ["right", "left"] as const)
  test(`low on the ${side}, the stick clears the list and the Open button`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    await page.addInitScript((side) => localStorage.setItem("cp-stick-side", side), side)
    await openWorld(page)
    const stick = page.getByTestId("touch-stick")
    await expect(stick).toBeVisible()
    // Walk to the About note with the stick, so its Open button shows.
    const [x, y] = await stickCentre(page)
    const f = fingers(page)
    await f.down(0, [x - 35, y - 35])
    const open = page.getByRole("button", { name: "Open About me" })
    await step(page, 0.4)
    await expect(open).toBeVisible()
    await f.up(0)
    const base = (await stick.boundingBox())!
    const list = (await page.getByRole("navigation", { name: "Places" }).boundingBox())!
    expect(list.y - (base.y + base.height)).toBeGreaterThanOrEqual(24)
    const button = (await open.boundingBox())!
    const gap = side === "right" ? base.x - (button.x + button.width) : button.x - (base.x + base.width)
    expect(gap).toBeGreaterThanOrEqual(12)
  })

test("the wide opening shot plays once: setting off or closing the map never replays it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only")
  // In real time, because what used to replay it was the frame loop pausing and starting again.
  await skipPixels(page)
  await page.goto("/play")
  await expect(page.getByTestId("touch-stick")).toBeVisible()
  await settled(page)
  const rest = await narrowestGap(page, 2)
  // Setting off tells the page the explorer has moved, which used to restart the shot.
  const f = fingers(page)
  const [x, y] = await stickCentre(page)
  const settingOff = narrowestGap(page, 10)
  await f.down(0, [x, y - 20])
  expect(await settingOff).toBeGreaterThan(rest * 0.8)
  await f.up(0)
  await settled(page)
  // The big map really does pause the world, and coming back must not restart it either.
  const before = await narrowestGap(page, 2)
  await page.getByRole("button", { name: "Open the map" }).tap()
  await expect(page.getByTestId("world-map")).toBeVisible()
  await page.getByRole("button", { name: "Close the map" }).tap()
  await expect(page.getByTestId("world-map")).toBeHidden()
  expect(await narrowestGap(page, 10)).toBeGreaterThan(before * 0.95)
})

test("held sideways, the stick, the minimap and the flip button don't overlap", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only")
  const vp = page.viewportSize()!
  await page.setViewportSize({ width: Math.max(vp.width, vp.height), height: Math.min(vp.width, vp.height) })
  await openWorld(page)
  const parts = [page.getByTestId("touch-stick"), page.getByTestId("minimap"), page.getByRole("button", { name: /^Move the joystick/ }), page.getByRole("navigation", { name: "Places" })]
  for (const p of parts) await expect(p).toBeVisible()
  const boxes = await Promise.all(parts.map(async (p) => (await p.boundingBox())!))
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]]
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
      expect(apart, `${i} and ${j} overlap`).toBe(true)
    }
})

test("the space bar jumps, and still presses a button that has the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboards only")
  await openWorld(page)
  const height = () => page.evaluate(() => window.__world!.read().height)
  await page.keyboard.press("Space")
  await step(page, 0.3)
  expect(await height()).toBeGreaterThan(1)
  await step(page, 0.5)
  expect(await height()).toBe(0)
  await page.getByRole("button", { name: "Open the map" }).focus()
  await page.keyboard.press("Space")
  await expect(page.getByTestId("world-map")).toBeVisible()
  await page.keyboard.press("Escape")
  await step(page, 0.1)
  expect(await height()).toBe(0)
})

test("dragging with the mouse looks around, up at the sky too, and a click still walks", async ({ page, isMobile }) => {
  test.skip(isMobile, "a mouse only")
  await openWorld(page)
  const seen = () => page.evaluate(() => window.__world!.read())
  const start = await seen()
  await page.mouse.move(700, 400)
  await page.mouse.down()
  // Straight down first: turned further, the windmill stands at the lens. The palms here hold it a little higher than open ground would.
  await page.mouse.move(700, 800, { steps: 8 })
  await step(page, 0.5)
  expect((await seen()).camera.pitch).toBeLessThan(start.camera.pitch - 0.25)
  await page.mouse.move(900, 800, { steps: 6 })
  await page.mouse.up()
  await step(page, 0.5)
  const turned = await seen()
  expect(Math.abs(turned.camera.yaw - start.camera.yaw)).toBeGreaterThan(0.8)
  expect(turned.pos).toEqual(start.pos)
  await page.waitForTimeout(400)
  await page.mouse.click(620, 640)
  await step(page, 1)
  expect((await seen()).pos).not.toEqual(start.pos)
})

test("Shift runs", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboards only")
  await openWorld(page)
  const speed = () => page.evaluate(() => window.__world!.read().speed)
  await page.keyboard.down("s")
  await step(page, 0.5)
  const walk = await speed()
  await page.keyboard.down("Shift")
  await step(page, 0.3)
  expect(await speed()).toBeCloseTo(walk * 1.35, 1)
  await page.keyboard.up("Shift")
  await step(page, 0.3)
  expect(await speed()).toBeCloseTo(walk, 1)
  await page.keyboard.up("s")
})

for (const turned of [false, true])
  test(`the jump button jumps while the other thumb steers${turned ? ", held sideways" : ""}, and covers nothing`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    const vp = page.viewportSize()!
    if (turned) await page.setViewportSize({ width: Math.max(vp.width, vp.height), height: Math.min(vp.width, vp.height) })
    await openWorld(page)
    const button = page.getByRole("button", { name: "Jump" })
    const mine = (await button.boundingBox())!
    expect(Math.min(mine.width, mine.height)).toBeGreaterThanOrEqual(44)
    for (const other of [page.getByTestId("touch-stick"), page.getByTestId("sun-button"), page.getByRole("navigation", { name: "Places" })]) {
      const b = (await other.boundingBox())!
      expect(mine.x + mine.width <= b.x || b.x + b.width <= mine.x || mine.y + mine.height <= b.y || b.y + b.height <= mine.y).toBe(true)
    }
    const [x, y] = await stickCentre(page)
    const f = fingers(page)
    await f.down(0, [x + 45, y])
    await step(page, 0.2)
    await f.down(1, [mine.x + mine.width / 2, mine.y + mine.height / 2])
    await step(page, 0.25)
    const seen = await page.evaluate(() => window.__world!.read())
    expect(seen.height).toBeGreaterThan(1)
    expect(seen.speed).toBeGreaterThan(5)
    // Held down, it is one jump. The stick never let go.
    await step(page, 1)
    expect(await page.evaluate(() => window.__world!.read().height)).toBe(0)
    await expect(page.getByTestId("touch-stick")).toHaveAttribute("data-active", "true")
    await f.up(0, 1)
  })

/* ---------------------------------------------------------------- helpers */

const centreX = (l: ReturnType<Page["locator"]>) => l.evaluate((el) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2)
const centreY = (l: ReturnType<Page["locator"]>) => l.evaluate((el) => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2)

async function stickCentre(page: Page): Promise<Point> {
  const b = (await page.getByTestId("touch-stick").boundingBox())!
  return [b.x + b.width / 2, b.y + b.height / 2]
}

/** The closest together two fixed names get over some drawn frames. The camera swinging out pulls them together. */
function narrowestGap(page: Page, frames: number) {
  return page.evaluate(
    ([frames, a, b]) =>
      new Promise<number>((resolve) => {
        const names = Array.from(document.querySelectorAll<HTMLElement>(".world-label"))
        const [first, second] = [a, b].map((name) => names.find((el) => el.textContent === name)!)
        const middle = (el: HTMLElement) => el.getBoundingClientRect().left + el.offsetWidth / 2
        let least = Infinity
        let left = frames as number
        const look = () => {
          least = Math.min(least, Math.abs(middle(first) - middle(second)))
          if (left-- > 0) requestAnimationFrame(look)
          else resolve(least)
        }
        requestAnimationFrame(look)
      }),
    [frames, "About me", "Resume"] as const
  )
}

/** Drawn frames the names must hold still for before the view counts as settled. */
const STILL_FRAMES = 4

/**
 * Wait until the opening shot and any easing have finished: the names stop moving. Counts drawn frames
 * rather than time, because on a busy machine two looks 400 ms apart can both see the same frame,
 * which reads as "still" in the middle of the opening shot.
 */
async function settled(page: Page) {
  await page.evaluate(
    (frames) =>
      new Promise<void>((resolve) => {
        let last = ""
        let still = 0
        const look = () => {
          const now = Array.from(document.querySelectorAll<HTMLElement>(".world-label"), (el) => el.style.transform).join()
          still = now !== "" && now === last ? still + 1 : 0
          last = now
          if (still >= frames) resolve()
          else requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }),
    STILL_FRAMES
  )
}

/** Where the explorer is and which way it faces (degrees clockwise from north), off the minimap arrow. */
async function explorer(page: Page) {
  const t = await page.getByTestId("minimap").locator("g[transform]").getAttribute("transform")
  const [, x, y, deg] = t!.match(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)/)!.map(Number)
  const heading = ((deg + 540) % 360) - 180
  return { x: x - 50, y: y - 50, heading }
}
