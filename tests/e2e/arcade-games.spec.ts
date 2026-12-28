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
    const sand = () => game.locator("canvas.world").evaluate((c: HTMLCanvasElement) => c.toDataURL())
    const before = await sand()
    await page.keyboard.down("Space")
    await expect.poll(sand).not.toBe(before)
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
}

/** Throwaway: what the page looked like when something went wrong. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window)
    const f = { asked: 0, given: 0, lastAsked: 0, lastGiven: 0, log: [] as string[] }
    ;(window as never as { __f: typeof f }).__f = f
    window.requestAnimationFrame = (cb) => {
      f.asked++
      f.lastAsked = performance.now()
      return real((t) => (f.given++, (f.lastGiven = performance.now()), cb(t)))
    }
    const note = (s: string) => f.log.push(`${Math.round(performance.now())} ${s}`)
    window.addEventListener("error", (e) => note(e.message))
    for (const t of ["keydown", "keyup", "focusout", "focusin", "blur", "focus", "visibilitychange"]) window.addEventListener(t, (e) => note(`${t} ${(e as KeyboardEvent).key ?? ""}`), true)
  })
})
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return
  const ask = <T,>(p: Promise<T>) => Promise.race([p.catch(String), new Promise((r) => setTimeout(() => r("no answer"), 4000))])
  const read = () => page.evaluate(() => ({ now: performance.now(), hidden: document.hidden, focus: document.hasFocus(), timeline: document.timeline.currentTime, anims: document.getAnimations().map((a) => a.playState).join(), ...(window as never as { __f: object }).__f }))
  const a = await ask(read())
  const own = await ask(page.evaluate(() => Promise.race([new Promise((r) => requestAnimationFrame(() => r("frame"))), new Promise((r) => setTimeout(() => r("none"), 2500))])))
  const shot = await ask(page.screenshot().then(() => "shot"))
  console.log("STALL", info.title, JSON.stringify(a), "own", own, "shot", shot, JSON.stringify(await ask(read())))
})

const SMALLEST_TAP = 44
const box = (page: Page) => page.getByTestId("arcade-game")
/** The game is on screen and the keyboard is inside it. */
const holdsKeys = (page: Page) =>
  expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="arcade-game"]')?.shadowRoot?.activeElement)).toBe(true)

for (const c of cabinets.filter((c) => c.id in start)) {
  test(`${c.title}: opens, starts by keyboard, and closes with nothing left, twice`, async ({ page }) => {
    const problems: string[] = []
    page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()))
    page.on("pageerror", (e) => problems.push(e.message))
    await openArcade(page)
    for (let visit = 0; visit < 2; visit++) {
      await cabinetButton(page, c.title).click()
      await holdsKeys(page)
      await start[c.id](page, box(page))
      const sound = frame(page).getByRole("button", { name: arcade.frame.sound })
      await sound.click()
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
