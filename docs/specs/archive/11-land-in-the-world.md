# 11 · Land in the world

**Status:** done (session 5, Dec 22, 2026)

Cameron, Dec 22, 2026: "right now it's like you barely can tell it's there. It's like a link in the top of my nav bar ... Can you instantaneously drop them into the 3-D world and give them like a loading spinner ... some funny like loading spinner that says no you're not getting hacked, yes this is my portfolio, don't worry, it's loading in the background ... if it's taking too long, here's a link for you just to go to the website real quick ... there needs to be a quick links on that ... for the résumé and the GitHub as well on that page immediately contacting me."

## Acceptance criteria

- [x] A full page load of `/` by a person on a capable device, with no stored website choice and no `#section`, goes to `/play` before anything paints. An inline head script decides (`arrivalScript` in `src/lib/arrival.ts`), sets `data-arriving` on `<html>` (CSS paints the sky and hides the body), then `location.replace`s, so `/` never sits in history.
- [x] The script agrees with `resolveMode` on every case: a unit test runs the script string against fake browsers for the same table as `landsInWorld` (13 cases). It is ES5, imports nothing and never throws; any failure leaves the visitor on the website.
- [x] Crawlers and link previews (bot user agents), reduced motion, no WebGL, Save-Data, 2 GB or 2-core devices, a stored "lame" choice, `/#section` links and in-app navigation all stay on the server-rendered website.
- [x] `/play` server-renders an arrival screen that animates with CSS only: the explorer bobbing on a cloud, the name and role, funny honest lines taking turns, and a progress bar tied to real steps (`page` → `engine` when the 3D chunk has mounted → `ready` after every shader is compiled and a frame is drawn).
- [x] From the first second: Take me to the website, Résumé (PDF), GitHub, Email, each at least 44px tall.
- [x] After 6 s (`ARRIVAL_SLOW_MS`) the website button grows full width and says "Taking a while? The website loads instantly".
- [x] Shaders compile behind the arrival screen (`gl.compile` in `Warmup`), and the explorer's drop waits for `ready`, so nobody misses the landing.
- [x] The arrival screen fades and unmounts at `ready`; it never shows where the world can't run.

## Test plan

- Unit: `tests/unit/arrival.test.ts`.
- E2E: `tests/e2e/arrival.spec.ts` (no website flash on the way to the world; links and lines present at once; the 6 s message via Playwright's clock; the way out sticks; the screen clears; `#section`, reduced motion and a crawler stay on the website). Website-only tests now store the website choice first.

## Out of scope / next

- Measuring and shrinking the time to `ready` (spec 20).
- Removing the old WebGL hero from the website now that only website visitors see it (spec 19, finding 4).
