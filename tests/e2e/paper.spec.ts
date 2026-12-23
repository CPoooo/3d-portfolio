import { expect, test, type Page } from "@playwright/test"

import { projects } from "../../src/content/projects"
import { site } from "../../src/content/site"
import { buildPlaces, placeName } from "../../src/lib/world"

/** Spec 31: the website is the same island, cut from paper. */

const places = buildPlaces()
const pages = ["/", "/projects", ...projects.map((p) => `/projects/${p.slug}`)]

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cp-mode", "lame"))
})

/** The part of the page a place's piece leads to is at the top of the screen, under the header. */
async function expectAt(page: Page, id: string) {
  await expect.poll(() => page.locator(`#${id}`).evaluate((el) => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop)))).toBeLessThan(4)
}

/**
 * Press the middle of a piece, as a finger or mouse does. Not `locator.click()`: it asks Chrome which element is
 * on top through `elementsFromPoint`, which ignores depth in a 3D scene and names the piece behind.
 */
async function press(page: Page, id: string) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const box = (await page.locator(`a[data-piece="${id}"]`).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
}

for (const [width, height] of [[390, 844], [390, 664], [1440, 900]]) {
  test(`who this is and the Resume button are on the first screen at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto("/")
    const about = page.locator("#about")
    for (const part of [about.getByRole("heading", { name: site.name }), about.getByText(site.role), about.getByText(site.subline), about.getByRole("link", { name: "Resume (PDF)" })])
      await expect(part).toBeInViewport({ ratio: 1 })
    // Not `toBeInViewport()`: Safari's engine reports 0 for anything standing in a 3D scene. So press-test it instead.
    await expect
      .poll(() =>
        page.locator('a[data-piece="resume"]').evaluate((piece) => {
          const { x, y, width, height } = piece.getBoundingClientRect()
          return document.elementFromPoint(x + width / 2, y + height / 2)?.closest("a") === piece
        })
      )
      .toBe(true)
  })
}

test("every place is a piece you can press, and none of them hides behind the words", async ({ page }) => {
  await page.goto("/")
  const links = page.getByRole("navigation", { name: "The island" }).getByRole("link")
  await expect(links).toHaveCount(places.length)
  const button = (await page.locator("#about").getByRole("link", { name: "Resume (PDF)" }).boundingBox())!
  for (const p of places) {
    const box = (await links.and(page.getByRole("link", { name: placeName(p), exact: true })).boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
    const clear = box.y >= button.y + button.height || box.x >= button.x + button.width
    expect(clear, p.id).toBe(true)
  }
})

/** Resolves when a piece starts its turn. */
const turning = (page: Page) =>
  page.evaluate(() => new Promise((done) => addEventListener("animationstart", (e) => e.animationName === "paper-turn" && done(true))))

test("pressing the printer turns it, and takes you to the resume, every time", async ({ page }) => {
  await page.goto("/")
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
    const turned = turning(page)
    await press(page, "resume")
    expect(await turned).toBe(true)
    await expect(page).toHaveURL(/#experience$/)
    await expectAt(page, "experience")
  }
})

test("back returns to the page a piece was pressed on", async ({ page }) => {
  await page.goto("/")
  const [p] = projects
  await press(page, `project-${p.slug}`)
  await expectAt(page, `project-${p.slug}`)
  await page.locator(`#project-${p.slug}`).getByRole("link", { name: "Write-up" }).click()
  await expect(page).toHaveURL(new RegExp(`/projects/${p.slug}$`))
  await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole("heading", { level: 1, name: site.name })).toBeAttached()
})

test("at 320 px wide, each piece still has 44 px of its own to press", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto("/")
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const widths = await page.locator("a[data-piece]").evaluateAll((pieces) =>
    pieces.map((piece) => {
      const box = piece.getBoundingClientRect()
      let best = 0
      for (let y = box.top + 1; y < box.bottom; y += 2) {
        let run = 0
        for (let x = box.left - 2; x < box.right + 2; x++) {
          run = document.elementFromPoint(x, y)?.closest("a") === piece ? run + 1 : 0
          best = Math.max(best, run)
        }
      }
      return best
    })
  )
  for (const w of widths) expect(w).toBeGreaterThanOrEqual(44)
})

test("a piece can be pressed at every moment of its turn, also when it's edge-on", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const missed = await page.locator('a[data-piece="resume"]').evaluate((piece) => {
    ;(piece as HTMLElement).dataset.turning = "true"
    const [turn] = piece.getAnimations({ subtree: true })
    turn.pause()
    const { x, y, width, height } = piece.getBoundingClientRect()
    return Array.from({ length: 52 }, (_, i) => i * 10).filter((ms) => {
      turn.currentTime = ms
      return document.elementFromPoint(x + width / 2, y + height / 2)?.closest("a") !== piece
    })
  })
  expect(missed).toEqual([])
})

