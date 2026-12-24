import { expect, test } from "@playwright/test"

import { site } from "../../src/content/site"
import { securityHeaders } from "../../src/lib/security-headers"

for (const path of ["/", "/play", "/projects/rabbit-holes", "/no-such-page", site.resume]) {
  test(`${path} carries every security header`, async ({ request }) => {
    const headers = (await request.get(path)).headers()
    for (const { key, value } of securityHeaders) expect(headers[key.toLowerCase()], key).toBe(value)
    expect(headers["x-powered-by"]).toBeUndefined()
  })
}
