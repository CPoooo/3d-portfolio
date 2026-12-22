# 03 · Play/website mode and the /play shell

**Status:** done (session 1, Dec 22, 2026; session 2 renamed the button "Take me to website mode" and swapped the lineup for the places rail)

## Goal
Ship the world's front door before its 3D: a `/play` page that already works end to end with plain DOM, and a mode switch that remembers the visitor's choice.

## User stories
- As a visitor on the regular site, I see a clear "Play" button and land in the world with one tap.
- As a visitor in the world, I tap "Lame mode" and get the regular site, and it stays that way next time.
- As a phone user, I can open every section from the places list with my thumb.

## Acceptance criteria
- [x] `src/lib/mode.ts`: `resolveMode(env)` returns `"lame"` when reduced motion, no WebGL, Save-Data, `deviceMemory <= 2` or `hardwareConcurrency <= 2`; otherwise the stored choice; otherwise `"play"`. Stored values other than `"play"`/`"lame"` are ignored.
- [x] `readStoredMode`/`storeMode` use the `localStorage` key `cp-mode` and never throw (private mode, blocked storage).
- [x] The regular site's nav has a visible "Play" link on every screen size, including 390px.
- [x] `/play` shows a places list built from content as buttons, each at least 44px tall.
- [x] Tapping a place opens its card (a dialog) with the real summary, facts, bullets and links, plus a link to the same content on the regular site. Esc and the close button close it.
- [x] `/play` has a "Lame mode" toggle that stores `"lame"` and goes to `/`. The Play link stores `"play"`.
- [x] No horizontal overflow at 390px. Safe-area insets are respected.
- [x] Copy on `/play` is true: it says the 3D world, without dates.

## Test plan
- Unit: `tests/unit/mode.test.ts`.
- E2E: `tests/e2e/play.spec.ts` (open `/play`, open a place, check its title, close with Esc, toggle to Lame mode and check `localStorage`), on all three projects.

## Out of scope
The 3D world (05), redirecting returning visitors (08).
