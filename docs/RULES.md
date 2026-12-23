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
| Walking stays on the island and out of landmarks | `walk.test.ts`. Known gap: some walks give up on the way (spec 25 has the evidence and the fix) |
| A still tap walks or opens. A drag never does. One hand moves while the other looks | `joystick.test.ts`, `touch-gestures.test.ts`, `controls.spec.ts` |
| The camera never lags behind the explorer, and never ends up inside a landmark | `camera.test.ts` |
| The joystick can switch sides, and the side is remembered | `stick-side.test.ts`, `controls.spec.ts` |
| The map lists every place as a 44 px button, and the world stops drawing behind it | `minimap.spec.ts` |
| Reduced motion, no WebGL and weak devices get every place with no 3D | `mode.test.ts`, `play.spec.ts` |
| The website is server-rendered with every project in order, and never scrolls sideways at 390 px | `website.spec.ts`, `smoke.spec.ts` |
| Name, role and the Resume button are on the first screen, phone and desktop | `paper.spec.ts` |
| Every place on the real island is a flat piece on the paper one, in the same spot, and pressing it leads to its section. Back works afterwards | `paper.test.ts`, `paper.spec.ts` |
| Nothing on the website moves with the scroll. With reduced motion, the island doesn't move at all. With script off, the page is complete | `paper.spec.ts` |
| The website loads no 3D engine, and the world doesn't load the website | `paper.spec.ts` |
| Body text on the website has 7 to 1 contrast or better, everything else 4.5 to 1 | `paper.test.ts` |
| Every page shows a picture and its own address when it is shared | `paper.spec.ts` |

## What checks it

| Check | When | Can a session wave it through? |
| --- | --- | --- |
| Lint, types, unit tests, known vulnerabilities, and the browser tests on Safari's engine, Android and desktop (`.github/workflows/check.yml`) | every push | It can't fake the result. Until Cameron turns on the release hold (spec 25), a red result reaches visitors, so check it after every push |
| The live site: pages, projects, link previews, sitemap (`live.yml`, `npm run live`) | after each release | no |
| Leaked secrets (GitHub's own scanning and push protection, already on) | every push | no |
| Size, unused code, and before-and-after pictures | `npm run check` once spec 25 is in, then every push | no |
| Fresh eyes: a subagent on every piece, a director every few sessions | before a push, and in the schedule | no |

## Limits

Conditions: production build, Chromium, 1440 × 900, nothing cached. Sizes are what goes over the network (gzipped). They are the same on every machine, which is why they are the gate. Times aren't, so times are only compared before and after on one machine, and on a real phone.

| What | Measured Dec 22, 2026 | Limit |
| --- | --- | --- |
| Script for `/play` until it is ready | 557 KB, then 478 KB after spec 31 | 560 KB now. Spec 20 sets the limit to its result plus 5% |
| Biggest chunk (three.js) | 242 KB, then 276 KB after spec 31: only the world uses it now, so the bundler put its React layer in the same file | 245 KB, over since spec 31. The total fell by 81 KB. Spec 20 splits it or sets a new limit |
| Script for the website | 216 KB, no three.js | 280 KB (`paper.spec.ts`) |
| Draw calls at the landing spot | 152 | 170, with every Version 1 feature in |
| Triangles at the landing spot | 184,000 | 200,000 |
| A game or playable before it is opened | none yet | 0 KB |
| A game or playable once opened | none yet | 40 KB. Undead Horizon is its own page and is measured in spec 21 |
| Touch targets | met | 44 × 44 px or more |

The 10% of room in draw calls and triangles is a starting point to keep new things honest, not a measured limit of any phone. Spec 29's phone reading decides whether it is right.

## Engineering

- Pure, typed logic in `src/lib` with unit tests. Components stay thin.
- One source of truth for each fact, constant and rule. A number that isn't obvious gets a name and a reason.
- No dead code. Delete what a change makes unused, in the same change.
- No new geometry, material or object inside a frame loop.
- Small commits that say why. Each one builds.
- Keyboard, screen reader and reduced motion are part of the feature, not a later pass.
