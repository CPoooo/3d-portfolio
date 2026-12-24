import { test, type Page } from "@playwright/test"
import { openWorld, skipPixels, step } from "./world"

const race = <T,>(p: Promise<T>, what: string) =>
  Promise.race([p.catch((e) => `${what}: ${String(e).slice(0, 80)}`), new Promise<string>((r) => setTimeout(() => r(`${what}: no answer in 3 s`), 3000))])

/** What still answers in a page that has stopped. */
async function examine(page: Page) {
  console.log("FLAKE script", JSON.stringify(await race(page.evaluate(() => {
    const w = window as unknown as { beats: Record<string, number>; marks: string[] }
    return { now: Math.round(performance.now()), beats: w.beats, seen: document.visibilityState, stage: window.__world?.read().stage ?? "no probe", canvas: !!document.querySelector("[data-testid=world-canvas] canvas"), ready: document.readyState }
  }), "evaluate")))
  console.log("FLAKE one second", JSON.stringify(await race(page.evaluate(() => new Promise((done) => {
    let frames = 0
    const count = () => { frames++; requestAnimationFrame(count) }
    requestAnimationFrame(count)
    setTimeout(() => done({ frames }), 1000)
  })), "timer")))
  const at = Date.now()
  console.log("FLAKE picture", String(await race(page.screenshot({ timeout: 2500 }).then(() => `taken in ${Date.now() - at} ms`), "picture")).slice(0, 200))
  await new Promise((r) => setTimeout(r, 3000))
  console.log("FLAKE later", JSON.stringify(await race(page.evaluate(() => ({ now: Math.round(performance.now()), beats: (window as unknown as { beats: object }).beats })), "evaluate")))
}

test("the world opens and its buttons answer", async ({ page }) => {
  test.setTimeout(45_000)
  await page.addInitScript(() => {
    const beats = { frame: 0, timer: 0 }
    Object.assign(window, { beats })
    const frame = () => { beats.frame = Math.round(performance.now()); requestAnimationFrame(frame) }
    requestAnimationFrame(frame)
    setInterval(() => (beats.timer = Math.round(performance.now())), 100)
  })
  if (process.env.WAY === "undrawn") await skipPixels(page)
  let where = "opening"
  const run = (async () => {
    await openWorld(page)
    where = "clicking"
    await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Undead Horizon", exact: true }).click()
    where = "stepping"
    await step(page, 1)
    return "ok"
  })()
  const result = await Promise.race([run.catch(String), new Promise((r) => setTimeout(() => r("stalled"), 18_000))])
  if (result !== "ok") {
    console.log("FLAKE", where, String(result).slice(0, 200))
    await examine(page)
    throw new Error("stalled")
  }
})
