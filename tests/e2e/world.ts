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

export type Point = [number, number]

/**
 * Fingers on the page. Each lands on whatever is under it and keeps its own id, in one round trip per
 * gesture. Pointer events rather than a browser's own multi-touch, because only Chrome can send that
 * and Safari's engine is the one to get right.
 */
export function fingers(page: Page) {
  const send = (events: { type: string; id: number; at: Point }[]) =>
    page.evaluate((events) => {
      for (const { type, id, at } of events) {
        // As on a real phone, a finger's events all go to whatever it landed on, and it lifts where it last was.
        const page = window as unknown as { fingers?: Map<number, { target: Element; at: Point }> }
        const held = (page.fingers ??= new Map())
        const finger = held.get(id) ?? { target: document.elementFromPoint(at[0], at[1]) ?? document.body, at }
        if (type !== "pointerup") finger.at = at
        held.set(id, finger)
        const init = { pointerId: id + 10, pointerType: "touch", isPrimary: id === 0, clientX: finger.at[0], clientY: finger.at[1], bubbles: true, cancelable: true }
        finger.target.dispatchEvent(new PointerEvent(type, init))
        if (type === "pointerup") held.delete(id)
      }
    }, events)
  return {
    /** A drag and then a tap in the same instant, as fast as any hand could be. */
    quickTapAfterDrag: ([from, to]: [Point, Point], tap: Point) =>
      send([
        { type: "pointerdown", id: 0, at: from },
        { type: "pointermove", id: 0, at: to },
        { type: "pointerup", id: 0, at: to },
        { type: "pointerdown", id: 1, at: tap },
        { type: "pointerup", id: 1, at: tap },
      ]),
    down: (id: number, at: Point) => send([{ type: "pointerdown", id, at }]),
    up: (...ids: number[]) => send(ids.map((id) => ({ type: "pointerup", id, at: [0, 0] as Point }))),
    /** Slides every listed finger along together. */
    slide(paths: Record<number, [from: Point, to: Point]>, steps = 10) {
      const ids = Object.keys(paths).map(Number)
      return send(
        Array.from({ length: steps }, (_, i) => (i + 1) / steps).flatMap((k) =>
          ids.map((id) => {
            const [from, to] = paths[id]
            return { type: "pointermove", id, at: [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k] as Point }
          })
        )
      )
    },
  }
}
