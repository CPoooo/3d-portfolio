import { describe, expect, it } from "vitest"

import { LIGHT, PALETTE } from "@/components/world/palette"
import { setSkyHour, skyLights, skyUniforms } from "@/components/world/sky/live"
import { lookAt, LOOKS, sunAt, type SkyLook } from "@/components/world/sky/looks"
import { STILLS, stillSkyCss } from "@/components/world/sky/still-sky"
import { contrast, mixHex, oklchToHex, PHASES, SKY_ATTR } from "@/lib/sky-time"

const STEP = 1 / 60
const MINUTES = Array.from({ length: 24 * 60 }, (_, m) => m / 60)
const length = (v: readonly number[]) => Math.hypot(...v)
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]))
const bytes = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

describe("the day is the default look", () => {
  it("uses the island's own palette and lights, number for number, from eight to five", () => {
    for (const h of MINUTES.filter((m) => m >= 8 && m <= 17)) {
      const now = lookAt(h)
      expect(now).toMatchObject({
        top: PALETTE.skyTop,
        mid: PALETTE.skyMid,
        horizon: PALETTE.skyHorizon,
        disc: PALETTE.sunDisc,
        cloudTop: PALETTE.cloud,
        cloudBelly: PALETTE.cloudShade,
        seaDeep: PALETTE.seaDeep,
        seaShallow: PALETTE.seaShallow,
        foam: PALETTE.foam,
        keyColor: LIGHT.sunColor,
        keyIntensity: LIGHT.sunIntensity,
        rimColor: LIGHT.rimColor,
        rimIntensity: LIGHT.rimIntensity,
        hemiSky: LIGHT.skyColor,
        hemiGround: LIGHT.groundColor,
        hemiIntensity: LIGHT.hemiIntensity,
        reflections: 1,
        band: 0,
        moon: 0,
        stars: 0,
      })
      const scale = length(LIGHT.sunOffset)
      now.key.forEach((v, i) => expect(v * scale).toBeCloseTo(LIGHT.sunOffset[i], 6))
      expect(now.sun).toEqual(now.key)
    }
  })

  it("is what a broken clock gets", () => {
    expect(lookAt(NaN)).toEqual(lookAt(12))
  })
})

describe("the sky at any hour", () => {
  it("shows stars and a moon at night, and never with the sun", () => {
    expect(lookAt(0)).toMatchObject({ stars: 1, moon: 1 })
    for (const h of MINUTES) {
      const now = lookAt(h)
      if (now.stars > 0.5) expect(now.sun[1], `sun at ${h}`).toBeLessThan(0)
    }
  })

  it("has the sun low and in view of the landing camera at dawn and dusk", () => {
    for (const h of [6.5, 18.5]) {
      const [x, y, z] = sunAt(h)
      const elevation = (Math.asin(y) * 180) / Math.PI
      const bearing = (Math.atan2(x, -z) * 180) / Math.PI
      expect(elevation).toBeGreaterThan(0)
      expect(elevation).toBeLessThan(5)
      expect(Math.abs(bearing)).toBeLessThan(10)
    }
  })

  it("never jumps: no colour, light or shadow changes by a visible step in a minute", () => {
    const colours = (Object.keys(LOOKS.day) as (keyof SkyLook)[]).filter((k) => typeof LOOKS.day[k] === "string")
    const amounts = (Object.keys(LOOKS.day) as (keyof SkyLook)[]).filter((k) => typeof LOOKS.day[k] === "number")
    for (const h of MINUTES) {
      const a = lookAt(h)
      const b = lookAt((h + STEP) % 24)
      // The key light may change colour and side only while it gives almost no light.
      const dark = Math.min(a.keyIntensity, b.keyIntensity) < 0.1
      for (const k of colours) {
        if (k === "keyColor" && dark) continue
        const [x, y] = [bytes(a[k] as string), bytes(b[k] as string)]
        expect(Math.max(...x.map((v, i) => Math.abs(v - y[i]))), `${k} at ${h}`).toBeLessThanOrEqual(8)
      }
      for (const k of amounts) expect(Math.abs((a[k] as number) - (b[k] as number)), `${k} at ${h}`).toBeLessThan(0.1)
      if (!dark) expect(apart(a.key, b.key), `key at ${h}`).toBeLessThan(0.05)
      if (a.halo + b.halo > 0.05) expect(apart(a.sun, b.sun), `sun at ${h}`).toBeLessThan(0.05)
    }
  })

  it("keeps the light above the horizon and strong enough to see by", () => {
    for (const h of MINUTES) {
      const now = lookAt(h)
      expect(length(now.key)).toBeCloseTo(1, 6)
      expect(length(now.sun)).toBeCloseTo(1, 6)
      expect(now.key[1], `key at ${h}`).toBeGreaterThan(0.4)
      expect(now.hemiIntensity, `fill at ${h}`).toBeGreaterThanOrEqual(LIGHT.hemiIntensity)
    }
  })
})

