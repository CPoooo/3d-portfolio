/**
 * The experiment for spec 21, part C: can the live game be played inside a frame on this site?
 * It plays the real thing at its real address, so it depends on the network. It is an experiment
 * to run once and read, not a check for every push. Row 8a deletes it.
 *
 * Results are printed as lines that start with "UH ", pictures as "UHPIC name base64".
 */
import { readFileSync } from "node:fs"

import { expect, test, type Frame, type Page } from "@playwright/test"
import ts from "typescript"

import { SANDBOX } from "../../src/arcade-undead/undead-horizon"
import { projects } from "../../src/content/projects"

const game = projects.find((p) => p.slug === "undead-horizon")!
const gameUrl = game.links.live!

/** The adapter itself, as a browser module, so what is tested is what would ship. */
const adapter = ts.transpileModule(readFileSync("src/arcade-undead/undead-horizon.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText

const say = (project: string, what: string, value: unknown) =>
  console.log(`UH ${project} | ${what} | ${typeof value === "string" ? value : JSON.stringify(value)}`)

async function picture(page: Page, name: string) {
  await page.waitForTimeout(700) // The game's screens fade in.
  const jpeg = await page.screenshot({ type: "jpeg", quality: 45, scale: "css" })
  console.log(`UHPIC ${name} ${jpeg.toString("base64")}`)
}

test.describe.configure({ retries: 0 })
test.setTimeout(600_000) // The island draws about a frame a second here.

test.beforeEach(async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  // A test never reaches the game's accounts or its leaderboard.
  await page.route(/neon\.tech|neonauth|neon\.build|metered/, (route) => route.abort())
  // Runs in every frame, the game's included: remember the sound engines and the words drawn on the canvas.
  await page.addInitScript(() => {
    const w = window as unknown as { __audio: AudioContext[]; __words: string[] }
    w.__audio = []
    w.__words = []
    const Real = window.AudioContext
    if (Real)
      window.AudioContext = class extends Real {
        constructor(options?: AudioContextOptions) {
          super(options)
          w.__audio.push(this)
        }
      }
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args: Parameters<typeof draw>) {
      w.__words.push(args[0])
      if (w.__words.length > 400) w.__words.splice(0, 200)
      return draw.apply(this, args)
    }
  })
})

/** Puts the arcade's box over the page: a 56 px bar with a close button, the game under it. */
async function addArcade(page: Page) {
  await page.addScriptTag({ type: "module", content: `${adapter}\nwindow.__undead = undeadHorizon` })
  await page.waitForFunction(() => "__undead" in window)
  await page.evaluate(
    ([url, title]) => {
      type W = { __undead(u: string, t: string): { mount(el: HTMLElement): { destroy(): void } }; __open(): void; __keys: string[] }
      const w = window as unknown as W
      w.__keys = []
      window.addEventListener("keydown", (e) => w.__keys.push(e.key))
      w.__open = () => {
        const box = document.createElement("div")
        box.id = "arcade"
        box.style.cssText = "position:fixed;inset:0;z-index:99999;display:grid;grid-template-rows:56px 1fr;background:#fff"
        box.innerHTML = '<div><button id="arcade-close" style="width:56px;height:56px">Close</button></div><div id="arcade-game" style="min-height:0"></div>'
        document.body.append(box)
        const handle = w.__undead(url, title).mount(box.querySelector<HTMLElement>("#arcade-game")!)
        box.querySelector<HTMLElement>("#arcade-close")!.onclick = () => {
          handle.destroy()
          box.remove()
        }
      }
    },
    [gameUrl, game.title],
  )
}

async function openGame(page: Page): Promise<Frame> {
  await page.evaluate(() => (window as unknown as { __open(): void }).__open())
  await expect.poll(() => page.frames().some((f) => f.url().startsWith(gameUrl)), { timeout: 30_000 }).toBe(true)
  const frame = page.frames().find((f) => f.url().startsWith(gameUrl))!
  await frame.waitForFunction(() => document.getElementById("loader")?.classList.contains("hide"), null, { timeout: 60_000 })
  return frame
}

type GameWindow = { UHUI: { state(): string }; __audio: AudioContext[]; __words: string[] }
const state = (frame: Frame) => frame.evaluate(() => (window as unknown as GameWindow).UHUI.state())
const sound = (frame: Frame) => frame.evaluate(() => (window as unknown as GameWindow).__audio.map((a) => a.state))
const words = (frame: Frame) => frame.evaluate(() => [...new Set((window as unknown as GameWindow).__words)].filter((w) => /tutorial|from start|wave/i.test(w)))

