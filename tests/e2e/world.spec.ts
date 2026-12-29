import { expect, test } from "@playwright/test"

import { SHOTS } from "../../src/lib/camera"
import { buildPlaces } from "../../src/lib/world"
import { openWorld, skipPixels, step, stepUntilOpen } from "./world"

/** Spec 25: the world itself, stepped by hand, so every run gives the same answer. */
const places = buildPlaces()

test("without ?probe=1 there is nothing to step", async ({ page }) => {
  await skipPixels(page)
  await page.goto("/play")
  await expect(page.getByTestId("arrival")).toHaveCount(0)
  expect(await page.evaluate(() => "__world" in window)).toBe(false)
})

test("the world really draws: sky, sea, grass and mesa, not one flat colour", async ({ page }) => {
  await openWorld(page)
  const colours = await page.evaluate(() => {
    window.__world!.step(1 / 60, true)
    // Read in the same breath as the draw: the browser clears the canvas once it has shown it.
    const world = document.querySelector<HTMLCanvasElement>("[data-testid=world-canvas] canvas")!
    const small = document.createElement("canvas")
    small.width = small.height = 32
    const ctx = small.getContext("2d")!
    ctx.drawImage(world, 0, 0, 32, 32)
    const { data } = ctx.getImageData(0, 0, 32, 32)
    const seen = new Set<string>()
    for (let i = 0; i < data.length; i += 4) seen.add([data[i], data[i + 1], data[i + 2]].map((c) => c >> 5).join())
    return seen.size
  })
  expect(colours).toBeGreaterThan(20)
})

test("the camera stays its usual distance away through a whole visit", async ({ page }) => {
  await openWorld(page, { land: false })
  const { width, height } = page.viewportSize()!
  const { distance } = SHOTS[width / height < 0.9 ? "portrait" : "landscape"]
  await page.evaluate(() => {
    const seen: number[] = []
    ;(window as unknown as { distances: number[] }).distances = seen
    const probe = window.__world!
    const one = probe.step
    probe.step = (seconds) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) {
        one(1 / 60)
        seen.push(probe.read().camera.distance)
      }
    }
  })
  const seen = () => page.evaluate(() => (window as unknown as { distances: number[] }).distances.splice(0))

  await step(page, 3)
  const opening = await seen()
  expect(opening[0]).toBeGreaterThan(distance * 2)
  expect(opening.at(-1)).toBeCloseTo(distance)
  // Setting off, nearing the place, its card opening, closing it and walking off: never the wide shot again.
  for (const place of places.slice(0, 2)) {
    await page.evaluate((id) => window.__world!.openPlace(id), place.id)
    await stepUntilOpen(page, place.id)
    await step(page, 1)
    await page.getByTestId("place-card").getByRole("button", { name: "Close" }).click()
    await expect(page.getByTestId("place-card")).toBeHidden()
    await step(page, 1)
  }
  const visit = await seen()
  expect(Math.max(...visit)).toBeLessThan(distance * 1.01)
  expect(Math.min(...visit)).toBeGreaterThan(distance * 0.79) // it leans in to 0.8 for a card
})

test("400 walks to random open ground all arrive", async ({ page }) => {
  // Landed in the same breath as the walks, before the page adds place names, whose layout would be most of the work.
  await openWorld(page, { land: false })
  const lost = await page.evaluate(() => {
    const probe = window.__world!
    probe.step(3)
    const obstacles = probe.obstacles()
    // Small and seeded, so a failure is the same failure next time.
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const openGround = (): [number, number] => {
      for (;;) {
        const a = random() * Math.PI * 2
        const r = Math.sqrt(random()) * 21.5
        const at: [number, number] = [Math.sin(a) * r, Math.cos(a) * r]
        if (obstacles.every((o) => Math.hypot(o.position[0] - at[0], o.position[1] - at[1]) >= o.radius + 1)) return at
      }
    }
    const lost: string[] = []
    for (let i = 0; i < 400; i++) {
      const from = probe.read().pos
      const to = openGround()
      probe.walkTo(to)
      for (let t = 0; t < 15; t += 0.25) {
        probe.step(0.25)
        if (probe.read().speed === 0) break
      }
      const { pos } = probe.read()
      if (Math.hypot(pos[0] - to[0], pos[1] - to[1]) > 0.1) lost.push(`${from} to ${to} ended at ${pos}`)
    }
    return lost
  })
  expect(lost).toEqual([])
})

test("in real time: land, walk with the keys, open a card", async ({ page }) => {
  await skipPixels(page)
  await page.goto("/play")
  await expect(page.locator(".world-label").first()).toBeAttached()
  await page.keyboard.down("w")
  await page.keyboard.down("a")
  const open = page.getByRole("button", { name: /^Open About me/ })
  await expect(open).toBeVisible()
  await page.keyboard.up("w")
  await page.keyboard.up("a")
  await page.keyboard.press("Enter")
  await expect(page.getByTestId("place-card").getByRole("heading", { name: places[0].title })).toBeVisible()
})

test("the sea is somewhere to go: wade in, swim out, and come back by a tap", async ({ page }) => {
  await openWorld(page)
  const swim = await page.evaluate(() => {
    const probe = window.__world!
    const go = (to: [number, number]) => {
      probe.walkTo(to)
      for (let t = 0; t < 20; t += 0.25) {
        probe.step(0.25)
        if (probe.read().speed === 0) break
      }
      return probe.read()
    }
    return { out: go([6, 60]), back: go([4, 16]) }
  })
  // Off the beach and afloat, and no further than the pale water, however far out the tap was.
  expect(swim.out.pos[1]).toBeGreaterThan(25.5)
  expect(swim.out.pos[1]).toBeLessThan(29)
  expect(swim.out.wet).toBe(1)
  expect(swim.back.pos[1]).toBeLessThan(17)
  expect(swim.back.wet).toBe(0)
})

test("the beach ball rolls off ahead of whoever walks into it", async ({ page }) => {
  await openWorld(page)
  const [before, after] = await page.evaluate(() => {
    const probe = window.__world!
    const start = probe.read().ball!
    probe.walkTo([start[0] + 1, start[2]])
    probe.step(2)
    return [start, probe.read().ball!]
  })
  expect(after[0]).toBeGreaterThan(before[0] + 1)
})

test("a jump onto the beach ball throws the explorer higher than any jump", async ({ page }) => {
  await openWorld(page)
  await page.evaluate(() => {
    const probe = window.__world!
    const [x, , z] = probe.read().ball!
    probe.walkTo([x - 3.2, z])
    probe.step(3)
  })
  await page.keyboard.down("d")
  await step(page, 0.2)
  await page.keyboard.press("Space")
  let top = 0
  for (let i = 0; i < 12; i++) {
    await step(page, 0.1)
    top = Math.max(top, await page.evaluate(() => window.__world!.read().height))
    if (top > 1) await page.keyboard.up("d")
  }
  expect(top).toBeGreaterThan(2.5)
})
