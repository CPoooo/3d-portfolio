import { describe, expect, it } from "vitest"

import { arcade } from "../../src/content/arcade"
import { securityHeaders } from "../../src/lib/security-headers"

const header = (key: string) => securityHeaders.find((h) => h.key === key)!.value
const rule = (policy: string, name: string) => policy.split("; ").find((r) => r.startsWith(`${name} `))?.slice(name.length + 1)

const enforced = header("Content-Security-Policy")
const reported = header("Content-Security-Policy-Report-Only")

describe("security headers", () => {
  it("lets no other site put this one in a frame", () => {
    expect(rule(enforced, "frame-ancestors")).toBe("'none'")
    expect(header("X-Frame-Options")).toBe("DENY")
  })

  it("frames the one game that lives elsewhere, and nothing else", () => {
    const { origin } = new URL(arcade.games.undeadHorizon.page)
    expect(rule(reported, "frame-src")).toBe(origin)
  })

  it("allows scripts from this site only, and no code made from text", () => {
    expect(rule(reported, "script-src")).toBe("'self' 'unsafe-inline'")
    expect(rule(reported, "default-src")).toBe("'self'")
  })

  it("opens no source with a wildcard or a plain address", () => {
    expect(`${enforced}; ${reported}`).not.toMatch(/\*|http:|https: |https:;/)
  })
})
