import { expect, type Page } from "@playwright/test"

import type { Probe } from "../../src/components/world/probe"

/**
 * Two ways to test the world on a machine with no graphics card, where drawing it takes about a second a frame (spec 25).
 *
 * `openWorld` stops time and lets the test step it, so walking takes milliseconds and always ends in the same place.
 * `skipPixels` keeps real time and the real frame loop and leaves out only the drawing, for what a stopped clock would hide.
 */

/** Noon wherever the test runs. The sky follows the clock, and a test shouldn't look different at night. */
const NOON = new Date(2026, 11, 22, 12)

/** Open the world with its clock in the test's hands and, unless told not to, land the explorer. */
export async function openWorld(page: Page, { land = true } = {}) {
  await page.clock.setFixedTime(NOON)
  await page.goto("/play?probe=1")
  await page.waitForFunction(() => window.__world?.read().stage === "ready")
  await expect(page.getByTestId("arrival")).toHaveCount(0)
  if (!land) return
  await step(page, 3)
  expect((await read(page)).landed).toBe(true)
  // Place names arrive with the landing, and take a frame to find their spots.
  await expect(page.locator(".world-label").first()).toBeAttached()
  await step(page, 0.5)
}

/** Move the world on by this many seconds, then let the page catch up with it. */
export const step = (page: Page, seconds: number) =>
  page.evaluate(async (seconds) => {
    window.__world!.step(seconds)
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
  }, seconds)

const read = (page: Page): Promise<ReturnType<Probe["read"]>> => page.evaluate(() => window.__world!.read())

/** Step until this place's card opens, for up to 15 seconds of the world's own time. */
export async function stepUntilOpen(page: Page, id: string) {
  await page.evaluate((id) => {
    const probe = window.__world!
    for (let t = 0; t < 15 && probe.read().open !== id; t += 0.1) probe.step(0.1)
  }, id)
  expect((await read(page)).open).toBe(id)
}

/** Leave out the drawing and count it instead. Call before the page opens. */
export const skipPixels = (page: Page) =>
  page.addInitScript(() => {
    const counter = window as unknown as { drawn: number }
    counter.drawn = 0
    const gl = WebGL2RenderingContext.prototype
    const count = () => void counter.drawn++
    gl.drawElements = gl.drawArrays = gl.drawElementsInstanced = gl.drawArraysInstanced = count
  })

export const drawn = (page: Page) => page.evaluate(() => (window as unknown as { drawn: number }).drawn)