test("focusing a piece never slides the island sideways", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => document.querySelectorAll<HTMLElement>("a[data-piece]").forEach((a) => a.focus()))
  expect(await page.evaluate(() => [...document.querySelectorAll("#about, #about *")].filter((el) => el.scrollLeft || el.scrollTop).length)).toBe(0)
})

test("a keyboard meets the name's buttons before the island", async ({ page }) => {
  await page.goto("/")
  const order = await page.locator("#about a").evaluateAll((links) => links.map((a) => (a as HTMLElement).dataset.piece ?? "words"))
  expect(order.lastIndexOf("words")).toBeLessThan(order.findIndex((o) => o !== "words"))
})

test("the same by keyboard, for a project", async ({ page }) => {
  await page.goto("/")
  const id = `project-${projects[1].slug}`
  await page.locator(`a[data-piece="${id}"]`).focus()
  await page.keyboard.press("Enter")
  await expect(page).toHaveURL(new RegExp(`#${id}$`))
  await expectAt(page, id)
})

test("nothing on the island moves with the scroll", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const where = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".paper-stand")].map((el) => {
        const r = el.getBoundingClientRect()
        return [r.left, r.top + scrollY, r.width, r.height].map((n) => Math.round(n))
      })
    )
  const before = await where()
  for (const share of [0.1, 0.4, 1]) {
    await page.evaluate((s) => scrollTo({ top: document.body.scrollHeight * s, behavior: "instant" }), share)
    expect(await where()).toEqual(before)
  }
})

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" })
  /** Moving parts of the island. The rest of the page may still fade a colour. */
  const moving = (page: Page) => page.evaluate(() => document.querySelector(".paper")!.getAnimations({ subtree: true }).length)

  test("the scene is still, and a piece goes straight to its section", async ({ page }) => {
    await page.goto("/")
    expect(await moving(page)).toBe(0)
    await page.mouse.move(700, 600)
    expect(await page.evaluate(() => document.querySelector<HTMLElement>(".paper")!.style.length)).toBe(0)
    await press(page, "contact")
    await expect(page).toHaveURL(/#contact$/)
    expect(await moving(page)).toBe(0)
  })
})

test.describe("with script off", () => {
  test.use({ javaScriptEnabled: false })
  test("the page is complete, and the island is there", async ({ page }) => {
    await page.goto("/")
    await expect(page.locator('a[data-piece="resume"] svg')).toBeVisible()
    for (const p of site.about) await expect(page.getByText(p)).toBeVisible()
    for (const p of projects) await expect(page.getByRole("heading", { name: p.title })).toBeVisible()
    await press(page, "resume")
    await expect(page).toHaveURL(/#experience$/)
  })
})

test.describe("what gets downloaded", () => {
  /** Every script a page asks for in its first moments, with its text. */
  async function scripts(page: Page, path: string) {
    const found: Promise<string>[] = []
    page.on("response", (r) => {
      if (r.request().resourceType() === "script") found.push(r.text().catch(() => ""))
    })
    await page.goto(path)
    await page.waitForLoadState("networkidle")
    return (await Promise.all(found)).join("\n")
  }

  test("no page of the website loads the 3D engine", async ({ page }) => {
    for (const path of pages) expect((await scripts(page, path)).includes("WebGLRenderer"), path).toBe(false)
  })

  test("the website stays under 280 KB of script", async ({ page }) => {
    const sizes: Promise<number>[] = []
    page.on("requestfinished", (r) => {
      if (r.resourceType() === "script") sizes.push(r.sizes().then((s) => s.responseBodySize))
    })
    await page.goto("/")
    await page.waitForLoadState("networkidle")
    expect((await Promise.all(sizes)).reduce((a, b) => a + b, 0) / 1024).toBeLessThan(280)
  })

  test("the world doesn't load the website", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    const text = await scripts(page, "/play")
    for (const mark of ["open-command-menu", "cmdk-", "data-piece"]) expect(text.includes(mark), mark).toBe(false)
  })
})

test("every page of the website has a picture and its own address when it is shared", async ({ request }) => {
  for (const path of pages) {
    const html = await (await request.get(path)).text()
    expect(html, path).toMatch(/property="og:image" content="https:/)
    expect(html, path).toContain(`property="og:url" content="${site.url}${path === "/" ? "" : path}"`)
  }
})

test("going to the world and back keeps the page alive", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await page.evaluate(() => Object.assign(window, { alive: true }))
  await page.getByRole("link", { name: /^Play:/ }).click()
  await expect(page).toHaveURL(/\/play$/)
  await page.getByRole("link", { name: /website mode/i }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => "alive" in window)).toBe(true)
})
