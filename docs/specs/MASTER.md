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
src/lib/minimap.ts         map projection, coastline, picking, ground colours (pure, unit tested)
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
| 11 | [Land in the world: instant arrival screen, funny honest lines, quick links](11-land-in-the-world.md) | done |
| 12 | Sand sandbox page (falling sand) | todo, spec not written |
| 13 | Drop sand onto the home page text (toggle, off by default) | todo, spec not written |
| 14 | Easter-egg games playable in the world (e.g. the real Tic-Tac-Toe minimax at a table) | todo, spec not written |
| 15 | Easter-egg discovery: command menu entries and a secret sequence | todo, spec not written |
| 16 | [Website mode: a paragraph, the résumé, then project after project](16-website-mode.md) | done |
| 17 | [Touch joystick for phones](17-touch-joystick.md) | done (needs a real iPhone check) |
| 18 | [Minimap](18-minimap.md) | done |
| 19 | [Engineering review](19-engineering-review.md) | in progress (every session adds to it) |
| 20 | Load speed: measure first load on a phone profile, set a budget, warm the world chunk from the website, compile shaders behind the arrival screen | todo, spec not written |
| 21 | The arcade: original mini games (a flappy flyer, a kart racer, an invaders shooter), each lazy-loaded; first big build after spec 20 | todo, spec not written |
| 22 | The boat: free sailing round the islands with a sea camera, and a fishing game (after Version 1) | todo, spec not written |
| 23 | Camera and controls: tighter follow, pulled back, pinch zoom out further, joystick on one side and the other hand looks around | todo, spec not written |
| 24 | Islands: the themed islands and fast travel between them (after Version 1) | todo, spec not written |

## Vision, from Cameron (session 5 live review, Dec 22, 2026)

Session 5 walked through the world with Cameron while he played `/play` on his iPhone. Each line is his decision, with his words where he gave them. Later sessions follow this section over older notes.

- **The look is right. Keep it.** "the current look and feel of it is actually beautiful." Polish builds on it; nobody restyles it.
- **No rewrite in Rust/WASM.** He asked; the answer from the numbers is no. The world chunk is about 240 KB gzipped (three.js) and loads only after Play is tapped; the rest is shader compile and building the island on the first frame. None of that is compute WASM would speed up. He agreed: "Yeah, I don't think so either. It's actually pretty quick now that I'm replaying it." Speed work is spec 20.
- **The game must be impossible to miss.** "right now it's like you barely can tell it's there. It's like a link in the top of my nav bar ... if someone skipped that it would be a pretty big shame." So `/` drops visitors straight into the world (spec 11), with:
  - an instant arrival screen, plain HTML, shown before any 3D code arrives: sky colours, a small animation, a progress bar tied to real loading steps;
  - funny, honest lines that rotate, in his spirit: "no you're not getting hacked, yes this is my portfolio, don't worry, it's loading in the background";
  - from the first second: Take me to the website, Résumé (PDF), GitHub and contact; if loading runs long (about 6 s), the website button grows and says the website loads instantly;
  - crawlers and link previews still get the full website; reduced motion, no WebGL and a stored website choice skip the world.
- **Minimap.** "I do not like the fact that there's no like mini map." Built in session 5 (spec 18).
- **Touch joystick.** DS-style floating thumbstick, bottom right, flat knob, edge runs. Built in session 4 (spec 17).
- **Mini games and an arcade.** "we need to add some goofy mini games into it, like one of them is Flappy Bird, one of them is Mario Kart. one of them is like space invaders. We need to have an arcade." Built as our own original games in those genres, with our own names, art and sound, never copies (spec 21).
- **A boat.** "go off the island and get inside of a boat and then you get into a fishing mini game, but you can also just free search around the island inside of the boat." (spec 22)
- **Engineering standard.** "treating this like we're not fucking around." Spec 19 holds the standard and the running list of findings.
- **Islands.** "Several but one main island." The main island holds almost everything: the biggest, best project and the résumé. Other islands each have their own theme and "nothing to do with like professional work": an arcade island with the games, a GitHub island ("a huge repository of my GitHub"), a blogging island, and an island of fun things to play with on a phone. Decide the themes now; build them after Version 1. Travel between islands starts as fast travel ("it'll just literally just drop you off at the next island"), so no boat is needed for it (spec 24).
- **Arcade first.** "Arcade." It is the first big build after load speed (spec 21).
- **The boat later.** "Free roaming with the point" meant the boat. It comes later, with "the whole boating system with the cameras", so it feels like a classic GameCube-era adventure game at sea (spec 22).
- **Sky.** Daytime for now. Later idea: a sunrise, or the sky matching the visitor's local time.
- **Camera.** "a little not floaty. I want it attached on the character well. I want it back a little bit from where it's at now. You should be able to zoom out via pinching." Free look is a maybe for later (spec 23).
- **Controls.** "I'm feeling a little good on the joystick in the right hand and then just allowing users to flip it to the left maybe if you'd like, and having the camera just be the other hand if you're just not touching the joystick, it'll use the camera." So the joystick lives on one side (right by default, flippable to the left), and a drag with the other hand turns the camera. This changes spec 17's "touch anywhere to move the joystick there" (spec 23).

