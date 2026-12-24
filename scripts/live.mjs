/**
 * Is the live site healthy? Plain fetches, no dependencies.
 *   node scripts/live.mjs [address]
 * Reads the facts it checks from src/content, so it can't drift from the site.
 */
import { readFileSync } from "node:fs"

import { securityHeaders } from "../src/lib/security-headers.ts"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const siteSource = read("src/content/site.ts")
const projectsSource = read("src/content/projects.ts")

const pick = (source, pattern, what) => {
  const found = source.match(pattern)?.[1]
  if (!found) throw new Error(`Couldn't read ${what} from src/content`)
  return found
}
/** What the pages must say about themselves, wherever they're served from. */
const live = pick(siteSource, /url:[^\n]*"(https:[^"]+)"/, "the live address").replace(/\/$/, "")
const base = (process.argv[2] ?? live).replace(/\/$/, "")
const resume = pick(siteSource, /resume: "([^"]+)"/, "the resume path")
const titles = [...projectsSource.matchAll(/^    title: "([^"]+)"/gm)].map((m) => m[1])
if (!titles.length) throw new Error("Couldn't read project titles from src/content")

/** A plain fetch looks like a crawler: it must get the whole website, not the world. */
const get = (path) => fetch(base + path, { signal: AbortSignal.timeout(20_000) })
const problems = []
const expect = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`)
  if (!ok) problems.push(message)
}

const home = await get("/")
const html = await home.text()
expect(home.status === 200, "/ answers 200")
for (const title of titles) expect(html.includes(title), `/ shows ${title} without JavaScript`)
expect(html.includes(`property="og:url" content="${live}`), "link previews point at the live address")

for (const { key, value } of securityHeaders) expect(home.headers.get(key) === value, `/ carries ${key}`)

const sitemap = await (await get("/sitemap.xml")).text()
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
expect(urls.length > titles.length, `the sitemap lists ${urls.length} pages`)
expect(urls.every((u) => u.startsWith(live)), "every sitemap page is on the live address")

for (const path of ["/play", resume, ...urls.map((u) => new URL(u).pathname).filter((p) => p !== "/")]) {
  const res = await get(path)
  expect(res.status === 200, `${path} answers 200`)
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s) on ${base}`)
  process.exit(1)
}
