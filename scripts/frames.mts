import { mkdirSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import type { Page } from "@playwright/test"
import type {} from "../src/components/world/probe.tsx"
import { launch, serve } from "./serve.mts"

const out = resolve("frames")
mkdirSync(out, { recursive: true })
const { url, stop } = await serve(resolve("."), 3199)
const browser = await launch()
const SIZES = {
  phone: { viewport: { width: 393, height: 720 }, hasTouch: true, isMobile: true },
  desktop: { viewport: { width: 1280, height: 800 } },
  small: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true },
  wide: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
} as const
const errors: string[] = []

async function open(size: keyof typeof SIZES, hour = 12) {
  const context = await browser.newContext(SIZES[size])
  const page = await context.newPage()
  page.on("pageerror", (e) => errors.push(String(e)))
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  await page.clock.setFixedTime(new Date(2026, 11, 30, Math.floor(hour), (hour % 1) * 60))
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


const zoom = async (page: Page, dy: number) => {
  await page.evaluate((dy) => document.querySelector("[data-testid=world-canvas] canvas")!.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, bubbles: true, cancelable: true })), dy)
  await step(page, 1.5)
}
const turn = async (page: Page, yaw: number) => {
  await page.evaluate((yaw) => window.__world!.turnTo(yaw), yaw)
  await step(page, 1)
}
const talk = async (page: Page, name: string, seconds = 4) => {
  await page.waitForTimeout(400)
  await page.getByRole("button", { name: "Talk to " + name }).click()
  await step(page, seconds)
  await page.waitForTimeout(1500)
}
const jobs: [string, () => Promise<void>][] = []
jobs.push(["plates", async () => {
  const page = await open("phone")
  for (const [name, to] of [["pim", [1.1, 6.5]], ["mags", [-7.9, 12.4]], ["otto", [7.9, -4.6]]] as [string, [number, number]][]) {
    await go(page, to)
    await step(page, 0.6)
    await page.waitForTimeout(500)
    await shot(page, `plate-${name}`, true)
  }
  await page.context().close()
}])
for (const [name, job] of jobs)
  try {
    await job()
  } catch (e) {
    console.log("FAILED", name, String(e).slice(0, 600))
  }
await browser.close()
stop()
console.log("errors", errors.length, errors.slice(0, 5).join(" | ").slice(0, 800))
process.exit(0)
