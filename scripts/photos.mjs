/**
 * What did the site look like that day? Builds each stop's commit again and photographs it.
 *   PW_CHROMIUM_PATH=/tmp/chromium node scripts/photos.mjs [commit…]
 * With no commits it takes every photo that isn't in public/history/ yet.
 *
 * Each version is unpacked, installed and built in its own temporary folder, which is deleted afterwards.
 * Look at every photo before you commit it: this script can't tell a good one from a bad one.
 */
import { execFile, spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

import { chromium } from "@playwright/test"
import sharp from "sharp"

import { photoPath, stopNotes } from "../src/content/history.ts"

const repo = fileURLToPath(new URL("..", import.meta.url))
const publicDir = path.join(repo, "public")

const SIZE = { width: 1280, height: 800 }
/** The same shape at a quarter of the pixels. The opening shot plays at this size, because without a graphics card it draws far faster. */
const OPENING_SIZE = { width: 640, height: 400 }
/** The most a photo may weigh. A visitor may load ten of them on a phone. */
const MAX_BYTES = 40 * 1024
/** Every version of the world moves by at most this much per drawn frame, however long the frame took. */
const LONGEST_STEP = 1 / 12
/** Seconds of the world's own time: for the opening shot to end, and for labels and camera to follow a new size. */
const SETTLE = { opening: 5, resize: 1 }

/** Stopping the script early ends whatever is running, so that every `finally` below still cleans up. */
const stopped = new AbortController()
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => stopped.abort())

const run = (command, args, options) => promisify(execFile)(command, args, { ...options, signal: stopped.signal })

/** Wait until this many seconds have passed in the world, which runs slow on a slow machine. */
const worldTime = (page, seconds) =>
  page.evaluate(
    ({ seconds, longest }) =>
      new Promise((done) => {
        let last
        const tick = (now) => {
          if (last !== undefined) seconds -= Math.min((now - last) / 1000, longest)
          last = now
          if (seconds > 0) requestAnimationFrame(tick)
          else done()
        }
        requestAnimationFrame(tick)
      }),
    { seconds, longest: LONGEST_STEP }
  )

/** A port nobody is using, so several runs can work side by side. */
const freePort = () =>
  new Promise((done, fail) => {
    const probe = createServer().once("error", fail)
    probe.listen(0, () => {
      const { port } = probe.address()
      probe.close(() => done(port))
    })
  })

async function answering(url, server) {
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error(`The server for ${url} stopped`)
    if (await fetch(url).then((r) => r.ok, () => false)) return
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`${url} never answered`)
}

/**
 * Versions from before the Next.js upgrade (057c09c) stop once to warn about its known holes, and say to run the
 * build again. They are only ever served to this script, on this machine, and then deleted.
 */
async function build(options) {
  try {
    await run("npx", ["next", "build"], options)
  } catch (error) {
    if (!/SecurityFatalError[^]*Retry the same command/.test(`${error.stdout}${error.stderr}`)) throw error
    await run("npx", ["next", "build"], options)
  }
}