/** Body text needs 4.5:1 (WCAG AA). */
const READABLE = 4.5

describe("text stays readable at every hour", () => {
  it("on the white pills over the live world, whatever is behind them", () => {
    // The thinnest pill is 85% white (the name in the header). Over pure black it is as dark as it can ever get, so this covers every sky.
    const darkest = `#${Math.round(255 * 0.85).toString(16).repeat(3)}`
    // Both inks used on pills, from play-page.tsx.
    for (const ink of [0.25, 0.45]) expect(contrast(oklchToHex([ink, 0.04, 250]), darkest)).toBeGreaterThan(READABLE)
  })

  it.each(PHASES)("straight on the still %s picture, against every colour in it", (phase) => {
    const { stops, sun, ink, soft } = STILLS[phase]
    const base = stops.slice(1).flatMap(([c], i) => Array.from({ length: 11 }, (_, k) => mixHex(oklchToHex(stops[i][0]), oklchToHex(c), k / 10)))
    const all = sun ? base.flatMap((c) => Array.from({ length: 11 }, (_, k) => mixHex(c, oklchToHex(sun.color), (sun.alpha * k) / 10))) : base
    for (const text of [ink, soft]) for (const c of all) expect(contrast(oklchToHex(text), c), `${text} on ${c}`).toBeGreaterThan(READABLE)
  })
})

describe("what the scene draws with", () => {
  it("follows the hour in place, so everything holding a colour sees it change", () => {
    const { top, stars, seaDeep } = skyUniforms
    setSkyHour(23)
    expect(`#${top.value.getHexString()}`).toBe(LOOKS.night.top)
    expect(`#${seaDeep.value.getHexString()}`).toBe(LOOKS.night.seaDeep)
    expect(stars.value).toBe(1)
    expect(skyLights.key.intensity).toBe(LOOKS.night.keyIntensity)
    expect(skyLights.reflections).toBe(LOOKS.night.reflections)
    setSkyHour(12)
    expect(`#${top.value.getHexString()}`).toBe(PALETTE.skyTop)
    expect(stars.value).toBe(0)
    expect(skyUniforms.top).toBe(top)
    expect(skyLights.key.offset.toArray().map((v) => +v.toFixed(6))).toEqual([...LIGHT.sunOffset])
  })
})

describe("the still picture's stylesheet", () => {
  const css = stillSkyCss()

  it("is the day unless the page is marked, and has every other phase", () => {
    expect(css.startsWith("html{--sky-ink:")).toBe(true)
    expect(css).not.toContain(`[${SKY_ATTR}="day"]`)
    for (const p of PHASES.filter((x) => x !== "day")) expect(css).toContain(`html[${SKY_ATTR}="${p}"] .still-sky{`)
  })

  it("keeps the day picture exactly as it was before the sky could change", () => {
    expect(css).toContain(
      ".still-sky{background:radial-gradient(60% 40% at 70% 12%, oklch(0.99 0.03 95 / 0.9), transparent 70%), " +
        "linear-gradient(180deg, oklch(0.68 0.14 245) 0%, oklch(0.8 0.09 230) 48%, oklch(0.93 0.04 210) 72%, oklch(0.72 0.12 225) 100%)}"
    )
  })

  it("never moves", () => expect(css).not.toMatch(/animation|transition|@keyframes/))
})
