# Rules

What must stay true whatever is being built, for every kind of session. A session that would break a line here stops and says so.

## Always

1. **Every word is true.** Facts come from `src/content`, the résumé PDF or public code. If a fact is missing, leave it out and put it under "Needs Cameron" in the log.
2. **Nothing personal about Cameron in the world**, and no baseball theme (D5). The only exceptions are the four lines he chose himself (D31). No other quotes of his go on the site.
   **Nothing about Cameron's work, anywhere** (D32): the site, the resume, this repo, commit messages, any other repo or demo. Only that he is a Software Engineer at Knowledge Based Systems, Inc., "RAG", and the technologies and frameworks he uses. No project, client, colleague or product names, and no hints at them.
3. **The look stays** (D12). Build on it. A restyle needs Cameron.
4. **Website mode is always one tap away and always complete.**
5. **Original art, names and sound only** (D11).
6. **No new service, account, tracker, cost or paid asset.** A new dependency needs a reason in the log and must fit the budget.
7. **The repo is public.** No secrets, no private details, nothing about Cameron's plan, budget or life outside this work.

## Protected behaviour

These work today. The test in the right column fails if one stops working. Never delete, skip or loosen one. If a decision changes the behaviour, change the test in its own commit and name the decision (D-number) in the message.

| What a visitor can count on | Guarded by |
| --- | --- |
| `/` sends a capable first-time visitor to the world before anything paints. Everyone else gets the website | `arrival.test.ts`, `arrival.spec.ts` |
| Four exits on the loading screen from the first second, even before the page's script has loaded | `arrival.spec.ts` |
| The website button is always visible in the world, and the choice is remembered | `play.spec.ts` |
| Every place opens the real content by tap, keyboard or the list | `play.spec.ts`, `world.test.ts` |
| Every string in the world comes from `src/content` | `world.test.ts` |
| No moment before a card is longer than 1.2 s, and a tap skips it | `beats.test.ts`, `store.test.ts` |
| Walking stays on the island and out of landmarks | `walk.test.ts` |
| A walk to open ground always gets there | `route.test.ts`, `world.spec.ts` (400 walks) |
| The camera keeps its distance: the wide opening shot plays once | `world.spec.ts`, `controls.spec.ts` |
| A still tap walks or opens. A drag never does. One hand moves while the other looks | `joystick.test.ts`, `touch-gestures.test.ts`, `controls.spec.ts` |
| The camera never lags behind the explorer, and never ends up inside a landmark | `camera.test.ts` |
| A first visit is shown the controls and the way to website mode, once, clear of the joystick and the website button, and one press closes it | `welcome.spec.ts`, `loop-arrow.test.ts` |
| The sea has no wall: the explorer wades in, swims, and a tap brings them back | `water.test.ts`, `world.spec.ts` |
| Holding the mouse and dragging looks around, and a click still walks. The view reaches the sky | `controls.spec.ts`, `camera.test.ts` |
| On a phone one thumb steers while the other jumps | `controls.spec.ts` |
| The beach ball can't be lost, stuck or thrown out of the world | `ball.test.ts` |
| The space bar jumps, once for each press, as high on a slow screen as on a fast one | `jump.test.ts`, `models.test.ts`, `controls.spec.ts` |
| The models are put together the right way round | `models.test.ts` |
| The joystick can switch sides, and the side is remembered | `stick-side.test.ts`, `controls.spec.ts` |
| The sky starts at the visitor's own hour, and never asks where they are | `sky-time.test.ts`, `sky.spec.ts` |
| One whole turn of the clock is one whole day. Both clocks show the same time, and turning one never turns the view or walks the explorer | `clock.test.ts`, `clock.spec.ts` |
| Nothing of the code lens shows or downloads before its button is pressed. The code it shows is the code that draws the piece. Closing it puts back the view and the numbers, in one tap that does nothing else | `code-lens.test.ts`, `code-lens.spec.ts` |
| With a part's code open on an upright phone, the whole windmill stays in view above it, however long its blades | `code-lens.test.ts`, `code-lens.spec.ts` |
| The music follows the clock as it turns | `island-sound.test.ts`, `music.test.ts` |
| However fast the clock is spun, the light never flashes: at most 1.5 days pass in a second | `time-of-day.test.ts`, `clock.test.ts` |
| The map lists every place as a 44 px button, and the world stops drawing behind it | `minimap.spec.ts` |
| Reduced motion, no WebGL and weak devices get every place with no 3D | `mode.test.ts`, `play.spec.ts` |
| The website is server-rendered with every project in order, and never scrolls sideways at 390 px | `website.spec.ts`, `smoke.spec.ts` |
| Name, role and the Resume button are on the first screen, phone and desktop | `paper.spec.ts` |
| Every place on the real island is a flat piece on the paper one, in the same spot, and pressing it leads to its section. Back works afterwards | `paper.test.ts`, `paper.spec.ts` |
| Nothing on the website moves with the scroll. With reduced motion, the island doesn't move at all. With script off, the page is complete | `paper.spec.ts` |
| The website loads no 3D engine, and the world doesn't load the website | `paper.spec.ts` |
| Body text on the website has 7 to 1 contrast or better, everything else 4.5 to 1 | `paper.test.ts` |
| A new place moves no other place, and no scenery outside its own spot and trail | `parts.test.ts` |
| Nothing of a game downloads before its cabinet opens. Closing one returns you to where you were, with nothing left running | `arcade.spec.ts` |
| A game that won't start says so, and everything around it carries on | `arcade.spec.ts`, `arcade.test.ts` |
| Every game starts with the keyboard alone, fits 320 × 568 and 844 × 390, and closes with no errors | `arcade-games.spec.ts` |
| A game of this repo is silent while it's paused or switched off, and heard again after a phone call | `games/sound-switch.test.ts` |
| Pressing Play on the piano is asking to hear it. The island's own music goes silent while it is open, and the island's sound stays as the visitor left it | `piano.spec.ts`, `island-sound.test.ts` |
| The piano floats over a living island with every other button gone. Escape goes back one thing at a time, and closing it from there leaves nothing changed | `piano.spec.ts` |
| Paper that has been played reads back the same notes at any frame rate, with none left hanging | `games/piano.test.ts` |
| A copied game is exactly the file its own repo builds | `arcade.test.ts` |
| No sound, and nothing of it downloaded, before a tap. The choice is remembered, and a hidden tab is silent | `sound.spec.ts` |
| A butterfly lands only on someone who has stood still for ten seconds, and leaves at their first step | `butterfly.test.ts`, `toys.spec.ts` |
| The soft serve coils because of how far it falls, never goes through its cone, and works with one finger or the keyboard alone. Closing it gives back the view | `soft-serve.test.ts`, `toys.spec.ts` |
| A toy clears its own circle and moves nothing else on the island | `toys.test.ts` |
| Every page shows a picture and its own address when it is shared | `paper.spec.ts` |

