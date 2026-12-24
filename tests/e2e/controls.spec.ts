import { expect, test, type Page } from "@playwright/test"

/**
 * Two hands (spec 17) and the attached camera (spec 07). What the camera did is
 * read off the page: place names move with the view, and the minimap arrow is
 * the explorer.
 */
type Point = [number, number]
/** A software GPU may take several seconds to draw the few frames a change needs. */
const SLOW = { timeout: 20_000 }

// These check gestures, not pixels; at 1x a software GPU draws them about three times as fast.
test.use({ deviceScaleFactor: 1 })

test.describe("two-handed controls", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    test.setTimeout(150_000) // Android in CI draws on a software GPU, about a frame a second.
    await page.goto("/play")
    await expect(page.getByTestId("touch-stick")).toBeVisible({ timeout: 40_000 })
    await settled(page)
  })

  test("a drag off the stick turns the view, and only a still tap walks", async ({ page }) => {
    const before = await explorer(page)
    const label = page.locator(".world-label", { hasText: "Resume" })
    const x0 = await centreX(label)
    const f = fingers(page)
    await f.down(0, [230, 420])
    await f.slide({ 0: [[230, 420], [130, 420]] })
    await f.up(0)
    // The island follows the finger: ground beyond the explorer, dragged left, goes left.
    await expect.poll(() => centreX(label), SLOW).toBeLessThan(x0 - 30)
    expect(await explorer(page)).toEqual(before)
    await expect(page.getByTestId("place-card")).toHaveCount(0)
    await expect(page.getByTestId("hint")).toHaveCSS("opacity", "1") // nobody walked anywhere
    // Turning again and tapping the ground straight after, with no pause, still walks there.
    const { width, height } = page.viewportSize()!
    await f.quickTapAfterDrag([[120, 420], [80, 420]], [width * 0.3, height * 0.7])
    await expect.poll(() => explorer(page), SLOW).not.toEqual(before)
  })

  test("one thumb moves while the other looks, and up follows the view", async ({ page }) => {
    const stick = await stickCentre(page)
    const up: Point = [stick[0], stick[1] - 50]
    const f = fingers(page)
    await f.down(0, up)
    // With the view untouched, up walks north on the map.
    await expect.poll(async () => Math.abs((await explorer(page)).heading), SLOW).toBeLessThan(8)
    const start = await explorer(page)
    // The other hand takes hold of the ground in front of the explorer and drags it right, which turns the
    // view about 90 degrees to the right, while the first keeps steering.
    const near = Math.round(page.viewportSize()!.height * 0.76)
    await f.down(1, [75, near])
    await f.slide({ 1: [[75, near], [240, near]] })
    await f.up(1)
    await expect(page.getByTestId("touch-stick")).toHaveAttribute("data-active", "true")
    await expect.poll(async () => (await explorer(page)).heading, SLOW).toBeGreaterThan(75)
    expect((await explorer(page)).heading).toBeLessThan(105)
    expect((await explorer(page)).x).toBeGreaterThan(start.x)
    await f.up(0)
    await expect(page.getByTestId("touch-stick")).toHaveAttribute("data-active", "false")
  })

  test("the wide opening shot plays once: setting off or closing the map never replays it", async ({ page }) => {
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
    await expect.poll(gap, SLOW).toBeLessThan(rest * 0.5)
    await f.slide({ 0: [tight[0], wide[0]], 1: [tight[1], wide[1]] })
    await f.up(0, 1)
    await expect.poll(gap, SLOW).toBeGreaterThan(rest * 0.9)
    await expect(page.getByTestId("place-card")).toHaveCount(0)
  })

  test("taps still walk to a place after the view has turned", async ({ page }) => {
    const f = fingers(page)
    await f.down(0, [80, 420])
    await f.slide({ 0: [[80, 420], [130, 420]] })
    await f.up(0)
    await settled(page)
    const label = page.locator(".world-label", { hasText: "Resume" })
    await page.touchscreen.tap(await centreX(label), await centreY(label))
    await expect(page.getByTestId("place-card").getByRole("heading", { name: "Resume" })).toBeVisible({ timeout: 40_000 })
  })

  test("a drag that starts on a place's name turns the view and doesn't open it", async ({ page }) => {
    const label = page.locator(".world-label", { hasText: "About me" })
    const at: Point = [await centreX(label), await centreY(label)]
    const before = await explorer(page)
    const f = fingers(page)
    await f.down(0, at)
    await f.slide({ 0: [at, [at[0] + 140, at[1]]] })
    await f.up(0)
    await expect.poll(() => centreX(label), SLOW).toBeGreaterThan(at[0] + 30)
    expect(await explorer(page)).toEqual(before)
  })

  test("the stick flips to the left, is remembered, and still steers", async ({ page }) => {
    const vw = page.viewportSize()!.width
    const flip = page.getByRole("button", { name: "Move the joystick to the left" })
    const box = (await flip.boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    await flip.tap()
    await expect.poll(async () => (await stickCentre(page))[0], SLOW).toBeLessThan(vw / 2)
    await page.reload()
    await expect(page.getByTestId("touch-stick")).toBeVisible({ timeout: 40_000 })
    await settled(page)
    const [x, y] = await stickCentre(page)
    expect(x).toBeLessThan(vw / 2)
    await expect(page.getByRole("button", { name: "Move the joystick to the right" })).toBeVisible()
    const f = fingers(page)
    await f.down(0, [x + 45, y])
    await expect.poll(async () => (await explorer(page)).x, SLOW).toBeGreaterThan(1)
    await f.up(0)
  })
})

