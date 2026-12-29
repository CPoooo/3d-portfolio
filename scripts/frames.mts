import { mkdirSync } from "node:fs"
import { resolve } from "node:path"
import type { Page } from "@playwright/test"
import type {} from "../src/components/world/probe.tsx"
import { launch, serve } from "./serve.mts"

const out = resolve("frames")
mkdirSync(out, { recursive: true })
const { url, stop } = await serve(resolve("."), 3199)
const browser = await launch()
const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1280, height: 800 } },
} as const
const errors: string[] = []

async function open(size: keyof typeof SIZES, hour = 12) {
  const context = await browser.newContext(SIZES[size])
  const page = await context.newPage()
  page.on("pageerror", (e) => errors.push(String(e)))
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  await page.clock.setFixedTime(new Date(2026, 11, 22, hour))
  await page.addInitScript(() => localStorage.setItem("cp-welcome", "seen"))
  await page.goto(`${url}/play?probe=1`)
  await page.waitForFunction(() => window.__world?.read().stage === "ready")
  await page.evaluate(() => window.__world!.step(4))
  await page.waitForTimeout(800)
  return page
}
/** Into the log, because that is where they can be read from. */
const print = (name: string, data: string) => {
  for (let i = 0; i < data.length; i += 6000) console.log(`@@${name}@${data.slice(i, i + 6000)}`)
}
const step = (page: Page, s: number) => page.evaluate((s) => window.__world!.step(s), s)
async function shot(page: Page, name: string, ui = false) {
  const data = await page.evaluate(() => {
    window.__world!.step(1 / 60, true)
    return document.querySelector<HTMLCanvasElement>("[data-testid=world-canvas] canvas")!.toDataURL("image/jpeg", 0.8)
  })
  print(name, data.split(",")[1])
  if (ui) print(`${name}-ui`, (await page.screenshot({ type: "jpeg", quality: 75 })).toString("base64"))
  console.log(name, JSON.stringify(await page.evaluate(() => ({ ...window.__world!.read(), draws: window.__world!.draws() }))))
}
const go = (page: Page, to: [number, number], seconds = 12) =>
  page.evaluate(([to, seconds]) => {
    const w = window.__world!
    w.walkTo(to as [number, number])
    for (let t = 0; t < (seconds as number); t += 0.1) {
      w.step(0.1)
      if (w.read().speed === 0) break
    }
  }, [to, seconds] as const)
/** Drag the view, in pixels, through real pointer events. */
const drag = (page: Page, dx: number, dy: number) =>
  page.evaluate(([dx, dy]) => {
    const el = document.querySelector("[data-testid=world-canvas] canvas")!
    const send = (type: string, x: number, y: number) =>
      el.dispatchEvent(new PointerEvent(type, { pointerId: 40, pointerType: "touch", clientX: x, clientY: y, bubbles: true, cancelable: true }))
    send("pointerdown", 100, 300)
    for (let i = 1; i <= 10; i++) send("pointermove", 100 + (dx * i) / 10, 300 + (dy * i) / 10)
    send("pointerup", 100 + dx, 300 + dy)
  }, [dx, dy] as const)


const place = (page: Page, id: string) => page.evaluate((id) => window.__world!.openPlace(id), id)
const ui = async (page: Page, name: string) => print(name, (await page.screenshot({ type: "jpeg", quality: 75 })).toString("base64"))
/** One view that fails says so, and the others carry on. */
async function view(name: string, page: Page, run: () => Promise<void>) {
  try {
    await run()
  } catch (e) {
    console.log("FAILED", name, String(e).split("\n")[0])
    await ui(page, `${name}-failed`).catch(() => {})
  }
}
for (const size of ["phone", "desktop"] as const) {
  const page = await open(size)
  await view(`${size}-landing`, page, () => shot(page, `${size}-1landing`, true))
  await view(`${size}-piano`, page, async () => {
    await go(page, [-5.6, -5.4], 12)
    await shot(page, `${size}-2near`, true)
    await place(page, "piano")
    for (let i = 0; i < 40 && !(await page.getByTestId("place-card").count()); i++) await step(page, 0.25)
    await page.waitForTimeout(800)
    await shot(page, `${size}-3card`, true)
    await page.getByTestId("place-card").getByRole("button", { name: /Piano/ }).first().click()
    await page.waitForTimeout(2500)
    await page.keyboard.press("a")
    await page.keyboard.press("d")
    await page.waitForTimeout(500)
    await ui(page, `${size}-4playing`)
    await page.getByRole("button", { name: "Just the piano" }).click()
    await page.waitForTimeout(1500)
    await shot(page, `${size}-5floating`, true)
  })
  await page.context().close()
}
await browser.close()
stop()
console.log("errors", errors.length, errors.slice(0, 10).join(" | "))
process.exit(0)