## What checks it

| Check | When | Can a session wave it through? |
| --- | --- | --- |
| Lint, types, unit tests, known vulnerabilities, and the browser tests on Safari's engine, Android and desktop (`.github/workflows/check.yml`) | every push | It can't fake the result. Until Cameron turns on the release hold (spec 25), a red result reaches visitors, so check it after every push |
| The live site: pages, projects, link previews, sitemap (`live.yml`, `npm run live`) | after each release | no |
| Leaked secrets (GitHub's own scanning and push protection, already on) | every push | no |
| Size, unused code, and before-and-after pictures | `npm run check` and every push. The pictures are `npm run look`, for sessions only: GitHub's machines draw too slowly | no |
| Fresh eyes: a subagent on every piece, a director every few sessions | before a push, and in the schedule | no |

## Limits

`npm run budget` checks these against `budgets.json`. Conditions: production build, Chromium, 1440 × 900, nothing cached. A KB is 1000 bytes. Drawing counts every pass of a frame, shadows included. Sizes are what goes over the network (gzipped). They are the same on every machine, which is why they are the gate. Times aren't, so times are only compared before and after on one machine, and on a real phone.

| What | Measured Dec 22, 2026 | Limit |
| --- | --- | --- |
| Script for `/play` until it is ready | 557 KB, then 493 KB once the old website's 3D was gone | 560 KB now. Spec 20 sets the limit to its result plus 5% |
| Biggest chunk (three.js) | 238 KB | 245 KB |
| Script for the website | 221 KB, no three.js | 232 KB, no three.js |
| Draw calls at the landing spot | 174, and 196 with the big land | 201, with every Version 1 feature in |
| Triangles at the landing spot | 296,400, and 296,100 with the big land | 331,000 |
| A game or playable before it is opened | 0 KB | 0 KB (`arcade.spec.ts`) |
| A game or playable once opened | tic-tac-toe 27 KB, the others less | 40 KB (`arcade.test.ts`, `arcade-games.spec.ts`). Undead Horizon is its own page and isn't counted |
| Touch targets | met | 44 × 44 px or more |

The first drawing numbers here (152 and 184,000) missed most of a frame: three.js draws in several passes and reports only the last. Counted properly, the same frame was 194 and 301,000 before the new camera too, so nothing got heavier. The limits keep the same 10% of room.

The 10% of room in draw calls and triangles is a starting point to keep new things honest, not a measured limit of any phone. Spec 29's phone reading decides whether it is right.

## Engineering

- Pure, typed logic in `src/lib` with unit tests. Components stay thin.
- One source of truth for each fact, constant and rule. A number that isn't obvious gets a name and a reason.
- No dead code. Delete what a change makes unused, in the same change.
- No new geometry, material or object inside a frame loop.
- Small commits that say why. Each one builds.
- Keyboard, screen reader and reduced motion are part of the feature, not a later pass.
