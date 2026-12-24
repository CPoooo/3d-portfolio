import { expect, test } from "@playwright/test"

import { experience } from "../../src/content/experience"
import { projects } from "../../src/content/projects"
import { site } from "../../src/content/site"

/** Spec 16: website mode is a paragraph, the resume, then project after project. */

// A visitor who chose the website; a first-time player would land in the world (spec 11).
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cp-mode", "lame"))
})

test("the sections come in order: intro, resume, projects, contact", async ({ page }) => {
  await page.goto("/")
  const tops = await page.evaluate(() =>
    ["about", "experience", "projects", "contact"].map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? NaN)
  )
  for (const t of tops) expect(Number.isNaN(t)).toBe(false)
  expect([...tops].sort((a, b) => a - b)).toEqual(tops)
})

test("the intro is one paragraph from site.ts, with the resume and the world one tap away", async ({ page }) => {
  await page.goto("/")
  const intro = page.locator("#about")
  await expect(intro.getByRole("heading", { level: 1 })).toHaveText(site.name)
  await expect(intro.getByText(site.subline)).toBeVisible()
  await expect(intro.getByRole("link", { name: "Resume (PDF)" })).toHaveAttribute("href", site.resume)
  await expect(intro.getByRole("link", { name: /Play the world/ })).toHaveAttribute("href", "/play")
})

test("the resume lists every job", async ({ page }) => {
  await page.goto("/")
  const resume = page.locator("#experience")
  for (const job of experience) await expect(resume.getByText(job.org).first()).toBeVisible()
})

test("every project follows, in content order, with a write-up link", async ({ page }) => {
  await page.goto("/")
  const titles = await page.locator("#projects article h3").allTextContents()
  expect(titles.map((t) => t.trim())).toEqual(projects.map((p) => p.title))
  for (const p of projects) {
    await expect(page.locator(`#projects a[href="/projects/${p.slug}"]`).first()).toBeAttached()
  }
})

test("links and buttons are big enough to tap on phones", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only")
  await page.goto("/")
  for (const link of await page.locator("#about a, #projects a, #experience a[download]").all()) {
    const box = await link.boundingBox()
    if (box) expect(box.height).toBeGreaterThanOrEqual(44)
  }
})

test("the page is server-rendered with every project in the HTML", async ({ request }) => {
  const html = await (await request.get("/")).text()
  for (const p of projects) expect(html).toContain(p.title.replace(/&/g, "&amp;"))
})
