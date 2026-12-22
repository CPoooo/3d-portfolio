import { expect, test, type Locator, type Page } from "@playwright/test"

import { cabinets } from "../../src/arcade/registry"
import { arcade } from "../../src/content/arcade"

const words = arcade.frame
const TITLE = arcade.games.ticTacToe.title
/** The AI's reply, with room for a slow machine. */
const REPLY = { timeout: 15_000 }
const SMALLEST_TAP = 44

const frame = (page: Page) => page.getByTestId("arcade-frame")
const cells = (page: Page) => frame(page).getByRole("button", { name: /^Row \d, column \d/i })
const empty = (page: Page) => frame(page).getByRole("button", { name: /^Row \d, column \d, empty/i })
const said = (page: Page) => frame(page).getByRole("status")
const press = (target: Locator, hasTouch: boolean) => (hasTouch ? target.tap() : target.click())

async function openArcade(page: Page) {
  await page.goto("/")
  await page.getByRole("button", { name: "Open the arcade" }).click()
}

async function openGame(page: Page) {
  await page.getByRole("button", { name: TITLE }).click()
  await expect(cells(page)).toHaveCount(9)
}

/** Waits for your turn or the end. True while there is a move to make. */
async function myTurn(page: Page) {
  await expect(said(page)).toHaveText(/Your move|You won|You lost|draw/i, REPLY)
  return /Your move/i.test((await said(page).textContent()) ?? "")
}

test("a whole game by touch or mouse, and back to where you were", async ({ page, hasTouch }) => {
  await openArcade(page)
  await openGame(page)
  while (await myTurn(page)) {
    const left = await empty(page).count()
    await press(empty(page).first(), hasTouch)
    await expect.poll(() => empty(page).count()).toBeLessThan(left)
  }
  await press(frame(page).getByRole("button", { name: words.close }), hasTouch)
  await expect(frame(page)).toHaveCount(0)
  await expect(page.getByTestId("card")).toBeVisible()
  await expect(page.getByRole("button", { name: TITLE })).toBeFocused()
})

test("a whole game by keyboard only", async ({ page }) => {
  await openArcade(page)
  await page.getByRole("button", { name: TITLE }).focus()
  await page.keyboard.press("Enter")
  await expect(cells(page)).toHaveCount(9)

  const focused = () => page.evaluate(() => document.activeElement?.shadowRoot?.activeElement?.getAttribute("aria-label") ?? "")
  for (let i = 0; i < 12 && !/^Row/i.test(await focused()); i++) await page.keyboard.press("Tab")
  expect(await focused()).toMatch(/^Row 1, column 1/i)

  // Walks the board in a snake and takes every empty square it meets.
  const path = ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowDown", "ArrowRight", "ArrowRight"]
  for (const step of [...path, null]) {
    if (!(await myTurn(page))) break
    if (/empty/i.test(await focused())) {
      await page.keyboard.press("Enter")
      if (!(await myTurn(page))) break
    }
    if (step) await page.keyboard.press(step)
  }
  await expect(said(page)).toHaveText(/You won|You lost|draw/i)

  await page.keyboard.press("Escape")
  await expect(frame(page)).toHaveCount(0)
  await expect(page.getByTestId("card"), "Escape closes one thing at a time").toBeVisible()
  await expect(page.getByRole("button", { name: TITLE })).toBeFocused()
})

test("Tab never leaves the frame", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab")
    // The dialog brings focus back round on the next drawn frame, which is faster than any hand.
    const inside = await page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return !!document.activeElement?.closest('[data-testid="arcade-frame"]')
    })
    expect(inside, `after ${i + 1} tabs`).toBe(true)
  }
})

test("a game may keep Escape for a panel of its own", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  await page.getByTestId("arcade-game").evaluate((el) => {
    el.shadowRoot!.querySelector(".game")!.addEventListener("keydown", (e) => e.stopPropagation(), { once: true })
  })
  await cells(page).first().focus()
  await page.keyboard.press("Escape")
  await expect(frame(page)).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(frame(page)).toHaveCount(0)
})

test("tells the game to keep still for visitors who asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openArcade(page)
  await openGame(page)
  await expect(page.getByTestId("arcade-game").locator(".game")).toHaveClass(/still/)
})

test("opening and closing five times leaves nothing behind", async ({ page }) => {
  const problems: string[] = []
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()))
  page.on("pageerror", (e) => problems.push(e.message))
  await openArcade(page)
  for (let i = 0; i < 5; i++) {
    await openGame(page)
    await cells(page).nth(4).click()
    await expect.poll(() => page.workers().length).toBeGreaterThan(0)
    await page.keyboard.press("Escape")
    await expect(frame(page)).toHaveCount(0)
    await expect.poll(() => page.workers().length).toBe(0)
  }
  expect(problems).toEqual([])
})

