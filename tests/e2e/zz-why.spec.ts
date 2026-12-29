import { expect, test } from "@playwright/test"
import { cabinetButton, frame, openArcade } from "./arcade"

test("why", async ({ page }, info) => {
  test.skip(info.project.name !== "iphone")
  const errors: string[] = []
  page.on("console", (m) => errors.push(`${m.type()}: ${m.text()}`.slice(0, 200)))
  page.on("pageerror", (e) => errors.push(`THROWN ${e.message} ${e.stack}`.slice(0, 600)))
  await page.addInitScript(() => {
    const seen = { asked: 0, ran: 0, cancelled: 0, threw: "", put: 0, hidden: 0, keys: 0, stage: 0 }
    ;(window as any).seen = seen
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => {
      seen.asked++
      return raf((t) => {
        seen.ran++
        try { f(t) } catch (e) { seen.threw = String((e as Error).stack); throw e }
      })
    }
    const stop = window.cancelAnimationFrame.bind(window)
    window.cancelAnimationFrame = (n) => { seen.cancelled++; stop(n) }
    const put = CanvasRenderingContext2D.prototype.putImageData
    CanvasRenderingContext2D.prototype.putImageData = function (...a: any) { seen.put++; return (put as any).apply(this, a) }
    document.addEventListener("visibilitychange", () => seen.hidden++)
    addEventListener("keydown", () => seen.keys++, true)
  })
  await openArcade(page)
  const box = page.getByTestId("arcade-game")
  for (let visit = 0; visit < 2; visit++) {
    await cabinetButton(page, "Paper Sandbox").click()
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="arcade-game"]')?.shadowRoot?.activeElement)).toBe(true)
    const look = () =>
      box.locator("canvas.world").evaluate((c: HTMLCanvasElement) => {
        const p = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data
        const url = c.toDataURL()
        return { url: url.length, hash: url.slice(-400, -300), lit: p.some(Boolean), at: Math.round(performance.now()), seen: { ...(window as any).seen }, vis: document.visibilityState, focus: document.hasFocus() }
      })
    const before = await look()
    await page.keyboard.down("Space")
    const start = Date.now()
    let now = before
    while (Date.now() - start < 4000 && now.url === before.url && now.hash === before.hash) { await page.waitForTimeout(50); now = await look() }
    const took = Date.now() - start
    if (took > 1500) {
      const fresh = await page.evaluate(() => Promise.race([new Promise((r) => requestAnimationFrame(() => r("fires"))), new Promise((r) => setTimeout(() => r("silent"), 2000))]))
      console.log("WHY", JSON.stringify({ visit, took, before, now, fresh, after: await look(), errors }))
      if (took >= 4000) throw new Error("stuck")
    }
    await page.keyboard.up("Space")
    await frame(page).getByRole("button", { name: /sound/i }).click()
    await page.keyboard.press("Escape")
    await expect(frame(page)).toHaveCount(0)
  }
})
