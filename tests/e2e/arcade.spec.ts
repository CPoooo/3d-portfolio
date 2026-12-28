import { gzipSync } from "node:zlib"
import { expect, test, type Locator, type Page } from "@playwright/test"

import { cabinets } from "../../src/arcade/registry"
import { arcade } from "../../src/content/arcade"
import { projects } from "../../src/content/projects"
import { cabinetButton, frame, openArcade } from "./arcade"
import { drawn, openWorld, skipPixels, step, stepUntilOpen } from "./world"

const words = arcade.frame
const TITLE = arcade.games.ticTacToe.title
/** The AI's reply, with room for a slow machine. */
const REPLY = { timeout: 15_000 }
const SMALLEST_TAP = 44

const cabinet = (page: Page, title = TITLE) => cabinetButton(page, title)
const cells = (page: Page) => frame(page).getByRole("button", { name: /^Row \d, column \d/i })
const empty = (page: Page) => frame(page).getByRole("button", { name: /^Row \d, column \d, empty/i })
const said = (page: Page) => frame(page).getByRole("status")
const press = (target: Locator, hasTouch: boolean) => (hasTouch ? target.tap() : target.click())

async function openGame(page: Page) {
  await cabinet(page).click()
  await started(page)
}

/** The board is there a moment before the frame takes its own loading line away, and both are a "status". */
async function started(page: Page) {
  await expect(cells(page)).toHaveCount(9)
  await expect(frame(page).getByText(words.loading)).toHaveCount(0)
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
  await press(frame(page).getByRole("button", { name: words.backToGames }), hasTouch)
  await expect(frame(page)).toHaveCount(0)
  await expect(cabinet(page)).toBeFocused()
})

test("a whole game by keyboard only", async ({ page }) => {
  await openArcade(page)
  await cabinet(page).focus()
  await page.keyboard.press("Enter")
  await started(page)
  // The dialog takes the keyboard a moment after it opens. A Tab before that would start from the page behind.
  await expect(frame(page)).toBeFocused()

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
  await expect(cabinet(page)).toBeFocused()
})

test("Tab never leaves the frame", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  // Chrome lets Tab stop at the chat only while it scrolls, and drops the keyboard when that ends. So let the opening line land first.
  await expect(frame(page).getByRole("log").locator("p:not(.typing)").first()).toHaveText(/\w/)
  await expect(frame(page).getByRole("log").locator(".typing")).toBeHidden()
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
  const arriving: Promise<string>[] = []
  page.on("requestfinished", (request) => {
    // Pages that links lead to are still being fetched when the test ends, and those can't be read any more.
    if (request.resourceType() === "script") arriving.push(request.response().then((r) => r!.text()).catch(() => ""))
  })
  const game = (scripts: string[]) => scripts.filter((s) => s.includes("Biscuit"))
  await openArcade(page)
  await page.waitForLoadState("networkidle")
  const before = await Promise.all(arriving)
  expect(before.length).toBeGreaterThan(0)
  expect(game(before)).toEqual([])

  await openGame(page)
  await expect.poll(async () => game(await Promise.all(arriving)).length).toBe(1)
  // Safari's engine also fetches the pages that links lead to about now, so pick out the arcade's own two files.
  const opened = (await Promise.all(arriving)).slice(before.length).filter((s) => s.includes("Biscuit") || s.includes('"arcade-frame"'))
  expect(opened).toHaveLength(2)
  // Squeezed here and not read off the network, because Safari's engine reports sizes its own way.
  const size = opened.reduce((sum, s) => sum + gzipSync(s).length, 0)
  // The game may weigh 40 KB, and the frame around it comes along the first time.
  expect(size, opened.map((s) => s.slice(0, 80)).join("\n")).toBeLessThanOrEqual(48 * 1024)
})

test("a game that won't load says so, and the way out still works", async ({ page }) => {
  let blocked = true
  await page.route("**/*.js", async (route) => {
    const response = await route.fetch()
    if (blocked && (await response.text()).includes("Biscuit")) return route.abort()
    return route.fulfill({ response })
  })
  await openArcade(page)
  await cabinet(page).click()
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

test("the sound button hands the keyboard straight back to the game", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  await cells(page).nth(4).focus()
  const focused = () => page.evaluate(() => document.activeElement?.shadowRoot?.activeElement?.getAttribute("aria-label") ?? "")
  const before = await focused()
  expect(before).toMatch(/^Row 2, column 2/i)
  const button = frame(page).getByRole("button", { name: words.sound })
  await button.click()
  expect(await focused()).toBe(before)
  await button.focus()
  await page.keyboard.press("Enter")
  await expect(button).toHaveAttribute("aria-pressed", "false")
  expect(await focused()).toBe(before)
})

test("the sound button leads into the game even when it's the first thing pressed", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  await frame(page).getByRole("button", { name: words.sound }).click()
  expect(await page.evaluate(() => !!document.activeElement?.shadowRoot?.activeElement)).toBe(true)
})