/** A finger that goes down, drags and lifts. Real browser touches in Chromium, made-up events in Safari's engine. */
async function drag(page: Page, frame: Frame, from: [number, number], to: [number, number], ms: number, engine: string) {
  const box = (await page.locator("#arcade iframe").boundingBox())!
  if (engine === "chromium") {
    const cdp = await page.context().newCDPSession(page)
    const at = (p: [number, number]) => [{ x: box.x + p[0], y: box.y + p[1] }]
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) })
    for (let i = 1; i <= 6; i++)
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at([from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6]) })
    await page.waitForTimeout(ms)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
    await cdp.detach()
    return "real touches"
  }
  return frame.evaluate(
    async ([a, b, hold]) => {
      const canvas = document.getElementById("game")!
      const fire = (type: string, [x, y]: number[]) => {
        // Safari won't let a page build a Touch, so hand the game an event with the three fields it reads.
        const touch = { identifier: 7, clientX: x, clientY: y }
        canvas.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { changedTouches: { length: 1, item: () => touch } }))
      }
      fire("touchstart", a as number[])
      fire("touchmove", b as number[])
      await new Promise((r) => setTimeout(r, hold as number))
      fire("touchend", b as number[])
      return "made-up touch events"
    },
    [from, to, ms] as const,
  )
}

