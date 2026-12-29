import { createServer } from "node:http"
import { readFileSync } from "node:fs"
import { launch } from "./serve.mts"
const types: Record<string, string> = { html: "text/html", js: "text/javascript", css: "text/css" }
const csp = "default-src 'none'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src data: blob:; connect-src 'self' data: blob:; worker-src blob:; media-src data: blob:"
createServer((q, r) => {
  const f = q.url === "/" ? "index.html" : q.url!.slice(1).split("?")[0]
  try { const b = readFileSync("folk-page/" + f); r.writeHead(200, { "content-type": types[f.split(".").pop()!], "content-security-policy": csp }); r.end(b) } catch { r.writeHead(404); r.end() }
}).listen(3311)
const browser = await launch()
const print = (name: string, data: string) => { for (let i = 0; i < data.length; i += 6000) console.log(`@@${name}@${data.slice(i, i + 6000)}`) }
const context = await browser.newContext({ viewport: { width: 393, height: 720 }, hasTouch: true, isMobile: true })
const page = await context.newPage()
page.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 400)))
page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && console.log("CONSOLE", m.text().slice(0, 300)))
page.on("requestfailed", (r) => console.log("BLOCKED", r.url().slice(0, 120)))
await page.goto("http://localhost:3311/")
await page.getByTestId("jump-button").waitFor({ timeout: 120_000 })
await page.waitForTimeout(3000)
print("page-start", (await page.screenshot({ type: "jpeg", quality: 75, timeout: 90_000 })).toString("base64"))
await page.evaluate(() => (window as unknown as { __meet(id: string): void }).__meet("mags"))
await page.getByRole("button", { name: "Talk to Mags" }).waitFor({ timeout: 150_000 })
print("page-name", (await page.screenshot({ type: "jpeg", quality: 75, timeout: 90_000 })).toString("base64"))
await page.getByRole("button", { name: "Talk to Mags" }).tap()
await page.getByTestId("talk-bubble").waitFor({ timeout: 60_000 })
await page.waitForTimeout(6000)
print("page-ui", (await page.screenshot({ type: "jpeg", quality: 75, timeout: 90_000 })).toString("base64"))
console.log("PAGE OK", (await page.getByTestId("talk-bubble").innerText()).replace(/\n/g, " / "))
process.exit(0)