test("the command menu stays shut behind a game", async ({ page }) => {
  await openArcade(page)
  await openGame(page)
  await page.keyboard.press("Control+k")
  await page.keyboard.press("Escape")
  await expect(frame(page), "Escape went to the game, so nothing had opened over or under it").toHaveCount(0)
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await page.keyboard.press("Control+k")
  await expect(page.getByRole("dialog")).toHaveCount(1)
})

test("when the cabinet itself won't download, the page says so and carries on", async ({ page }) => {
  await openArcade(page)
  await page.waitForLoadState("networkidle")
  await page.route("**/*.js", (route) => route.abort())
  await cabinet(page).click()
  await expect(page.locator("#arcade").getByRole("alert")).toContainText(words.broken)
  await expect(page.getByRole("heading", { level: 1 })).toBeAttached()
})

test("Undead Horizon opens in the frame, with a way to the full game and no sound button that does nothing", async ({ page }) => {
  // The game lives on another address: this is about our frame, so its page is stood in for.
  await page.route(arcade.games.undeadHorizon.page, (route) => route.fulfill({ contentType: "text/html", body: "<h1>The game</h1>" }))
  await openArcade(page)
  await cabinet(page, arcade.games.undeadHorizon.title).click()
  await expect(page.frameLocator('[data-testid="arcade-game"] iframe').getByRole("heading")).toHaveText("The game")
  await expect(frame(page).getByRole("link", { name: words.fullGame })).toHaveAttribute("href", arcade.games.undeadHorizon.page)
  await expect(frame(page).getByRole("button", { name: words.sound })).toHaveCount(0)
  const cut = await frame(page).getByRole("heading").evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(cut, "the title fits beside the buttons").toBeLessThanOrEqual(0)
  await frame(page).getByRole("button", { name: words.backToGames }).click()
  await expect(frame(page)).toHaveCount(0)
  await expect(page.locator("iframe")).toHaveCount(0)
})

test("a project with a cabinet offers to play it from its own card", async ({ page }) => {
  await openArcade(page)
  const slug = cabinets.find((c) => c.id === "tic-tac-toe")!.project!
  await page.locator(`#project-${slug}`).getByRole("button", { name: arcade.play }).click()
  await started(page)
  // Opened from a project, the arrow goes back to that project, so it doesn't promise the list of games.
  await frame(page).getByRole("button", { name: words.back, exact: true }).click()
  await expect(page.locator(`#project-${slug}`).getByRole("button", { name: arcade.play })).toBeFocused()
  const without = projects.find((p) => !cabinets.some((c) => c.project === p.slug))!
  await expect(page.locator(`#project-${without.slug}`).getByRole("button", { name: arcade.play })).toHaveCount(0)
})

test("on the island: walk to the arcade, play, and come back to where you stood", async ({ page, hasTouch }) => {
  // Five visits through a drawn world: 23 s on GitHub's slowest machine, too close to the usual 30.
  test.setTimeout(60_000)
  await openWorld(page)
  await page.evaluate(() => window.__world!.openPlace("arcade"))
  await stepUntilOpen(page, "arcade")
  const stood = await page.evaluate(() => window.__world!.read().pos)
  for (let i = 0; i < 5; i++) {
    await openGame(page)
    // One real round of play. The other visits only have to leave nothing behind.
    if (i === 0) {
      await press(cells(page).nth(4), hasTouch)
      await expect(empty(page)).toHaveCount(7, REPLY)
    }
    // The game goes first and the card second: one press closes one thing. The arrow and Escape do the same.
    if (i === 0) await press(frame(page).getByRole("button", { name: words.backToGames }), hasTouch)
    else await page.keyboard.press("Escape")
    await expect(frame(page)).toHaveCount(0)
    await expect(page.getByTestId("place-card")).toBeVisible()
    await expect(cabinet(page)).toBeFocused()
  }
  await page.keyboard.press("Escape")
  await expect(page.getByTestId("place-card")).toHaveCount(0)
  await step(page, 0.5)
  expect(await page.evaluate(() => window.__world!.read().pos)).toEqual(stood)
  await expect(page.locator("canvas")).toHaveCount(1)
  await expect.poll(() => page.workers().length).toBe(0)
})

test("the world waits while a game covers it", async ({ page }) => {
  await skipPixels(page)
  await page.goto("/play")
  await expect(page.getByTestId("arrival")).toHaveCount(0, { timeout: 40_000 })
  await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: arcade.place.title }).click()
  await expect(page.getByTestId("place-card")).toBeVisible({ timeout: 40_000 })
  await openGame(page)
  await page.waitForTimeout(500)
  const before = await drawn(page)
  await page.waitForTimeout(1_000)
  expect(await drawn(page)).toBe(before)
  await page.keyboard.press("Escape")
  await expect.poll(() => drawn(page)).toBeGreaterThan(before)
})

test("keeps the game's storage under its own prefix", async ({ page }) => {
  await openArcade(page)
  const before = await page.evaluate(() => Object.keys(localStorage))
  await openGame(page)
  await frame(page).getByRole("radio", { name: "Hard" }).click()
  const keys = (await page.evaluate(() => Object.keys(localStorage))).filter((k) => !before.includes(k))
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
        sideways: Math.max(el.scrollWidth - el.clientWidth, game.scrollWidth - game.clientWidth),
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
