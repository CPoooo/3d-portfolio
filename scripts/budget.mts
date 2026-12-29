/**
 * Is the site still light enough? Measures the finished build against budgets.json (spec 25, part C).
 *
 *   npm run build && npm run budget
 *
 * Sizes are script as it goes over the network, in units of 1000 bytes. They
 * and the drawing counts are the same on every machine; times aren't, so there are none.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { Browser } from "@playwright/test"

import { launch, serve } from "./serve.mts"

const root = resolve(import.meta.dirname, "..")
const limits: {
  play: { scriptKB: number; drawCalls: number; triangles: number }
  website: { scriptKB: number; threeJs: boolean }
  biggestChunkKB: number
} = JSON.parse(readFileSync(resolve(root, "budgets.json"), "utf8"))

/** A name three.js keeps through minifying. */
const THREE_JS = /WebGLRenderer/
/** Wider than any phone, so the most of the island is in view. See the conditions in RULES. */
const VIEWPORT = { width: 1440, height: 900 }

const kb = (bytes: number) => Math.round(bytes / 100) / 10

/** Every script a fresh visitor downloads before the page is ready and quiet. */
async function scripts(browser: Browser, address: string) {
  const context = await browser.newContext({ viewport: VIEWPORT })
  const page = await context.newPage()
  // Someone who chose the website, or "/" would send them to the world.
  await page.addInitScript(() => {
    localStorage.setItem("cp-mode", "lame")
    // Only what's downloaded matters here, and drawing it can take this machine a second a frame.
    const gl = WebGL2RenderingContext.prototype
    gl.drawElements = gl.drawArrays = gl.drawElementsInstanced = gl.drawArraysInstanced = () => {}
  })
  await page.goto(address)
  if (address.endsWith("/play")) await page.getByTestId("arrival").waitFor({ state: "detached" })
  await page.waitForLoadState("networkidle")
  const found = await page.evaluate(async () => {
    const files = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((e) => /\.js(\?|$)/.test(e.name))
    return Promise.all(files.map(async (e) => ({ name: e.name, size: e.encodedBodySize, text: await (await fetch(e.name)).text() })))
  })
  await context.close()
  return { files: found.map((f) => `${kb(f.size)} ${f.name.split("/").at(-1)}`), size: found.reduce((sum, f) => sum + f.size, 0), biggest: Math.max(...found.map((f) => f.size)), threeJs: found.some((f) => THREE_JS.test(f.text)) }
}

/** What one frame costs at the landing spot. */
async function frame(browser: Browser, url: string) {
  const page = await browser.newPage({ viewport: VIEWPORT })
  await page.goto(`${url}/play?probe=1`)
  await page.waitForFunction(() => window.__world?.read().stage === "ready")
  // The toys come after the landing, and are part of every frame from then on.
  await page.evaluate(() => window.__world!.step(4))
  await page.waitForFunction(() => {
    window.__world!.step(1 / 60)
    return window.__world!.find("soft-serve")
  })
  const draws = await page.evaluate(() => {
    const world = window.__world!
    // The first frames also build the light around the island, once. The second drawn frame is every frame after.
    world.step(1 / 60, true)
    world.step(1 / 60, true)
    return world.draws()
  })
  await page.close()
  return draws
}

const { url, stop } = await serve(root, 3213)
const browser = await launch()
const [play, website, draws] = await Promise.all([scripts(browser, `${url}/play`), scripts(browser, `${url}/`), frame(browser, url)])
await browser.close()
stop()

const results = [
  { what: "Script for /play, KB", is: kb(play.size), limit: limits.play.scriptKB },
  { what: "Script for the website, KB", is: kb(website.size), limit: limits.website.scriptKB },
  { what: "Biggest chunk, KB", is: kb(Math.max(play.biggest, website.biggest)), limit: limits.biggestChunkKB },
  { what: "three.js on the website, files", is: Number(website.threeJs), limit: Number(limits.website.threeJs) },
  { what: "Draw calls at the landing spot", is: draws.calls, limit: limits.play.drawCalls },
  { what: "Triangles at the landing spot", is: draws.triangles, limit: limits.play.triangles },
]
let over = false
for (const { what, is, limit } of results) {
  if (is > limit) over = true
  console.log(`${is > limit ? "OVER" : "ok  "} ${what.padEnd(32)} ${String(is).padStart(8)}  limit ${limit}`)
}
// Which files, when there are too many of them.
if (website.size > limits.website.scriptKB * 1000) console.log(`     the website's: ${website.files.join(", ")}`)
process.exit(over ? 1 : 0)
