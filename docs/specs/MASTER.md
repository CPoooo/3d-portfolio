# Master spec: The World

The portfolio is a small, bright 3D world in a clean, friendly sports-game look: soft rounded shapes, a cheerful palette, soft sunlight and shadows. The visitor has a character and walks it to simple places. Each GitHub project lives at a place (a house, a tree, a cactus, a windmill, a lighthouse). A résumé printer prints the real résumé. An "about me" note is nailed to a wooden pole. A mailbox holds the contact details. **Website mode** (called Lame mode in code) is the regular site, one tap away and always complete.

This file is the source of truth for every session. Read it first. Update "Next session starts here" last.

## Concept

Decided by Cameron on Dec 22, 2026, replacing session 1's baseball concept ("Night Game"), which he rejected:

> "I do NOT like the baseball game sub game. Do not add any customizations about me at all in there please. The game to get to see my work should just go to simple location likes a houses or a tree or cactus in the different 3d world environment their character is in (make it look polished like Wii sports style) and then interact with the world to see what I've built on GitHub, one is a resume printer, the other an "about me" note that's hammered on a pole"

Then: "There should be a dedicated whole agent and effort to building the 3-D world and keep making it until it's really like AAA game ... I wanted to be absolutely fucking nuts." Sessions now run back to back with the world as the main effort.

What that means here:

- **No personal theming.** No baseball, no pitching, no hobbies, nothing about Cameron the person in the world. The world is a neutral, charming place. The only words in it are project facts, the résumé and the one-line about.
- **The look.** "Polished like Wii Sports" is the brief for feel, not for copying: original art only, no Nintendo characters, Miis, logos, music or UI. Think bright saturated sky, rounded toy-like shapes, glossy plastic materials, soft shadows, gentle bounce in every animation.
- **AAA on the web.** Art direction, lighting, animation, character feel, camera, sound (muted by default), loading and buttery phone performance, built up stage by stage.

## Principles

1. **Every word is true.** All facts come from `src/content`, the README or the résumé PDF. No new jobs, titles, dates, metrics, testimonials or outcomes. Anything that needs a fact we don't have goes under "Needs Cameron" in `docs/polish-log.md`.
2. **Stupid easy.** Tap the ground to walk, tap a place to go there and open it. A list of every place is always on screen, and each entry walks you there for you. Every destination is a real button or link with a 44px tap target. Nothing a visitor needs is hidden behind skill.
3. **Gorgeous on every screen.** iPhone Safari first, then Android Chrome and Samsung Internet, tablets, desktop. Safe areas, `100dvh`, no hover-only UI, 60fps.
4. **Lame mode always works.** A clear, always-visible "Take me to website mode" button switches from Play to website mode (code still calls it Lame), remembered in `localStorage` (`cp-mode`). Lame is the default for reduced motion, no WebGL, Save-Data and very low-end devices. Lame mode is the fully polished regular site.
5. **Fast.** The 3D code is lazy-loaded and costs nothing in Lame mode. Device pixel ratio is capped and drops under load. Rendering pauses when the tab is hidden. Repeated scenery is instanced.
6. **Accessible.** Arrow keys or WASD walk, Enter or E opens the place you're standing at, Esc closes a card. Place names and cards are real DOM, never canvas-only text.
7. **Specs and tests first.** Sub-spec with checkable criteria, then tests, then code. Lint, build and tests pass before every push.
8. **Original art only.** Everything is built from code and primitives or our own models. No third-party characters, logos, brands, music or models we didn't make.

## Architecture

```
src/content/*              facts (unchanged source of truth)
src/lib/world.ts           content -> places with landmark, position, card content (pure, unit tested)
src/lib/walk.ts            movement, collisions, proximity, input, feel curves (pure, unit tested)
src/lib/mode.ts            Play/Lame preference and default rules (pure, unit tested)
src/app/play/              the world route
src/components/play/       DOM: places rail, place card, proximity prompt, mode toggle
src/components/world/      R3F scene: island, sky, water, landmarks, character, camera (lazy, client only)
src/components/world/store.ts  tiny store shared by DOM and scene (no three.js imports)
src/components/world/palette.ts colours, finishes and the light rig (no three.js imports)
src/components/world/wind.ts   shared wind clock, sway/breathe shader patches, blob shadow texture
tests/unit/                Vitest
tests/e2e/                 Playwright (iPhone 13 WebKit, Pixel 7 Chromium, desktop Chromium)
```

- `/` stays the regular site (Lame mode) so search engines and link previews always get full content.
- `/play` renders the places rail and place cards as DOM first, then mounts the 3D world behind them when WebGL and the mode rules allow it. If the scene fails, an error boundary removes it and the DOM still works.
- The scene never owns content. It reads places from `world.ts`, and it tells the DOM which place the character is standing at and which card to open.

## Test plan (every feature)

- **Unit (Vitest):** pure logic in `src/lib`. `npm test`.
- **E2E (Playwright):** `npm run test:e2e`, projects `iphone`, `android`, `desktop`. Every flow in Play and Lame mode.
- **Screenshots:** before pushing, capture each touched view at the three viewports and review by eye. Nothing generated is committed.
- **Gate:** `npm run lint && npm run build && npm test` pass before a push, plus e2e wherever browsers can run (see the log for environment notes).

## Sub-specs