for (const side of ["right", "left"] as const)
  test(`low on the ${side}, the stick clears the list and the Open button`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "phones only")
    test.setTimeout(150_000)
    await page.addInitScript((side) => localStorage.setItem("cp-stick-side", side), side)
    await page.goto("/play")
    const stick = page.getByTestId("touch-stick")
    await expect(stick).toBeVisible({ timeout: 40_000 })
    await settled(page)
    // Walk to the About note with the stick, so its Open button shows.
    const [x, y] = await stickCentre(page)
    const f = fingers(page)
    await f.down(0, [x - 35, y - 35])
    const open = page.getByRole("button", { name: "Open About me" })
    await expect(open).toBeVisible(SLOW)
    await f.up(0)
    const base = (await stick.boundingBox())!
    const list = (await page.getByRole("navigation", { name: "Places" }).boundingBox())!
    expect(list.y - (base.y + base.height)).toBeGreaterThanOrEqual(24)
    const button = (await open.boundingBox())!
    const gap = side === "right" ? base.x - (button.x + button.width) : button.x - (base.x + base.width)
    expect(gap).toBeGreaterThanOrEqual(12)
  })

test("held sideways, the stick, the minimap and the flip button don't overlap", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only")
  test.setTimeout(150_000)
  const vp = page.viewportSize()!
  await page.setViewportSize({ width: Math.max(vp.width, vp.height), height: Math.min(vp.width, vp.height) })
  await page.goto("/play")
  const parts = [page.getByTestId("touch-stick"), page.getByTestId("minimap"), page.getByRole("button", { name: /^Move the joystick/ }), page.getByRole("navigation", { name: "Places" })]
  for (const p of parts) await expect(p).toBeVisible({ timeout: 40_000 })
  await settled(page)
  const boxes = await Promise.all(parts.map(async (p) => (await p.boundingBox())!))
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]]
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
      expect(apart, `${i} and ${j} overlap`).toBe(true)
    }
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

/**
 * Fingers on the page. Each lands on whatever is under it and keeps its own id, in one round trip per
 * gesture. Pointer events rather than a browser's own multi-touch, because only Chrome can send that
 * and Safari's engine is the one to get right.
 */
function fingers(page: Page) {
  const send = (events: { type: string; id: number; at: Point }[]) =>
    page.evaluate((events) => {
      for (const { type, id, at } of events) {
        // As on a real phone, a finger's events all go to whatever it landed on, and it lifts where it last was.
        const page = window as unknown as { fingers?: Map<number, { target: Element; at: Point }> }
        const held = (page.fingers ??= new Map())
        const finger = held.get(id) ?? { target: document.elementFromPoint(at[0], at[1]) ?? document.body, at }
        if (type !== "pointerup") finger.at = at
        held.set(id, finger)
        const init = { pointerId: id + 10, pointerType: "touch", isPrimary: id === 0, clientX: finger.at[0], clientY: finger.at[1], bubbles: true, cancelable: true }
        finger.target.dispatchEvent(new PointerEvent(type, init))
        if (type === "pointerup") held.delete(id)
      }
    }, events)
  return {
    /** A drag and then a tap in the same instant, as fast as any hand could be. */
    quickTapAfterDrag: ([from, to]: [Point, Point], tap: Point) =>
      send([
        { type: "pointerdown", id: 0, at: from },
        { type: "pointermove", id: 0, at: to },
        { type: "pointerup", id: 0, at: to },
        { type: "pointerdown", id: 1, at: tap },
        { type: "pointerup", id: 1, at: tap },
      ]),
    down: (id: number, at: Point) => send([{ type: "pointerdown", id, at }]),
    up: (...ids: number[]) => send(ids.map((id) => ({ type: "pointerup", id, at: [0, 0] as Point }))),
    /** Slides every listed finger along together. */
    slide(paths: Record<number, [from: Point, to: Point]>, steps = 10) {
      const ids = Object.keys(paths).map(Number)
      return send(
        Array.from({ length: steps }, (_, i) => (i + 1) / steps).flatMap((k) =>
          ids.map((id) => {
            const [from, to] = paths[id]
            return { type: "pointermove", id, at: [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k] as Point }
          })
        )
      )
    },
  }
}
