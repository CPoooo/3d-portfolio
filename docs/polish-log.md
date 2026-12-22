# Polish log

A dated diary of each polish session. The plan lives in [`docs/specs/MASTER.md`](specs/MASTER.md); this file records what happened.

## Concept

**Picked: Night Game.** The portfolio is a ballpark at night. The visitor bats, Cameron pitches, and every part of the work comes in as a pitch. The lineup card is the menu, the pitches fly with real physics (gravity, drag, Magnus), one tap swings, and Lame mode is the regular site. Full shortlist of 12 concepts, what was dropped and why, is in MASTER.md. Searches on Dec 22, 2026 found plenty of overworld, car, terminal, OS-desktop, planet, TV and receipt portfolios, and no batting or ballpark one.

Why: it is personal without any "about me" copy, it shows engineering (the physics is real and tested) instead of claiming it, and it needs one tap, which suits a phone.

## 2026-12-22 · Session 1 · Concept, specs, tests, the lineup, and a phone fix

**Theme:** plan the whole thing properly, then ship the first working stage.

### Shipped live first (Cameron asked for it ASAP)
- **Personal copy cut to one line.** Removed the "Off the record" and "for devs" asides, the Now list and two of three About paragraphs, from the site and the README. About is now "I build software end to end: data models, APIs, auth and interfaces." Nothing on the site or in the README mentioned Rocky.
- **Phone layout bug.** At 390px the page was 454px wide, so phones zoomed out and the menu button sat off-screen. Two causes: the nav's GitHub/LinkedIn/Résumé links never hid (`buttonVariants`' `inline-flex` beat `hidden`), and single-column grids couldn't shrink below long cover URLs. Fixed both at the source. Verified no sideways scroll on `/`, `/projects` and two case studies.

### Then, on claude/polish and merged to main
- `docs/specs/MASTER.md` plus sub-specs 00 to 06 (05 and 06 written, not built).
- Test harness: Vitest (`npm test`, 28 tests) and Playwright (`npm run test:e2e`, iPhone 13 WebKit, Pixel 7 Chromium, 1440 desktop).
- `src/lib/lineup.ts`: content becomes a batting order of 8 at-bats. A test checks every string against `src/content`, so the game can't invent anything.
- `src/lib/pitch-physics.ts`: ball flight with gravity, drag and Magnus lift (Nathan's lift fit). Tests check backspin holds a fastball up, topspin drops a curveball, a slider breaks sideways, a knuckleball doesn't, and every pitch reaches the plate in 0.35 to 0.6 s.
- `src/lib/mode.ts`: Play/Lame rules (Lame for reduced motion, no WebGL, Save-Data, 2 GB or 2 cores) and storage that never throws.
- `/play`: a night ballpark drawn in one SVG, a paper lineup card with every at-bat as a 56px button, and an at-bat card (bottom sheet on phones) with the real content and a link to the same thing on the regular site. A Play/Lame toggle, remembered in `localStorage`.
- A "Play" pill in the nav on every screen size and a "Night game" entry in the ⌘K menu.

### Before / after
- Phone `/`: before, the page was zoomed out with the Résumé button cut off and no menu button. After, it fits, with CP, Play, email and menu in the bar.
- `/play` is new. Reviewed at 390x844, 412x915 and 1440x900: no overflow, the card reads well, the sheet works with thumb and Esc.

### Verification
- `npm run lint`, `npm run build`, `npm test`: pass.
- `npm run test:e2e`: 17 passed, 1 skipped (phone-only check on desktop) on the `android` and `desktop` projects. The `iphone` (WebKit) project could not run here because this sandbox blocks Playwright's browser download; Chromium came from the `@sparticuz/chromium` npm package via `PW_CHROMIUM_PATH`. Run `npx playwright install` and `npm run test:e2e` on a normal machine to cover WebKit.

### Reverted
- A first CSS-only field (rotated squares and blurred bars). The light-tower bars looked like loading skeletons; replaced with the SVG field.

### Next, ranked by impact
1. Spec 05: the 3D ballpark scene on `/play`, lazy-loaded, DOM lineup still on top.
2. Spec 06: the at-bat (pitch, one-tap swing, ball out to the card).
3. Hero on phones: the 3D orb sits behind the headline and the subline loses contrast; the hero's LinkedIn icon wraps onto its own row.
4. Spec 08: Play by default with a pre-paint redirect, after Cameron has seen the field.
5. Specs 10 to 14: infield-dirt sandbox, dirt on text, Home Run Derby, minimax on the scoreboard, Easter-egg discovery.

### Needs Cameron
- **Next.js security update.** `next build` warns that Next.js 16.4.0 has known vulnerabilities, and `npm audit` lists critical advisories for it. Upgrading the framework is your call; nothing was changed. The build's own suggestion is `next upgrade --agent=security`.
- The site doesn't say you pitched in college, so the ballpark never claims it. If you want one true line about that (for example on the scoreboard in spec 09), give me the exact words.
