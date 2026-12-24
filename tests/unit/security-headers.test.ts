import { describe, expect, it } from "vitest"

import { securityHeaders } from "../../src/lib/security-headers"

const header = (key: string) => securityHeaders.find((h) => h.key === key)?.value

describe("security headers", () => {
  it("lets no other site put this one in a frame", () => {
    expect(header("Content-Security-Policy")).toContain("frame-ancestors 'none'")
    expect(header("X-Frame-Options")).toBe("DENY")
  })

  it("keeps an injected form or <base> from sending a visitor elsewhere", () => {
    expect(header("Content-Security-Policy")).toContain("form-action 'self'")
    expect(header("Content-Security-Policy")).toContain("base-uri 'self'")
  })

  it("rules out guessed file types, a leaked page address, and the camera and microphone", () => {
    expect(header("X-Content-Type-Options")).toBe("nosniff")
    expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin")
    for (const feature of ["camera", "microphone", "geolocation"]) expect(header("Permissions-Policy")).toContain(`${feature}=()`)
  })
})
