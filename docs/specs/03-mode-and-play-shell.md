# 03 · Play/Lame mode and the /play shell

**Status:** done (session 1, Dec 22, 2026)

## Goal
Ship the ballpark's front door before its 3D: a `/play` page that already works end to end with plain DOM, and a mode switch that remembers the visitor's choice.

## User stories
- As a visitor on the regular site, I see a clear "Play" button and land in the ballpark with one tap.
- As a visitor in the ballpark, I tap "Lame mode" and get the regular site, and it stays that way next time.
- As a phone user, I can open every section from the lineup card with my thumb.

## Acceptance criteria
- [x] `src/lib/mode.ts`: `resolveMode(env)` returns `"lame"` when reduced motion, no WebGL, Save-Data, `deviceMemory <= 2` or `hardwareConcurrency <= 2`; otherwise the stored choice; otherwise `"play"`. Stored values other than `"play"`/`"lame"` are ignored.
- [x] `readStoredMode`/`storeMode` use the `localStorage` key `cp-mode` and never throw (private mode, blocked storage).
- [x] The regular site's nav has a visible "Play" link on every screen size, including 390px.
- [x] `/play` shows a lineup card listing every at-bat from `buildLineup()` as buttons, each at least 44px tall.
- [x] Tapping an at-bat opens its card (a dialog) with the real summary, facts, bullets and links, plus a link to the same content on the regular site. Esc and the close button close it.
- [x] `/play` has a "Lame mode" toggle that stores `"lame"` and goes to `/`. The Play link stores `"play"`.
- [x] No horizontal overflow at 390px. Safe-area insets are respected.
- [x] Copy on `/play` is true: it says the 3D field is coming, without dates.

## Test plan
- Unit: `tests/unit/mode.test.ts`.
- E2E: `tests/e2e/play.spec.ts` (open `/play`, open the second at-bat, check its title, close with Esc, toggle to Lame mode and check `localStorage`), on all three projects.

## Out of scope
The 3D field (05), swinging (06), redirecting returning visitors (08).
