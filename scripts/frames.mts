import { resolve } from "node:path"
import { devices, webkit } from "@playwright/test"
import { serve } from "./serve.mts"

/** Six phones open the island at the same moment on one small machine: how long each waits for its controls. */
const names = ["old", "now", "next"]
const urls = await Promise.all(names.map(async (n, i) => (await serve(resolve("b", n), 3300 + i)).url))
type Seen = { engine: number; ready: number; stick: number; frames: number }
const got: Record<string, Seen[]> = { old: [], now: [], next: [] }
async function once(i: number) {
  const browser = await webkit.launch()
  try {
    const page = await (await browser.newContext(devices["iPhone 13"])).newPage()
    await page.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype
      gl.drawElements = gl.drawArrays = gl.drawElementsInstanced = gl.drawArraysInstanced = () => {}
      const seen: Record<string, number> = ((window as unknown as { seen: Record<string, number> }).seen = { frames: 0 })
      const look = () => {
        const stage = document.querySelector("[data-stage]")?.getAttribute("data-stage")
        if (stage && !(stage in seen)) seen[stage] = performance.now()
        if ("ready" in seen && !("stick" in seen)) seen.frames++
        if (!("stick" in seen) && document.querySelector("[data-testid=touch-stick]")) seen.stick = performance.now()
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    await page.goto(urls[i] + "/play")
    await page.waitForFunction(() => "stick" in (window as unknown as { seen: object }).seen, undefined, { timeout: 40000 })
    got[names[i]].push(await page.evaluate(() => (window as unknown as { seen: Seen }).seen))
  } catch (e) {
    console.log("LOST", names[i], String(e).slice(0, 90))
  }
  await browser.close()
}
for (let round = 0; round < 9; round++) await Promise.all([0, 1, 2, 0, 1, 2].map(once))
const at = (a: number[], q: number) => Math.round([...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)])
for (const n of names) {
  const g = got[n].slice(2)
  const line = (w: string, f: (s: Seen) => number) => w + " " + [0.5, 0.9, 1].map((q) => at(g.map(f), q)).join("/")
  console.log("LOAD", n, g.length, line("engine", (s) => s.engine), line("ready", (s) => s.ready), line("ready-to-stick", (s) => s.stick - s.ready), line("stick", (s) => s.stick), line("fps", (s) => (s.frames / (s.stick - s.ready)) * 1000))
}
process.exit(0)