test("nothing of the game downloads before its cabinet opens, and it stays small", async ({ page }) => {
  const scripts: { url: string; size: number; game: boolean }[] = []
  page.on("requestfinished", async (request) => {
    if (request.resourceType() !== "script") return
    const [body, sizes] = await Promise.all([request.response().then((r) => r!.text()), request.sizes()])
    scripts.push({ url: request.url(), size: sizes.responseBodySize, game: body.includes("Biscuit") })
  })
  await openArcade(page)
  await page.waitForLoadState("networkidle")
  expect(scripts.filter((s) => s.game)).toEqual([])
  const before = scripts.length

  await openGame(page)
  await expect.poll(() => scripts.filter((s) => s.game).length).toBe(1)
  const size = scripts.slice(before).reduce((sum, s) => sum + s.size, 0)
  expect(size).toBeGreaterThan(0)
  expect(size).toBeLessThanOrEqual(40 * 1024)
})

test("a game that won't load says so, and the way out still works", async ({ page }) => {
  let blocked = true
  await page.route("**/*.js", async (route) => {
    const response = await route.fetch()
    if (blocked && (await response.text()).includes("Biscuit")) return route.abort()
    return route.fulfill({ response })
  })
  await openArcade(page)
  await page.getByRole("button", { name: TITLE }).click()
  await expect(frame(page).getByRole("alert")).toContainText(words.broken)
  const link = frame(page).getByRole("link", { name: words.brokenLink })
  await expect(link).toHaveAttribute("href", arcade.games.ticTacToe.page)
  await expect(frame(page).getByRole("button", { name: words.sound }), "nothing left to hear").toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(frame(page)).toHaveCount(0)

  // Back online: the same cabinet works without reloading the page.
  blocked = false
  await openGame(page)
})

test("a hidden tab stops the game, and coming back carries on", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  const show = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, value: h })
      document.dispatchEvent(new Event("visibilitychange"))
    }, hidden)
  await cells(page).nth(4).click()
  await show(true)
  await page.waitForTimeout(1_500)
  await expect(empty(page)).toHaveCount(8)
  await show(false)
  await expect(empty(page)).toHaveCount(7, REPLY)
})

test("is silent until the sound button is pressed", async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.AudioContext
    Object.assign(window, { made: 0 })
    window.AudioContext = class extends Real {
      constructor() {
        super()
        ;(window as unknown as { made: number }).made++
      }
    }
  })
  const made = () => page.evaluate(() => (window as unknown as { made: number }).made)
  await openArcade(page)
  await openGame(page)
  const button = frame(page).getByRole("button", { name: words.sound })
  await expect(button).toHaveAttribute("aria-pressed", "false")
  await cells(page).nth(4).click()
  await expect(empty(page)).toHaveCount(7, REPLY)
  expect(await made()).toBe(0)
  await button.click()
  await expect(button).toHaveAttribute("aria-pressed", "true")
  await empty(page).first().click()
  await expect.poll(made).toBe(1)
})

test("keeps the game's storage under its own prefix", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  await frame(page).getByRole("radio", { name: "Hard" }).click()
  const keys = await page.evaluate(() => Object.keys(localStorage))
  expect(keys.length).toBeGreaterThan(0)
  for (const key of keys) expect(key).toMatch(new RegExp(`^cp-arcade:(${cabinets.map((c) => c.id).join("|")}):`))
})

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1440, 900]]) {
  test(`fits ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openArcade(page)
    await openGame(page)
    // The frame grows into place as it opens.
    await frame(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const fit = await frame(page).evaluate((el) => {
      const box = el.getBoundingClientRect()
      const host = el.querySelector('[data-testid="arcade-game"]')!
      const game = host.shadowRoot!.querySelector(".game")!
      const board = host.shadowRoot!.querySelector(".board")!.getBoundingClientRect()
      const buttons = [...el.querySelectorAll("header button")].map((b) => b.getBoundingClientRect())
      return {
        inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
        sideways: Math.max(document.documentElement.scrollWidth - innerWidth, game.scrollWidth - game.clientWidth),
        filled: Math.abs(game.getBoundingClientRect().height - host.getBoundingClientRect().height),
        board: board.top >= box.top && board.bottom <= box.bottom,
        smallest: Math.min(...buttons.flatMap((b) => [b.width, b.height])),
      }
    })
    expect(fit).toMatchObject({ inside: true, filled: 0, board: true })
    expect(fit.sideways).toBeLessThanOrEqual(0)
    expect(fit.smallest).toBeGreaterThanOrEqual(SMALLEST_TAP)
  })
}
