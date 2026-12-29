import { resolve } from "node:path"
import { devices, webkit } from "@playwright/test"
import { serve } from "./serve.mts"

const names = ["old", "live", "next"]
const urls = await Promise.all(names.map(async (n, i) => (await serve(resolve("b", n), 3300 + i)).url))
const got: Record<string, number[][]> = { old: [], live: [], next: [] }
for (let round = 0; round < 12; round++)
  for (const [i, name] of names.entries()) {
    const browser = await webkit.launch()
    try {
      const page = await (await browser.newContext(devices["iPhone 13"])).newPage()
      await page.addInitScript(() => {
        const gl = WebGL2RenderingContext.prototype
        gl.drawElements = gl.drawArrays = gl.drawElementsInstanced = gl.drawArraysInstanced = () => {}
        const seen: Record<string, number> = ((window as unknown as { seen: Record<string, number> }).seen = {})
        const look = () => {
          const stage = document.querySelector("[data-stage]")?.getAttribute("data-stage")
          if (stage && !(stage in seen)) seen[stage] = performance.now()
          if (!("stick" in seen) && document.querySelector("[data-testid=touch-stick]")) seen.stick = performance.now()
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      })
      await page.goto(urls[i] + "/play")
      await page.waitForSelector("[data-testid=touch-stick]", { timeout: 25000 })
      const seen = await page.evaluate(() => (window as unknown as { seen: Record<string, number> }).seen)
      if (round) got[name].push([seen.engine ?? NaN, seen.ready ?? NaN, seen.stick ?? NaN])
      console.log(name, round, JSON.stringify(seen))
    } catch (e) {
      console.log(name, round, String(e).slice(0, 90))
    }
    await browser.close()
  }
const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]
for (const n of names) console.log("MEDIAN", n, ["engine", "ready", "stick"].map((w, i) => w + " " + Math.round(mid(got[n].map((g) => g[i])))).join(", "), "worst stick", Math.round(Math.max(...got[n].map((g) => g[2]))))
process.exit(0)
