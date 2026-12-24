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

  it("keeps an injected form or <base> from sending a visitor elsewhere", () => {
    expect(rule(enforced, "form-action")).toBe("'self'")
    expect(rule(enforced, "base-uri")).toBe("'self'")
  })

  it("rules out guessed file types, a leaked page address, and the camera and microphone", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff")
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin")
    for (const feature of ["camera", "microphone", "geolocation"]) expect(header("Permissions-Policy")).toContain(`${feature}=()`)
  })

  it("frames the one game that lives elsewhere, and nothing else", () => {
    const { origin } = new URL(arcade.games.undeadHorizon.page)
    expect(rule(reported, "frame-src")).toBe(origin)
  })

  it("allows scripts from this site only, and no code made from text", () => {
    expect(rule(reported, "script-src")).toBe("'self' 'unsafe-inline'")
    expect(rule(reported, "default-src")).toBe("'self'")
    expect(rule(reported, "object-src")).toBe("'none'")
  })

  it("opens no source with a wildcard or a plain address", () => {
    expect(`${enforced}; ${reported}`).not.toMatch(/\*|http:|https: |https:;/)
  })
})
