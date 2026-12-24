/**
 * What this site tells a browser to refuse on its pages. next.config.ts sends these with every answer, and
 * scripts/live.mjs asks the live site for them after each release.
 */
import { arcade } from "../content/arcade.ts"

const policy = (rules: Record<string, string>) =>
  Object.entries(rules)
    .map(([name, value]) => `${name} ${value}`)
    .join("; ")

/** In force. None of it can break a page of ours: nothing here is framed, submits a form or uses <base>. */
const ENFORCED = policy({
  "frame-ancestors": "'none'",
  "base-uri": "'self'",
  "form-action": "'self'",
})

/**
 * Where everything may come from. Only written to the visitor's own console for now, never blocked, and sent to nobody.
 * tests/e2e/security.spec.ts opens the site and every game and expects no such line.
 *
 * Next writes its page data as inline scripts. Allowing only our own would need a nonce, so every page would have to
 * be made anew for each visitor. The site has no input that reaches a page, so it stays static and allows inline.
 */
const REPORTED = policy({
  "default-src": "'self'",
  "script-src": "'self' 'unsafe-inline'",
  "style-src": "'self' 'unsafe-inline'",
  "img-src": "'self' data: blob:",
  // Tic-tac-toe thinks in a worker made from a Blob.
  "worker-src": "'self' blob:",
  "frame-src": new URL(arcade.games.undeadHorizon.page).origin,
  // Some browsers show a PDF as an object. Before this is enforced, see the resume open in Safari.
  "object-src": "'none'",
})

export const securityHeaders: { key: string; value: string }[] = [
  { key: "Content-Security-Policy", value: ENFORCED },
  { key: "Content-Security-Policy-Report-Only", value: REPORTED },
  // For browsers that don't know frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Another site learns our address, not which page. Our own pages see it all: the arrival script needs that.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
]
