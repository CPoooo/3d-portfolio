import { test } from "@playwright/test"
import { openWorld } from "./world"

test("the button holds still", async ({ page }) => {
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 200)))
  await openWorld(page)
  const button = page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Undead Horizon", exact: true })
  try {
    await button.click({ timeout: 8_000 })
  } catch (e) {
    const race = <T,>(p: Promise<T>, what: string) => Promise.race([p, new Promise((r) => setTimeout(() => r(`${what}: no answer in 3 s`), 3000))])
    console.log("FLAKE script", await race(page.evaluate(() => document.visibilityState), "evaluate"))
    console.log("FLAKE frames", await race(page.evaluate(() => new Promise((done) => {
      let n = 0
      const count = () => { n++; requestAnimationFrame(count) }
      requestAnimationFrame(count)
      setTimeout(() => done(n), 1000)
    })), "frames"))
    console.log("FLAKE boxes", JSON.stringify(await race(button.evaluate(async (el) => {
      const seen = []
      for (let i = 0; i < 6; i++) { const b = el.getBoundingClientRect(); seen.push([b.x, b.y, b.width, b.height]); await new Promise((r) => setTimeout(r, 150)) }
      return { seen, animations: document.getAnimations().map((a) => [(a as CSSAnimation).animationName, a.playState, (a.effect as KeyframeEffect).target?.className?.toString().slice(0, 60)]) }
    }), "boxes")))
    throw e
  }
})
