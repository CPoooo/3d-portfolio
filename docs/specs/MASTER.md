# Master spec: Night Game

The portfolio becomes a ballpark at night. You stand in the batter's box. Every part of Cameron's work comes at you as a pitch, and one tap hits it out to where that part of the site opens. Underneath sits the regular site, called **Lame mode**, one tap away and always complete.

This file is the source of truth for every polish session. Read it first. Update "Next session starts here" last.

## Concept

### Why this one

Cameron pitches, so the visitor is the batter and Cameron is on the mound. The site itself makes no claims about his baseball history (that copy was cut on purpose); the theme carries it.

- **The pitches are real physics.** Each ball is simulated with gravity, air drag and the Magnus force from its spin, the same model pitching analysts use. A curveball really curves because of its topspin. That is the "this person thinks in systems" moment, shown rather than claimed.
- **The lineup card is the menu.** A batting order lists every destination in plain buttons, so nothing is hidden and nothing needs skill. Tap a name and that pitch is thrown and hit for you.
- **One input.** Tap anywhere to swing. Contact is generous, and a miss still lands the ball in the catcher's mitt with the section open. You cannot fail.
- **The scoreboard tells the truth.** It shows only numbers that already exist in `src/content` (48 tests, 120 Hz, 14 E2E suites, 20 upgrades, 0 audio files).
- **Lame mode is the box score.** The current site, tidy and fast, for recruiters in a hurry, reduced motion and low-end phones.

### Shortlist (Dec 22, 2026)

Searched the web for each before picking. Dropped what has clearly been done.

| # | Concept | Verdict |
| --- | --- | --- |
| 1 | Mario-style overworld map with a walking character | Done many times (game-map and "playable world" portfolios on the three.js forum and Awwwards). Its best idea, a visible path of destinations, lives on as the lineup card. |
| 2 | Drivable car through a 3D world | Bruno Simon's, famous. Dropped. |
| 3 | Terminal or fake OS desktop | Done to death (macOS clones, terminal sites). Dropped. |
| 4 | Tiny rotating planet | Common on the three.js forum. Dropped. |
| 5 | Retro TV channels or a printed receipt résumé | Both exist as known portfolio tropes. Dropped. |
| 6 | Whole site made of falling sand that settles into words | Rare, but sand alone gets old in a minute. Kept as a feature (spec 10 and 11), not the concept. |
| 7 | Scroll down through the stack, UI to API to database to silicon | Close to the "elevator" scroll trope, and it would need facts about hardware work that the repo doesn't hold. Dropped. |
| 8 | The site compiles itself: the résumé as source code, lexed and parsed into the page | Original-ish, but reads as a terminal site to most visitors. Parked as a possible Easter egg. |
| 9 | Unbeatable minimax opponent guarding the résumé | Honest (it is his real Tic-Tac-Toe Minimax project) and fun, but too thin to carry a site. Kept as an Easter egg (spec 13). |
| 10 | Speedrun the portfolio against a timer with splits | Fits "hand me a hard problem and a timer", but it makes reading a race. Parked as an Easter egg idea. |
| 11 | Physics pinball table where sections are bumpers | Pinball portfolios exist, and pinball is hard on a phone. Dropped. |
| 12 | **Night Game: you bat, Cameron pitches, the lineup card is the menu** | No batting or ballpark portfolio found in searches. Personal, physical, one tap. **Picked.** |

## Principles

1. **Every word is true.** All facts come from `src/content`, the README or the résumé PDF. No new jobs, titles, dates, metrics, testimonials or outcomes. Simulated numbers (pitch speed, spin) are labelled as simulation and never presented as Cameron's own velocity. Anything that needs a fact we don't have goes under "Needs Cameron" in `docs/polish-log.md`.
2. **Stupid easy.** One tap to swing. The lineup card is always visible. Every destination is a real button or link with a 44px tap target. Nothing a visitor needs is hidden in the game.
3. **Gorgeous on every screen.** No ugly view, ever. iPhone Safari is the main target, then Android Chrome (Samsung included), then desktop. Respect safe areas, use `100dvh`/`svh`, no hover-only UI, smooth 60fps.
4. **Lame mode always works.** A clear toggle switches between Play and Lame, remembered in `localStorage`. Lame is the default for `prefers-reduced-motion`, no WebGL, Save-Data and very low-end devices. Lame mode is a fully polished site, not a fallback.
5. **Fast.** 3D code is lazy-loaded and costs nothing in Lame mode. Cap device pixel ratio on phones. Pause rendering when hidden.
6. **Accessible.** Keyboard: arrows or WASD to move through the lineup, Enter or Space to swing, Esc to close a card. Screen readers get the lineup card and the section cards as real DOM, never canvas-only text.
7. **Specs and tests first.** Each feature gets a sub-spec with checkable acceptance criteria, then tests, then code. Lint, build and tests pass before every push.
8. **Original art only.** The pitcher and batter are original, faceless low-poly figures. No real teams, players, logos, uniforms or stadiums.

