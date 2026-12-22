import { describe, expect, it } from "vitest"

import { ARRIVING_ATTR, arrivalLines, arrivalScript, landsInWorld, WORLD_PATH, type LandingEnv } from "@/lib/arrival"
import { MODE_KEY } from "@/lib/mode"

const person: LandingEnv = {
  path: "/",
  hash: "",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  stored: null,
  reducedMotion: false,
  webgl: true,
  saveData: false,
  deviceMemory: 8,
  hardwareConcurrency: 6,
}

/** The cases both implementations must agree on. */
const cases: [string, Partial<LandingEnv>, boolean][] = [
  ["a first-time visitor on a capable phone", {}, true],
  ["a visitor who chose Play before", { stored: "play" }, true],
  ["a visitor who chose the website before", { stored: "lame" }, false],
  ["reduced motion", { reducedMotion: true }, false],
  ["no WebGL", { webgl: false }, false],
  ["Save-Data", { saveData: true }, false],
  ["2 GB of memory", { deviceMemory: 2 }, false],
  ["2 cores", { hardwareConcurrency: 2 }, false],
  ["a #section link into the website", { hash: "#projects" }, false],
  ["someone who just pressed the way out of the world", { from: "/play" }, false],
  ["the way out, after choosing Play on an earlier visit", { from: "/play", stored: "play" }, false],
  ["someone coming back from a project page", { from: "/projects/rabbit-holes" }, true],
  ["another page", { path: "/projects" }, false],
  ["Googlebot", { userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }, false],
  ["a link preview", { userAgent: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)" }, false],
  ["unknown memory and cores", { deviceMemory: undefined, hardwareConcurrency: undefined }, true],
]

/** Run the inline script against a fake browser and report where it sent us. */
function runScript(env: LandingEnv) {
  let replaced: string | null = null
  const attrs: Record<string, string> = {}
  const origin = "https://example.test"
  const location = { origin, pathname: env.path, hash: env.hash, search: "", replace: (u: string) => (replaced = u) }
  const navigator = {
    userAgent: env.userAgent,
    connection: { saveData: env.saveData },
    deviceMemory: env.deviceMemory,
    hardwareConcurrency: env.hardwareConcurrency,
  }
  let stored = env.stored
  const localStorage = {
    getItem: (k: string) => (k === MODE_KEY ? stored : null),
    setItem: (k: string, v: string) => {
      if (k === MODE_KEY) stored = v
    },
  }
  const matchMedia = (q: string) => ({ matches: q.includes("reduced-motion") && env.reducedMotion })
  const document = {
    referrer: env.from ? origin + env.from : "",
    createElement: () => ({ getContext: () => (env.webgl ? {} : null) }),
    documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
  }
  new Function("location", "navigator", "localStorage", "matchMedia", "document", arrivalScript())(
    location,
    navigator,
    localStorage,
    matchMedia,
    document
  )
  return { replaced, arriving: ARRIVING_ATTR in attrs, stored }
}

describe("landing in the world", () => {
  for (const [name, patch, expected] of cases) {
    it(`${expected ? "sends" : "keeps"} ${name}${expected ? " to the world" : " on the website"}`, () => {
      const env = { ...person, ...patch }
      expect(landsInWorld(env)).toBe(expected)
      // The inline script must agree with the tested rules exactly.
      const run = runScript(env)
      expect(run.replaced).toBe(expected ? WORLD_PATH : null)
      expect(run.arriving).toBe(expected)
    })
  }

  it("remembers the website for someone who pressed the way out before React loaded", () => {
    expect(runScript({ ...person, from: "/play" }).stored).toBe("lame")
  })

  it("never throws, even if storage and media queries do", () => {
    const script = new Function("location", "navigator", "localStorage", "matchMedia", "document", arrivalScript())
    const boom = () => {
      throw new Error("blocked")
    }
    expect(() =>
      script({ pathname: "/", hash: "", search: "", replace: boom }, { userAgent: "x" }, { getItem: boom }, boom, {})
    ).not.toThrow()
  })
})

describe("arrival lines", () => {
  it("name the person and promise nothing made up", () => {
    const lines = arrivalLines("Cameron")
    expect(lines.some((l) => l.includes("Cameron's portfolio"))).toBe(true)
    expect(lines.some((l) => /not being hacked/.test(l))).toBe(true)
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(60)
  })
})