### Version 1 is done when (draft, shown to Cameron on Dec 22; not yet agreed)

1. Opening the site on a phone drops you straight into the world, with no website flash first.
2. A loading screen shows within a second, with funny honest lines and a progress bar that tracks real loading.
3. Website, Résumé, GitHub and Email are tappable from the first second; past 6 seconds the website button grows.
4. "Take me to website mode" is visible at all times, and website mode is one paragraph, the résumé, then project after project.
5. Every project, the résumé printer, the About note and the mailbox are places you can walk to and open, with only real facts.
6. On phones you move with the joystick or by tapping, the minimap shows where you are, and tapping it takes you anywhere.
7. An arcade holds at least one original mini game that works on touch and loads only when opened.
8. Sound is off by default and turns on with one tap.
9. It runs smoothly on a real iPhone and a real Android phone, and the world is ready within a measured load budget.
10. Search engines, link previews, reduced motion and phones with no 3D all get the full website.
11. Lint, build and every test pass, and no "Needs Cameron" item is open.

The order to get there: spec 11 (done), spec 20 load speed, spec 19 fixes, spec 23 camera and controls, spec 09 sound, spec 21 arcade, spec 07 and 06 finishing touches, Cameron's real-phone check. After Version 1: spec 24 islands with fast travel, spec 22 the boat. Since the camera answers came in this session, spec 23 sits before the arcade; Cameron can swap them.

## Arrival and website mode (Cameron, Dec 22, 2026)

> "Drop them off in the middle of nowhere in this 3-D world that's got different environments and looks like a game almost ... it should still be super simple so that an employer can easily hire me ... there should be a blatantly obvious, hey, please take me back to website mode and it'll be stupid simple, just like a paragraph. Here I am. here's my resume, and then what I built, what I built, what I built."

- **Arrival:** visitors land straight in the world (spec 11 moves `/` there), dropped from the sky into the middle of the island like arriving on another planet. The red mesa biome is the "Mars" corner. Short text guides them; sound is off until they turn it on (spec 09).
- **Website mode** (the old "Lame mode"): an always-visible "Take me to website mode" button. Website mode becomes one short paragraph, the résumé, then project after project (spec 16). It is also the fallback for reduced motion, no WebGL, slow devices and crawlers, and stays server-rendered.
- **The growing language:** [`WORLD.md`](WORLD.md) names every building block (biomes, places, motions, materials, camera moves). Every session adds or sharpens one form, polishes one, and cuts one into its Graveyard, then keeps this file in step.

## Next session starts here

Session 5 (Dec 22, 2026) was a live review with Cameron on his phone. Read "Vision, from Cameron" above first, including the Version 1 draft. Shipped, live on main:

- **Spec 11, land in the world.** A first-time player who opens `/` goes straight to `/play` before anything paints, and sees an instant arrival screen with funny honest lines, a real progress bar and the way out (website, résumé, GitHub, email) from the first second. Crawlers, reduced motion, no WebGL, `#section` links and a stored website choice stay on the website.
- **Spec 18, minimap.** Corner map and a big map to travel by.
- **Spec 19, engineering review.** First fixes in; the findings table lists what's left.

Do these, in order. Per the budget in PROMPT.md, take one item, finish it, hand off and stop.

1. Read this file (Vision first), `WORLD.md` and the newest entry in `docs/polish-log.md`. `npm ci && npm test && npm run build`.
2. **Spec 20, load speed.** Measure first load on a phone profile (Playwright with CPU and network throttling: time to the arrival screen, to `engine`, to `ready`). Write the budget into the spec, then make it faster: warm the world chunk from the website, look at what blocks `ready` (the environment map, shadow maps, physical materials, building the island), and precompute what can be. Keep the look exactly.
3. Spec 19 findings 4 to 7, and finding 10 (the site URL behind link previews and the sitemap) once Cameron confirms the live address (finding 4, the website's old WebGL hero, is now only seen by website visitors: remove it).
4. **Spec 23, camera and controls,** from Cameron's answers in Vision: tighter follow, pulled back a little, pinch zoom out further; joystick fixed on the right (a setting flips it left), the other hand drags to turn the camera, pinch still zooms. Write testable values (distance, height, follow stiffness, zoom range) into the spec first.
5. Spec 09 sound, then spec 21 the arcade.
6. Keep the `WORLD.md` ritual: add one form, polish one, cut one.
7. Testing: WebKit still can't download here. Chromium: `npm i @sparticuz/chromium` in a folder outside the repo, run `node -e "require('@sparticuz/chromium').default.executablePath().then(console.log)"` there once to unpack `/tmp/chromium`, then `PW_CHROMIUM_PATH=/tmp/chromium npm run test:e2e -- --project=android --project=desktop`. After a rebuild, stop the old server on port 3100 (`fuser -k 3100/tcp`) or the tests load stale chunks. Tests that visit `/` for the website must store the website choice first (`localStorage cp-mode = lame`), or spec 11 sends them to the world. Pushing needs the repo attached to the session with push access.
