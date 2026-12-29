import { gzipSync } from "node:zlib"
import { expect, test, type Locator, type Page } from "@playwright/test"

import { cabinets } from "../../src/arcade/registry"
import { arcade } from "../../src/content/arcade"
import { cabinetButton, frame, openArcade } from "./arcade"

/**
 * The games written in this repo, each in the real frame. How they play is proven without a browser in
 * tests/unit/games. Here: each opens, starts by keyboard, fits, and leaves nothing behind.
 */

/** Words only that game's code holds, to know its file by. */
const WORDS: Record<string, string> = {
  tide: "Keep them off your sandcastles",
  sand: "Bring it back",
  fishing: "Let go when the ring reaches it",
  cornerfold: "Your ghost is waiting",
  flyer: "Snagged on a pine",
  piano: "The paper remembers it",
  gate: "It never heard you.",
}

/** Starts a game with nothing but the keyboard, and sees that it has begun. */
const start: Record<string, (page: Page, game: Locator) => Promise<void>> = {
  tide: async (page, game) => {
    // Its panels ignore keys for a third of a second, so a late press doesn't pick a card.
    await page.waitForTimeout(500)
    await page.keyboard.press("Enter")
    await expect(game.locator(".bar")).toBeVisible()
  },
  sand: async (page, game) => {
    // The keyboard's hand starts in the open air, a third of the way down. The scene moves by itself, so only sand there counts.
    const sandAtHand = (frames: number) =>
      game.locator("canvas.world").evaluate(async (c: HTMLCanvasElement, frames) => {
        // Read from a copy: Chrome warns about reading the game's own canvas over and over.
        const copy = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!
        const poured = () => {
          copy.clearRect(0, 0, 1, 1)
          copy.drawImage(c, c.width / 2, c.height / 3, 1, 1, 0, 0, 1, 1)
          return copy.getImageData(0, 0, 1, 1).data[3] > 0
        }
        for (let i = 0; i < frames && !poured(); i++) await new Promise(requestAnimationFrame)
        return poured()
      }, frames)
    expect(await sandAtHand(0)).toBe(false)
    await page.keyboard.down("Space")
    expect(await sandAtHand(30)).toBe(true)
    await page.keyboard.up("Space")
  },
  fishing: async (page, game) => {
    await page.keyboard.down("Space")
    await expect(game.locator(".hint")).toHaveText("Let go when the ring reaches it")
    await page.keyboard.up("Space")
  },
  cornerfold: async (page, game) => {
    await page.keyboard.press("Enter")
    await expect(game.locator(".hud")).toBeVisible()
  },
  flyer: async (page, game) => {
    await page.keyboard.press("Space")
    await expect(game.locator(".card")).toBeHidden()
    await expect(game.locator(".far")).not.toHaveText(/^0\D/)
  },
  piano: async (page, game) => {
    await page.keyboard.down("a")
    await expect(game.locator(".bed.lower .key.on")).toHaveCount(1)
    await page.keyboard.up("a")
    await expect(game.locator(".key.on")).toHaveCount(0)
    // The note is on the paper now.
    await expect(game.locator(".play")).toBeEnabled()
  },
  gate: async (page, game) => {
    await page.keyboard.press("Space")
    await page.keyboard.press("End")
    await expect(game.locator(".rail")).toHaveAttribute("aria-valuenow", "5.0")
    await expect(game.locator(".names b").first()).toBeVisible()
  },
}

/**
 * The frame has finished opening and the game is drawing. Without a graphics card, the first picture behind the blur
 * can take more than 5 seconds, so what a game must do soon is counted in its frames and not in seconds.
 */
const settled = (page: Page) =>
  frame(page).evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished))
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  })

const SMALLEST_TAP = 44
const box = (page: Page) => page.getByTestId("arcade-game")
/** The game is on screen and the keyboard is inside it. */
const holdsKeys = (page: Page) =>
  expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="arcade-game"]')?.shadowRoot?.activeElement)).toBe(true)

for (const c of cabinets.filter((c) => c.id in start)) {
  test(`${c.title}: opens, starts by keyboard, and closes with nothing left, twice`, async ({ page }) => {
    const problems: string[] = []
    // Chromium itself warns about its speed when it draws WebGL without a graphics card, as here. That says nothing of the game.
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().includes("GL Driver Message (OpenGL, Performance") && problems.push(m.text()))
    page.on("pageerror", (e) => problems.push(e.message))
    await openArcade(page)
    for (let visit = 0; visit < 2; visit++) {
      await cabinetButton(page, c.title).click()
      await holdsKeys(page)
      await settled(page)
      await start[c.id](page, box(page))
      const sound = frame(page).getByRole("button", { name: arcade.frame.sound })
      if (c.silent) await expect(sound).toHaveCount(0)
      else await sound.click()
      await holdsKeys(page)
      await page.keyboard.press("Escape")
      await expect(frame(page)).toHaveCount(0)
      await expect(cabinetButton(page, c.title)).toBeFocused()
    }
    expect(problems).toEqual([])
  })

  test(`${c.title}: small to download, and only when opened`, async ({ page }) => {
    const arriving: Promise<string>[] = []
    page.on("requestfinished", (r) => {
      if (r.resourceType() === "script") arriving.push(r.response().then((x) => x!.text()).catch(() => ""))
    })
    const mine = async () => (await Promise.all(arriving)).filter((s) => s.includes(WORDS[c.id]))
    await openArcade(page)
    await page.waitForLoadState("networkidle")
    expect(await mine()).toEqual([])
    await cabinetButton(page, c.title).click()
    await expect.poll(async () => (await mine()).length).toBe(1)
    expect(gzipSync((await mine())[0]).length).toBeLessThanOrEqual(40 * 1024)
  })

  for (const [width, height] of [[320, 568], [844, 390]]) {
    test(`${c.title}: fits ${width} x ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openArcade(page)
      await cabinetButton(page, c.title).click()
      await holdsKeys(page)
      await frame(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      const fit = await box(page).evaluate((el) => {
        const own = el.getBoundingClientRect()
        const all = [...el.shadowRoot!.querySelectorAll("*")]
        const buttons = all.filter((e) => e.matches("button") && e.checkVisibility({ visibilityProperty: true })).map((e) => e.getBoundingClientRect())
        return {
          sideways: Math.max(...all.filter((e) => !["visible", "hidden", "clip"].includes(getComputedStyle(e).overflowX)).map((e) => e.scrollWidth - e.clientWidth), 0),
          outside: buttons.filter((b) => b.left < own.left - 1 || b.right > own.right + 1).length,
          smallest: Math.round(Math.min(...buttons.flatMap((b) => [b.width, b.height]))),
        }
      })
      expect(fit).toMatchObject({ sideways: 0, outside: 0 })
      expect(fit.smallest).toBeGreaterThanOrEqual(SMALLEST_TAP)
    })
  }
}

test("every game of this repo is tried here", () => {
  const copied = ["tic-tac-toe", "undead-horizon"]
  expect(cabinets.map((c) => c.id).filter((id) => !copied.includes(id)).sort()).toEqual(Object.keys(start).sort())
})
