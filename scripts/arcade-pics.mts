import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { SIZES } from "./look.views.mts"
import { launch, serve } from "./serve.mts"
const out = ".look/arcade"
mkdirSync(out, { recursive: true })
const { url, stop } = await serve(process.cwd(), 3215)
const browser = await launch()
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const jpg = { type: "jpeg", quality: 62 } as const
for (const [name, w, h] of [["390", 390, 844], ["320", 320, 568]] as const) {
  const page = await (await browser.newContext({ ...SIZES.phone, viewport: { width: w, height: h }, deviceScaleFactor: 1.5 })).newPage()
  await page.goto(`${url}/play?probe=1`)
  await page.waitForFunction(() => window.__world?.read().stage === "ready")
  await page.getByTestId("arrival").waitFor({ state: "detached" })
  await page.evaluate(() => { const w = window.__world!; w.step(4); w.openPlace("arcade"); for (let t = 0; t < 15 && w.read().open !== "arcade"; t += 0.1) w.step(0.1); w.step(1, true) })
  await wait(900)
  await page.screenshot({ path: `${out}/card-${name}.jpg`, ...jpg })
}
for (const [name, w, h] of [["390", 390, 844], ["844", 844, 390], ["desk", 1200, 800]] as const) {
  const page = await (await browser.newContext({ ...(name === "desk" ? {} : SIZES.phone), viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage()
  await page.addInitScript(() => localStorage.setItem("cp-mode", "lame"))
  await page.goto(url); await wait(1500)
  await page.locator("#arcade").scrollIntoViewIfNeeded(); await wait(500)
  if (name !== "844") await page.locator("#arcade").screenshot({ path: `${out}/web-${name}.jpg`, ...jpg })
  for (const [id, title] of [["tide", "Hold the Tide"], ["sand", "Paper Sandbox"], ["fish", "Paper Bay"], ["kart", "Cornerfold"]]) {
    await page.locator("#arcade").getByRole("button", { name: `Play it: ${title}`, exact: true }).click()
    await wait(1800)
    await page.screenshot({ path: `${out}/${id}-${name}-1.jpg`, ...jpg })
    if (id === "sand" || id === "fish") { await page.keyboard.down("Space"); await wait(id === "sand" ? 2500 : 900); await page.keyboard.up("Space") } else { await page.keyboard.press("Enter") }
    await wait(id === "sand" ? 500 : 5500)
    await page.screenshot({ path: `${out}/${id}-${name}-2.jpg`, ...jpg })
    await page.keyboard.press("Escape"); await wait(400)
  }
}
await browser.close(); stop()
const lines: string[] = []
for (const f of readdirSync(out)) {
  const data = readFileSync(`${out}/${f}`).toString("base64")
  for (let i = 0; i * 4000 < data.length; i++) lines.push(`PIC ${f} ${i} ${data.slice(i * 4000, i * 4000 + 4000)}`)
}
writeFileSync("/tmp/pics.txt", lines.join("\n"))
process.exit(0)
