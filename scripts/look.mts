/**
 * Did the look change? (spec 25, part B)
 *
 *   npm run look                                 nothing may change
 *   npm run look -- --may-change landing,map     these views may
 *   npm run look -- --base <commit>              compare with that commit, not with where this branch left main
 *
 * Builds the base and your files, photographs both in one browser and compares
 * the pictures, so there is no stored picture to go stale or be replaced. The
 * pictures are in .look/. The base's are kept there and used again.
 */
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import type { Browser } from "@playwright/test"

import { SIZES, views, type Size } from "./look.views.mts"
import { launch, serve } from "./serve.mts"

/** Most of a view that may differ, in percent. Measured: five runs of one build against itself never differed by a pixel. */
const NOISE = 0
/** How far a colour channel must move (of 255) to count, so a rounding step in the graphics driver isn't a change. */
const VISIBLE = 4
/** Photographs taken at once. Each is a whole browser page drawing 3D on the processor. */
const AT_ONCE = 3

const root = resolve(import.meta.dirname, "..")
const { values: args } = parseArgs({ options: { "may-change": { type: "string" }, base: { type: "string" } } })
const mayChange = new Set(args["may-change"]?.split(",").map((v) => v.trim()))

const git = (...a: string[]) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim()
const base = args.base ? git("rev-parse", args.base) : git("merge-base", "HEAD", "origin/main")

const out = join(root, ".look")
const baseDir = join(out, `base-${base.slice(0, 7)}`)
const newDir = join(out, "new")
const diffDir = join(out, "diff")

const run = (cmd: string, a: string[], cwd: string) => execFileSync(cmd, a, { cwd, stdio: ["ignore", "ignore", "inherit"] })

/** Check the base out in a folder of its own and build it there. */
function buildBase() {
  const dir = join(tmpdir(), `look-${base.slice(0, 7)}`)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  execFileSync("tar", ["-x", "-C", dir], { input: execFileSync("git", ["archive", base], { cwd: root, maxBuffer: 1 << 30 }) })
  const lock = "package-lock.json"
  const samePackages = readFileSync(join(dir, lock)).equals(readFileSync(join(root, lock)))
  try {
    if (!samePackages) throw new Error("other packages")
    run("cp", ["-al", join(root, "node_modules"), join(dir, "node_modules")], root)
  } catch {
    rmSync(join(dir, "node_modules"), { recursive: true, force: true })
    run("npm", ["ci"], dir)
  }
  run("npm", ["run", "build"], dir)
  return dir
}

type Picture = { view: string; size: Size }
const file = ({ view, size }: Picture) => `${view}-${size}.png`

async function photograph(browser: Browser, dir: string, port: number, to: string) {
  const { url, stop } = await serve(dir, port)
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  const shots = await views(browser, url)
  const queue: Picture[] = Object.keys(shots).flatMap((view) => (Object.keys(SIZES) as Size[]).map((size) => ({ view, size })))
  const all = [...queue]
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const context = await browser.newContext(SIZES[next.size])
      // Covers from other sites could change between the two, and nothing random may differ.
      await context.route((to) => to.origin !== url, (route) => route.abort())
      await context.addInitScript(() => {
        let seed = 1
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      })
      writeFileSync(join(to, file(next)), await shots[next.view](await context.newPage(), url))
      await context.close()
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  stop()
  // Written last, so a run that was stopped half way isn't taken for a whole one.
  writeFileSync(join(to, "list.json"), JSON.stringify(all))
}

/** Percent of pixels that differ, and a picture of where. Pictures of different sizes are different all over. */
async function compare(browser: Browser, pictures: Picture[]) {
  const page = await browser.newPage()
  const results: Record<string, number> = {}
  mkdirSync(diffDir, { recursive: true })
  for (const p of pictures) {
    const [a, b] = [baseDir, newDir].map((d) => readFileSync(join(d, file(p))).toString("base64"))
    if (a === b) {
      results[file(p)] = 0
      continue
    }
    const { percent, diff } = await page.evaluate(
      async ([a, b, visible]) => {
        const [one, two] = await Promise.all(
          [a, b].map(async (data) => {
            const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
            const canvas = new OffscreenCanvas(image.width, image.height)
            const ctx = canvas.getContext("2d")!
            ctx.drawImage(image, 0, 0)
            return ctx.getImageData(0, 0, image.width, image.height)
          })
        )
        if (one.width !== two.width || one.height !== two.height) return { percent: 100, diff: b }
        let changed = 0
        for (let i = 0; i < one.data.length; i += 4) {
          const far = Math.max(...[0, 1, 2, 3].map((c) => Math.abs(one.data[i + c] - two.data[i + c])))
          const seen = far > visible
          if (seen) changed++
          // Red where it changed, the new picture faded everywhere else.
          for (let c = 0; c < 3; c++) two.data[i + c] = seen ? [255, 0, 60][c] : 200 + two.data[i + c] * 0.2
          two.data[i + 3] = 255
        }
        const canvas = document.createElement("canvas")
        canvas.width = two.width
        canvas.height = two.height
        canvas.getContext("2d")!.putImageData(two, 0, 0)
        return { percent: (changed / (one.data.length / 4)) * 100, diff: canvas.toDataURL().split(",")[1] }
      },
      [a, b, VISIBLE] as const
    )
    results[file(p)] = percent
    writeFileSync(join(diffDir, file(p)), Buffer.from(diff, "base64"))
  }
  await page.close()
  return results
}

const listOf = (dir: string): Picture[] => JSON.parse(readFileSync(join(dir, "list.json"), "utf8"))

console.log(`Comparing your files with ${git("log", "-1", "--format=%h %s", base)}`)
rmSync(diffDir, { recursive: true, force: true })
const browser = await launch()
if (!existsSync(join(baseDir, "list.json"))) {
  const dir = buildBase()
  await photograph(browser, dir, 3211, baseDir)
  rmSync(dir, { recursive: true, force: true })
}
run("npm", ["run", "build"], root)
await photograph(browser, root, 3212, newDir)

const [before, after] = [listOf(baseDir), listOf(newDir)]
const has = (list: Picture[], p: Picture) => list.some((q) => file(q) === file(p))
const percent = await compare(browser, after.filter((p) => has(before, p)))
await browser.close()

const every = [...after, ...before.filter((p) => !has(after, p))]
const known = new Set(every.map((p) => p.view))
for (const view of mayChange) if (!known.has(view)) throw new Error(`There is no view called "${view}". There are: ${[...known].join(", ")}`)

let failed = 0
for (const p of every) {
  const changed = !has(before, p) ? "new" : !has(after, p) ? "gone" : percent[file(p)] > NOISE ? `${percent[file(p)].toFixed(2)}%` : ""
  const ok = !changed || mayChange.has(p.view)
  if (!ok) failed++
  console.log(`${ok ? "ok  " : "FAIL"} ${p.view.padEnd(32)} ${p.size.padEnd(8)} ${changed || "same"}`)
}
console.log(failed ? `\n${failed} picture(s) changed that weren't meant to. Look at .look/diff, .look/new and ${baseDir.slice(root.length + 1)}.` : "\nThe look is what it should be.")
process.exit(failed ? 1 : 0)