| # | Spec | Status |
| --- | --- | --- |
| 00 | [Test harness](00-test-harness.md) | done |
| 01 | [Places from content](01-places.md) | done |
| 02 | [Walking, collisions and proximity](02-walk.md) | done |
| 03 | [Play/Lame mode and the /play shell](03-mode-and-play-shell.md) | done |
| 04 | [Lame mode mobile polish](04-lame-mobile-polish.md) | done |
| 05 | [World stage 1: island, landmarks, character, tap to walk](05-world-stage-1.md) | done |
| 06 | [Art pass: lighting, materials, water, foliage, clouds](06-art-pass.md) | in progress (first pass live) |
| 07 | [Character feel and camera](07-character-and-camera.md) | in progress (most live) |
| 08 | [Place interactions: printer prints, note flutters, doors open](08-place-interactions.md) | done (sound for each beat waits for 09) |
| 09 | [Sound design, muted by default](09-sound.md) | todo |
| 10 | [Loading experience and adaptive quality](10-loading-and-quality.md) | todo |
| 11 | Play by default and the pre-paint redirect | todo, spec not written |
| 12 | Sand sandbox page (falling sand) | todo, spec not written |
| 13 | Drop sand onto the home page text (toggle, off by default) | todo, spec not written |
| 14 | Easter-egg games playable in the world (e.g. the real Tic-Tac-Toe minimax at a table) | todo, spec not written |
| 15 | Easter-egg discovery: command menu entries and a secret sequence | todo, spec not written |
| 16 | [Website mode: a paragraph, the résumé, then project after project](16-website-mode.md) | done |
| 17 | [Touch joystick for phones](17-touch-joystick.md) | done (needs a real iPhone check) |

## Arrival and website mode (Cameron, Dec 22, 2026)

> "Drop them off in the middle of nowhere in this 3-D world that's got different environments and looks like a game almost ... it should still be super simple so that an employer can easily hire me ... there should be a blatantly obvious, hey, please take me back to website mode and it'll be stupid simple, just like a paragraph. Here I am. here's my resume, and then what I built, what I built, what I built."

- **Arrival:** visitors land straight in the world (spec 11 moves `/` there), dropped from the sky into the middle of the island like arriving on another planet. The red mesa biome is the "Mars" corner. Short text guides them; sound is off until they turn it on (spec 09).
- **Website mode** (the old "Lame mode"): an always-visible "Take me to website mode" button. Website mode becomes one short paragraph, the résumé, then project after project (spec 16). It is also the fallback for reduced motion, no WebGL, slow devices and crawlers, and stays server-rendered.
- **The growing language:** [`WORLD.md`](WORLD.md) names every building block (biomes, places, motions, materials, camera moves). Every session adds or sharpens one form, polishes one, and cuts one into its Graveyard, then keeps this file in step.

## Next session starts here

Session 4 (Dec 22, 2026) shipped two things, live on main:

- **Spec 08, place interactions.** Every place notices the explorer (`attention`) and plays a short arrival beat before its card opens (`src/lib/beats.ts`, store `arrive`/`skipBeat`/`openIfDue`). The printer prints a sheet up out of its slot and tips it toward you, the house door swings open on a warm room, the note lifts, the mailbox drops its lid and a letter hops out, the tree drops leaves, the cactus bud opens, the windmill winds up, the lighthouse flashes. A tap during the beat opens the card at once.
- **Spec 17, touch joystick.** Phones get a floating thumbstick: it rests bottom-right, jumps under your thumb when you drag anywhere on the world, slides flat, and the edge runs (`src/lib/joystick.ts`, `src/components/play/touch-stick.tsx`). Taps on places and pinch-zoom still work.
- **Spec 16, website mode.** `/` is now: name, role, one paragraph (from `site.ts`), Résumé (PDF), Play the world; then the résumé; then every project in content order with Live, Code, Write-up; then contact. The old hero, snapshot, showcase, gallery, stack and about sections were deleted.

Do these, in order:

1. Read this file, `WORLD.md` and the newest entry in `docs/polish-log.md`. `npm ci && npm test && npm run build`. Session 5 is a live review with Cameron on his phone and owns the "Vision, from Cameron" section; follow whatever it records there over the list below. The new briefs at the end of PROMPT.md (MINIMAP, ENGINEERING STANDARD) apply.
2. **Spec 11, land in the world.** Now that `/` is the simple website, write spec 11 and build it: a first-time visitor who can play goes straight to the world, with website mode one tap away; crawlers, reduced motion, no WebGL and a stored "lame" choice stay on `/`. Decide before paint (an inline script in the layout, or a cookie read in middleware), never a flash of the website first. Keep `/` server-rendered for link previews.
3. **Spec 09, sound** (muted by default, one tap to unmute): synthesize the beat sounds named in `WORLD.md` §8 and §9 (`(beat :sound)`), plus footsteps by surface and a soft ambience. WebAudio only, no files.
4. Finish spec 07: footprints on sand that fade; fade tall props (trees, the lighthouse) that come between the camera and the explorer.
5. Finish spec 06: the plaza reads empty; the place rings could become proper raised pads. Try `(trail :next-unvisited)` from `WORLD.md` §9.
6. Spec 10: a loading moment for the world and quality tiers for weaker phones.
7. Keep the `WORLD.md` ritual: add one form, polish one, cut one.
8. Testing: WebKit still can't download here. Chromium: `npm i @sparticuz/chromium` in a folder outside the repo, run `node -e "require('@sparticuz/chromium').default.executablePath().then(console.log)"` there once to unpack `/tmp/chromium`, then `PW_CHROMIUM_PATH=/tmp/chromium npm run test:e2e -- --project=android --project=desktop`. After a rebuild, stop the old server on port 3100 (`fuser -k 3100/tcp`) or the tests load stale chunks. Pushing needs the repo attached to the session with push access.
