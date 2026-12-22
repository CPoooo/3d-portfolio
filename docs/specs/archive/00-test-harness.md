# 00 · Test harness

**Status:** done (session 1, Dec 22, 2026)

## Goal
Every later spec can be built test-first: unit tests for pure logic, end-to-end tests for flows on phone and desktop.

## Acceptance criteria
- [x] `npm test` runs Vitest over `tests/unit/**/*.test.ts` and exits 0.
- [x] `npm run test:e2e` runs Playwright over `tests/e2e/` against a production build on port 3100.
- [x] Playwright has three projects: `iphone` (iPhone 13, WebKit), `android` (Pixel 7, Chromium), `desktop` (1440x900, Chromium).
- [x] A smoke test loads `/` and `/play` on every project and checks there is no horizontal overflow.
- [x] Generated output (`test-results/`, `playwright-report/`) is git-ignored.

## Notes
- Playwright downloads its own browsers with `npx playwright install`. Some sandboxes block that download; see the polish log for how screenshots were taken there.
- Unit tests import from `src/` through the `@/` alias, set in `vitest.config.ts`.

## Out of scope
CI workflow (could come later if Cameron wants GitHub Actions minutes spent on it).
