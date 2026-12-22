import { expect, test, type Page } from "@playwright/test"

/** The one thing to change when the panel opens from the island: walk to the card and press "Try it". */
async function openPanel(page: Page) {
  await page.goto("/")
  await expect(page.getByRole("status")).toContainText("Nothing sent yet")
}

const answer = (page: Page) => page.locator(".answer")
const lit = (page: Page) => page.locator("mark")
const list = (page: Page) => page.locator(".store li")

test("a bad request bounces, and the same one put right lands in the list", async ({ page, hasTouch }) => {
  await openPanel(page)
  const press = (name: string) => {
    const button = page.getByRole("button", { name, exact: true })
    return hasTouch ? button.tap() : button.click()
  }

  await press("An empty title")
  await expect(answer(page)).toContainText("400 Bad Request")
  await expect(answer(page).locator("pre")).toHaveText('{ "error": "Invalid request body" }')
  await expect(lit(page)).toHaveText(".min(1)")
  await expect(answer(page)).toContainText("What the rule saw")
  await expect(list(page)).toHaveCount(2)

  await page.getByLabel("Body").fill('{ "title": "Water the cactus" }')
  await press("Send it")
  await expect(answer(page)).toContainText("201 Created")
  await expect(lit(page)).toHaveCount(0)
  await expect(list(page).last()).toContainText("Water the cactus")
})

test("the whole loop works from the keyboard", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "phones have no Tab key")
  await openPanel(page)
  const spaces = page.getByRole("button", { name: "Only spaces" })
  for (let i = 0; i < 12 && !(await spaces.evaluate((el) => el.matches(":focus"))); i++) await page.keyboard.press("Tab")
  await expect(spaces).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(answer(page)).toContainText("400")

  const body = page.getByLabel("Body")
  for (let i = 0; i < 12 && !(await body.evaluate((el) => el.matches(":focus"))); i++) await page.keyboard.press("Tab")
  await expect(body).toBeFocused()
  await page.keyboard.press("ControlOrMeta+a")
  await page.keyboard.type('{ "title": "Typed by hand" }')
  await page.keyboard.press("Tab")
  await page.keyboard.press("Enter")
  await expect(answer(page)).toContainText("201")
  await expect(list(page).last()).toContainText("Typed by hand")
})

test("every ready-made request gets the answer the project gives", async ({ page }) => {
  await openPanel(page)
  for (const [name, status, rule] of [
    ["A good todo", "201", null],
    ["Only spaces", "400", ".min(1)"],
    ["Nothing to update", "400", /refine/],
    ["Someone else's todo", "404", null],
  ] as const) {
    await page.getByRole("button", { name }).click()
    await expect(answer(page).locator(".status b")).toHaveText(status)
    if (rule) await expect(lit(page)).toHaveText(rule)
    else await expect(lit(page)).toHaveCount(0)
  }
})

test("what a visitor types is only ever text", async ({ page }) => {
  let alerted = false
  page.on("dialog", (d) => {
    alerted = true
    void d.dismiss()
  })
  await openPanel(page)
  await page.getByLabel("Body").fill('{ "title": "<img src=x onerror=alert(1)>" }')
  await page.getByRole("button", { name: "Send it" }).click()
  await expect(list(page).last()).toContainText("<img src=x onerror=alert(1)>")
  expect(await page.locator("#game img").count()).toBe(0)
  expect(alerted).toBe(false)
})

test("curly quotes from a phone keyboard don't break the JSON", async ({ page }) => {
  await openPanel(page)
  await page.getByLabel("Body").fill("{ “title”: “Curly” }")
  await page.getByRole("button", { name: "Send it" }).click()
  await expect(answer(page)).toContainText("201")

  await page.getByLabel("Body").fill('{ "title": "Read “Dune” tonight" }')
  await page.getByRole("button", { name: "Send it" }).click()
  await expect(list(page).last()).toContainText("Read “Dune” tonight")
})

test("the sign follows the method you pick, and the refusal is said as well as lit", async ({ page }) => {
  await openPanel(page)
  await page.getByRole("button", { name: "An empty title" }).click()
  await expect(page.getByRole("status")).toContainText("title: Too small")
  await page.getByRole("radio", { name: "PATCH" }).check()
  await expect(page.locator(".sign[data-up]")).toContainText("UpdateTodoPayload")
  await expect(page.locator(".sign[data-up] mark")).toHaveCount(0)
})

test("the answer starts on the first screen", async ({ page }) => {
  for (const [width, height] of [[390, 844], [1280, 720], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    await openPanel(page)
    for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "A good todo" }).click()
    await expect(answer(page).locator("pre")).toBeInViewport({ ratio: 0.2 })
  }
})

test("nothing scrolls sideways, and every control is big enough to touch", async ({ page }) => {
  for (const width of [320, 390, 1200]) {
    await page.setViewportSize({ width, height: 800 })
    await openPanel(page)
    await page.getByRole("button", { name: "Nothing to update" }).click()
    const panel = page.locator(".panel")
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth), `${width}px`).toBe(0)
    for (const control of await page.locator(".panel button, .route, .id, textarea").all()) {
      const box = (await control.boundingBox())!
      expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44)
      expect(box.x + box.width, `${width}px`).toBeLessThanOrEqual(width)
    }
  }
})

test("with reduced motion nothing moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await openPanel(page)
  await page.getByRole("button", { name: "An empty title" }).click()
  await expect(answer(page)).toBeVisible()
  const running = await page.locator(".panel").evaluate((el) => el.getAnimations({ subtree: true }).length)
  expect(running).toBe(0)
})

test("it closes cleanly and opens again as new", async ({ page }) => {
  const errors: string[] = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  page.on("pageerror", (e) => errors.push(e.message))
  await openPanel(page)
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "A good todo" }).click()
    await expect(list(page)).toHaveCount(3)
    await page.getByRole("button", { name: "Close" }).click()
    await expect(page.locator(".panel")).toHaveCount(0)
    await page.evaluate(() => (window as unknown as { reopen(): void }).reopen())
    await expect(list(page)).toHaveCount(2)
  }
  expect(errors).toEqual([])
})

test("the buttons stay put, whatever was sent", async ({ page }) => {
  for (const width of [320, 360, 375, 390, 430, 1200]) {
    await page.setViewportSize({ width, height: 844 })
    await openPanel(page)
    const button = page.getByRole("button", { name: "Only spaces" })
    const before = await button.boundingBox()
    for (const name of ["Nothing to update", "Someone else's todo", "A good todo"]) {
      await page.getByRole("button", { name }).click()
      expect(await button.boundingBox(), `${name} at ${width}px`).toEqual(before)
    }
  }
})