/** Unpack, install, build and serve one commit, call `visit` with its address, then remove every trace. */
async function withOldVersion(commit, visit) {
  const dir = await mkdtemp(path.join(tmpdir(), `stop-${commit}-`))
  let server
  try {
    await run("git", ["-C", repo, "archive", "--format=tar", `--output=${dir}/source.tar`, commit])
    await run("tar", ["-xf", "source.tar"], { cwd: dir })
    const quiet = { cwd: dir, maxBuffer: 64 * 1024 * 1024 }
    await run("npm", ["ci", "--no-audit", "--no-fund"], quiet)
    await build(quiet)
    const port = await freePort()
    // Its own process group, so that stopping it also stops what it started.
    server = spawn("npx", ["next", "start", "-p", String(port)], { cwd: dir, stdio: "ignore", detached: true })
    const address = `http://localhost:${port}`
    await answering(address, server)
    return await visit(address)
  } finally {
    if (server?.pid && server.exitCode === null) {
      const ended = new Promise((r) => server.once("exit", r))
      // A negative number means the whole group: the server and everything it started.
      process.kill(-server.pid)
      await ended
    }
    // It tries again for a while, because an install that was just stopped may still be writing its last files.
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
}

/** Open the page the way a visitor did and wait for the moment the photo is of. */
async function photograph(browser, address, { page: route, moment, touch, visit }) {
  const viewport = moment === "landed" ? OPENING_SIZE : SIZE
  const context = await browser.newContext({ viewport, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 1 })
  try {
    const page = await context.newPage()
    if (moment === "loading") {
      // Hold back the 3D engine, so the loading screen stays up long enough to be photographed.
      await page.route(/\/_next\/static\/.*\.js/, async (r) => {
        const response = await r.fetch()
        const body = await response.text()
        if (body.includes("WebGLRenderer")) return // never answered: the page is still loading
        await r.fulfill({ response, body })
      })
      await page.goto(address + route, { waitUntil: "commit" })
      await page.getByTestId("arrival").waitFor()
      await page.evaluate(() => document.fonts.ready)
      await worldTime(page, SETTLE.resize)
    } else {
      await page.goto(address + route)
      await page.evaluate(() => document.fonts.ready)
      if (moment === "landed") {
        await page.getByTestId("world-canvas").locator("canvas").waitFor()
        // The first-move hint fades in once the explorer is on the ground.
        await page.locator(".opacity-100", { hasText: /open it\.$/ }).waitFor({ timeout: 300_000 })
      }
      if (visit) {
        await page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: visit, exact: true }).click()
        // The explorer walks there and its card opens. Close the card, because the place is what the photo is of.
        await page.getByTestId("place-card").waitFor({ timeout: 300_000 })
        await page.keyboard.press("Escape")
        await page.getByTestId("place-card").waitFor({ state: "hidden", timeout: 60_000 })
      }
      await worldTime(page, SETTLE.opening)
      if (viewport !== SIZE) {
        await page.setViewportSize(SIZE)
        await worldTime(page, SETTLE.resize)
      }
    }
    return await page.screenshot({ timeout: 120_000 })
  } finally {
    await context.close()
  }
}

/** The best-looking AVIF that is small enough. Each try takes several seconds, so it halves the range instead of walking it. */
async function shrink(png) {
  let best
  let [low, high] = [30, 70]
  while (low <= high) {
    const quality = Math.round((low + high) / 2)
    const avif = await sharp(png).avif({ quality, effort: 4 }).toBuffer()
    if (avif.length <= MAX_BYTES) {
      best = { avif, quality }
      low = quality + 1
    } else high = quality - 1
  }
  if (!best) throw new Error(`Still over ${MAX_BYTES} bytes at the lowest quality`)
  return best
}

const asked = process.argv.slice(2)
const wanted = stopNotes.filter((s) =>
  asked.length ? asked.includes(s.commit) : s.photo && !existsSync(path.join(publicDir, photoPath(s.commit)))
)
const unknown = asked.filter((c) => !stopNotes.some((s) => s.commit === c && s.photo))
if (unknown.length) throw new Error(`Not a stop with a photo: ${unknown.join(", ")}`)

const executablePath = process.env.PW_CHROMIUM_PATH
const browser = await chromium.launch({
  ...(executablePath && { executablePath, args: ["--no-sandbox"] }),
  // Playwright would end this whole script at once, before anything is cleaned up.
  handleSIGINT: false,
  handleSIGTERM: false,
})
stopped.signal.addEventListener("abort", () => browser.close())
try {
  for (const { commit, photo } of wanted) {
    const png = await withOldVersion(commit, (address) => photograph(browser, address, photo))
    const { avif, quality } = await shrink(png)
    const file = path.join(publicDir, photoPath(commit))
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, avif)
    console.log(`${commit}  ${(avif.length / 1024).toFixed(1)} KB at quality ${quality}`)
  }
} finally {
  await browser.close()
}