test("one full run inside the frame", async ({ page, isMobile, browserName }, info) => {
  const p = info.project.name
  const errors: string[] = []
  let bytes = 0
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("requestfinished", async (r) => {
    if (r.url().startsWith(gameUrl)) bytes += (await r.sizes().catch(() => null))?.responseBodySize ?? 0
  })
  await page.route("**/arcade-test", (r) => r.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body>' }))
  await page.goto("/arcade-test")
  const ours = () => page.evaluate(() => Object.keys(localStorage))
  await addArcade(page)

  const frame = await openGame(page)
  say(p, "loaded in the frame", { sandbox: SANDBOX, bytes, inner: await frame.evaluate(() => [innerWidth, innerHeight]) })
  say(p, "sound before a tap", await sound(frame))
  await picture(page, `${p}-1-lobby`)

  const press = async (selector: string) => {
    const target = frame.locator(selector)
    await target.scrollIntoViewIfNeeded()
    if (isMobile) await target.tap()
    else await target.click()
  }
  const sideways = await frame.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  say(p, "sideways scroll in the lobby, px", sideways)

  // One Hit makes sure the run ends by itself in a short time.
  await press('[data-mut="onehit"]')
  await press("#play")
  await expect.poll(() => state(frame), { timeout: 20_000 }).toBe("playing")
  await page.waitForTimeout(800)
  say(p, "sound after a tap", await sound(frame))
  say(p, "words at the start", await words(frame))

  await picture(page, `${p}-1b-start`)
  if (isMobile) {
    say(p, "joystick", await drag(page, frame, [100, 600], [165, 600], 2500, browserName))
    await picture(page, `${p}-2-walked`)
    const walked = await words(frame)
    say(p, "words after the joystick", walked)
    if (await frame.locator("#t-dash").isVisible()) await frame.locator("#t-dash").tap()
    else await drag(page, frame, [300, 400], [300, 400], 50, browserName)
  } else {
    await page.locator("#arcade iframe").click({ position: { x: 700, y: 300 } })
    await page.keyboard.down("d")
    await page.waitForTimeout(2500)
    await page.keyboard.up("d")
    await picture(page, `${p}-2-walked`)
    say(p, "words after D", await words(frame))
    await page.keyboard.press("Space")
  }
  await page.waitForTimeout(700)
  say(p, "words after the dash", await words(frame))
  await picture(page, `${p}-3-dashed`)

  // Stand still until the zombies win. Level-ups freeze the game until a card is picked.
  const died = Date.now()
  while ((await state(frame)) !== "gameover" && Date.now() - died < 150_000) {
    if (await frame.evaluate(() => document.body.classList.contains("levelup"))) {
      if (isMobile) await drag(page, frame, [195, 600], [195, 600], 50, browserName)
      else await page.keyboard.press("1")
    }
    await page.waitForTimeout(500)
  }
  say(p, "end of the run", { state: await state(frame), seconds: Math.round((Date.now() - died) / 1000) })
  await picture(page, `${p}-4-end`)
  expect(await state(frame)).toBe("gameover")
  await press("#tomenu")
  await expect.poll(() => state(frame)).toBe("menu")

  // Leaving in the middle of a run: the game asks first, with the browser's own dialog.
  let asked = 0
  page.on("dialog", (d) => {
    asked += 1
    void d.accept()
  })
  await press("#play")
  await expect.poll(() => state(frame), { timeout: 20_000 }).toBe("playing")
  if (isMobile) await frame.locator("#pause-btn").tap()
  else {
    await page.evaluate(() => ((window as unknown as { __keys: string[] }).__keys.length = 0))
    await page.keyboard.press("Escape")
  }
  await expect.poll(() => state(frame)).toBe("paused")
  if (!isMobile) say(p, "keys our page saw when Escape was pressed in the game", await page.evaluate(() => (window as unknown as { __keys: string[] }).__keys))
  await press("#quit")
  await expect.poll(() => state(frame)).toBe("menu")
  say(p, "Abandon run", { asked, state: await state(frame) })

  // The same button with the sandbox the spec first wrote down.
  await page.locator("#arcade-close").click()
  expect(page.frames()).toHaveLength(1)
  await page.evaluate(() => {
    const set = Element.prototype.setAttribute
    Element.prototype.setAttribute = function (name, value) {
      return set.call(this, name, name === "sandbox" ? "allow-scripts allow-same-origin allow-pointer-lock" : value)
    }
  })
  const strict = await openGame(page)
  asked = 0
  await strict.locator("#play").scrollIntoViewIfNeeded()
  await strict.locator("#play").click()
  await expect.poll(() => state(strict), { timeout: 20_000 }).toBe("playing")
  await strict.evaluate(() => (window as unknown as { UHUI: { send(c: string): void } }).UHUI.send("pause"))
  await expect.poll(() => state(strict)).toBe("paused")
  await strict.locator("#quit").click()
  await page.waitForTimeout(1500)
  say(p, "Abandon run without allow-modals", { asked, state: await state(strict) })

  say(p, "our own storage afterwards", await ours())
  say(p, "page errors", errors)
})

test("the island survives five opens and closes", async ({ page, browserName }, info) => {
  const p = info.project.name
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto("/play")
  const canvas = page.getByTestId("world-canvas").locator("canvas")
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await canvas.evaluate((c) => {
    const w = window as unknown as { __lost: number; __canvas: Element }
    w.__lost = 0
    w.__canvas = c
    c.addEventListener("webglcontextlost", () => (w.__lost += 1))
  })
  await addArcade(page)

  const cdp = browserName === "chromium" ? await page.context().newCDPSession(page) : null
  const measure = async () => {
    if (!cdp) return null
    await cdp.send("HeapProfiler.collectGarbage")
    await cdp.send("Performance.enable")
    const { metrics } = await cdp.send("Performance.getMetrics")
    const get = (n: string) => metrics.find((m) => m.name === n)?.value ?? 0
    return { heapMB: +(get("JSHeapUsedSize") / 1e6).toFixed(1), frames: get("Frames"), documents: get("Documents"), listeners: get("JSEventListeners") }
  }
  await page.waitForTimeout(3000)
  say(p, "before", await measure())
  for (let i = 1; i <= 5; i++) {
    const frame = await openGame(page)
    await frame.locator("#play").scrollIntoViewIfNeeded()
    await frame.locator("#play").click()
    await expect.poll(() => state(frame), { timeout: 30_000 }).toBe("playing")
    if (i === 1) await picture(page, `${p}-5-over-the-island`)
    await page.locator("#arcade-close").click()
    await expect.poll(() => page.frames().length).toBe(1)
    say(p, `after close ${i}`, await measure())
  }
  await page.waitForTimeout(3000)
  const world = await page.evaluate(() => {
    const w = window as unknown as { __lost: number; __canvas: HTMLCanvasElement }
    const now = document.querySelector('[data-testid="world-canvas"] canvas') as HTMLCanvasElement
    const gl = now.getContext("webgl2")
    return { lost: w.__lost, sameCanvas: now === w.__canvas, contextLost: gl ? gl.isContextLost() : "no handle", canvases: document.querySelectorAll('[data-testid="world-canvas"] canvas').length }
  })
  say(p, "the island afterwards", { ...world, workers: page.workers().length, errors })
  await picture(page, `${p}-6-island-back`)
  expect(world.lost).toBe(0)
  expect(world.sameCanvas).toBe(true)
})