## Architecture

```
src/content/*            facts (unchanged source of truth)
src/lib/lineup.ts        content -> batting order (pure, unit tested)
src/lib/pitch-physics.ts ball flight: gravity + drag + Magnus (pure, unit tested)
src/lib/mode.ts          Play/Lame preference and default rules (pure, unit tested)
src/app/play/            the ballpark route
src/components/play/     lineup card, at-bat card, mode toggle (DOM)
src/components/ballpark/ R3F scene: field, lights, figures, ball (lazy, client only)
tests/unit/              Vitest
tests/e2e/               Playwright (iPhone 13 WebKit, Pixel 7 Chromium, desktop Chromium)
```

- `/` stays the regular site (Lame mode) so search engines and link previews always get full content.
- `/play` is the ballpark. It renders the lineup card and section cards as plain DOM first, then mounts the 3D field on top when WebGL and the mode rules allow it.
- A small pre-paint script on `/` sends returning Play-mode visitors to `/play` (spec 08). First-visit default is decided in spec 08 after Cameron has seen the field.
- The 3D scene never owns content. It reads the batting order from `lineup.ts` and tells the DOM which at-bat is open.

## Test plan (every feature)

- **Unit (Vitest):** pure logic in `src/lib` and content mapping. `npm test`.
- **E2E (Playwright):** `npm run test:e2e`. Projects: `iphone` (iPhone 13, WebKit), `android` (Pixel 7, Chromium), `desktop` (1440x900, Chromium). Every user flow runs in Play and Lame mode.
- **Screenshots:** before pushing, capture each touched view at all three viewports in both modes and review them by eye. Store nothing generated in the repo.
- **Gate:** `npm run lint && npm run build && npm test` must pass before a push. E2E must pass wherever browsers can be installed (see the log for environment notes).

## Sub-specs

| # | Spec | Status |
| --- | --- | --- |
| 00 | [Test harness](00-test-harness.md) | done |
| 01 | [Batting order from content](01-lineup.md) | done |
| 02 | [Pitch physics](02-pitch-physics.md) | done |
| 03 | [Play/Lame mode and the /play shell](03-mode-and-play-shell.md) | done |
| 04 | [Lame mode mobile polish](04-lame-mobile-polish.md) | done |
| 05 | [Ballpark scene: field, lights, camera, figures](05-ballpark-scene.md) | todo |
| 06 | [The at-bat: pitch, tap to swing, hit to section](06-at-bat.md) | todo |
| 07 | Ball unspools into the section card (transition) | todo, spec not written |
| 08 | Play by default and the pre-paint redirect | todo, spec not written |
| 09 | Scoreboard with real numbers, plus an iOS/Android performance pass | todo, spec not written |
| 10 | Infield dirt sandbox page (falling sand) | todo, spec not written |
| 11 | Kick dirt onto the home page text (toggle, off by default) | todo, spec not written |
| 12 | Easter egg: Home Run Derby, playable | todo, spec not written |
| 13 | Easter egg: the unbeatable minimax on the scoreboard | todo, spec not written |
| 14 | Easter egg discovery: command menu entries and a secret sequence | todo, spec not written |

## Next session starts here

1. Read this file, `docs/polish-log.md` (newest entry) and `PROMPT.md` if you have it. Run `npm ci`, `npm test` and `npm run build` for a baseline.
2. Work on **spec 05, the ballpark scene**. Its acceptance criteria and test plan are written. Write its e2e tests first (canvas present in Play, absent with reduced motion, lineup still opens a card), then build `src/components/ballpark/` with React Three Fiber, mounted from `src/components/play/play-page.tsx` behind `resolveMode()`.
3. The SVG field in `play-page.tsx` is the fallback and the loading state. Match its composition (camera behind home plate, foul lines, mound, wall) so the swap from SVG to 3D is seamless.
4. Keep `/play` working at every commit: the DOM lineup card must still open every section if the scene fails to load. Nothing half-built goes live: keep the scene behind a flag until it meets every criterion in spec 05.
5. If Playwright's browser download is blocked, use `PW_CHROMIUM_PATH` (see the polish log). The `iphone` WebKit project needs a machine with `npx playwright install`.
6. Before finishing, mark 05's status here, refine spec 06, and rewrite this section for the next session.
