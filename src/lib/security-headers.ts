/**
 * What this site tells a browser to refuse on its pages. next.config.ts sends these with every answer, and
 * scripts/live.mjs asks the live site for them after each release.
 */
export const securityHeaders: { key: string; value: string }[] = [
  // None of it can break a page of ours: nothing here is framed, sends a form elsewhere or uses <base>.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
  // For browsers that don't know frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Another site learns our address, not which page. Our own pages see it all: the arrival script needs that.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
]
