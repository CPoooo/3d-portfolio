# Master plan: Version 1

This file says where the site is going, what finished means, and what comes next. It is the only place that holds status.

| File | Holds | Who follows it |
| --- | --- | --- |
| **MASTER.md** (this) | Direction: the finished state and the order to get there | everyone, first |
| [`../RULES.md`](../RULES.md) | What must never break, the limits, and how each is proven | everyone |
| [`../roles/`](../roles/) | One short prompt per kind of session: build, director, caretaker, security | the session doing that job |
| `NN-name.md` here | One piece: outcome, design, checks, risks | the session building it |
| [`WORLD.md`](WORLD.md) | The names of everything in the world | anyone touching the world |
| [`../DECISIONS.md`](../DECISIONS.md) | What Cameron decided, in his words | anyone about to change direction |
| [`../BACKLOG.md`](../BACKLOG.md) | Ideas and bets that are not in Version 1 | director sessions |
| [`../polish-log.md`](../polish-log.md) | What each session did | the next session reads the newest entry |
| [`archive/`](archive/) | Finished specs. History, not instructions | code comments point here by number |

If two files disagree: Cameron's newest words, then DECISIONS, then this file, then RULES, then the spec. Fix the loser in the same commit.

## The direction, in a sentence

A stranger lands on a small, beautiful island on their phone, plays with real work instead of reading about it, pulls a lever that shows the island being directed into existence commit by commit, and leaves knowing who built it and how to hire him.

Three feelings, in order: *this is lovely*, *wait, it actually works*, *who is this guy?*

## Version 1 is finished when

Each line is true or false, and names what proves it. **[x]** is proven on main.

| | Statement | Proof |
| --- | --- | --- |
| [x] F1 | Opening `/` on a capable phone goes straight to the world with no flash of the website. | `arrival.spec.ts` |
| [x] F2 | The loading screen has honest lines, a real progress bar and four working exits from the first second. After 6 s the website button grows. | `arrival.spec.ts` |
| [x] F3 | "Website mode" is on screen at every moment in the world, and it is one paragraph, the résumé, then project after project. | `play.spec.ts`, `website.spec.ts` |
| [x] F4 | Search engines, link previews, reduced motion and phones with no 3D get the full website. | `arrival.test.ts`, `website.spec.ts` |
| [x] F5 | The minimap shows where you are and takes you to any place. | `minimap.spec.ts` |
| [ ] F6 | The camera is attached to the character, sits back, zooms by pinch, and turns with the hand that isn't on the joystick. The joystick can switch sides. | specs 07 and 17 |
| [ ] F7 | The website loads no 3D code. The world stays inside the download, draw and set-up limits in RULES, which are set from measurements in spec 20. | `npm run budget` |
| [ ] F8 | The arcade holds tic-tac-toe with settings, playable to the end by touch, mouse and keyboard. None of it loads before it is opened. | spec 21 |
| [ ] F9 | **Pulling the lever un-builds the island through its real commits to bare ground, and builds it back.** Every stop's hash, date, author and message match git. | spec 26 |
| [ ] F10 | **At the Todo API's place you send a request, good or bad, and see the answer the project's own validation rules give.** | spec 27 |
| [ ] F11 | Undead Horizon can be played from the arcade: inside it if the experiment passes, otherwise in its own tab. | spec 21 part C |
| [ ] F12 | Sound is off until one tap, and that tap is remembered. | spec 09 |
| [ ] F13 | Every claim on the site is backed by public code or the résumé, and every link opens for a stranger. | spec 28 |
| [ ] F14 | On Cameron's iPhone and one Android phone, `/play?stats=1` shows a middle frame rate of 50 or more over a 30-second walk, with no second below 30. Low Power Mode is off, because it caps Safari at 30. | the phone check, spec 29 |
| [ ] F15 | Three developers who had never seen it tried it cold, and it passed the test in spec 29. | the stranger check, run by Cameron |
| [ ] F16 | A small robot shows when the site last looked after itself and what changed, from the real history. | spec 30 |
| [ ] F17 | Every check on GitHub is green, no spec has an open item, and Cameron has said "that's Version 1". | GitHub, and his words |

Why 50 in F14: phones draw 60 times a second, and one missed frame in six is about where walking stops feeling smooth. Nobody has measured a real phone yet. The first reading on Cameron's phone goes in spec 29. If it is below 50, reaching it is the work, and lowering the number needs his yes.

Not in Version 1: more islands and fast travel, the boat and fishing, a kart racer, a blog island, falling sand, weather and time of day. They wait in [BACKLOG](../BACKLOG.md). Something new gets in only by replacing something.

## The schedule

Goal (D25): finish Version 1 on Dec 22 and leave no nightly builds behind. The main chat starts the next row that is ready with: "Follow the prompt in this row, for this item."

| # | Role and prompt | Item | Must be true first | True after |
| --- | --- | --- | --- | --- |
| 0 | build | [07](07-character-and-camera.md), [17](17-touch-joystick.md) Camera and controls | | F6. The framing everything else is judged in is settled |
| 1 | [build](../roles/build.md) | [25](25-safety-net.md) Safety net | 0 is on main | Damage to behaviour, looks or size is caught before a visitor sees it |
| 2 | [build](../roles/build.md) | [20](20-load-speed.md) Load speed | 1: size and looks are measured by a script | F7. Later features have a budget to stay inside |
| 3 | [build](../roles/build.md) | [26](26-rewind-lever.md) part A: the island in named parts | 1: pictures prove the split changed nothing | A new building is one new file |
| 4a | [build](../roles/build.md) | [21](21-arcade.md) parts A and B: arcade, tic-tac-toe | 3, and the game's commit is agreed | F8, and the frame that 6b and 8a reuse |
| 4b | [build](../roles/build.md) | [26](26-rewind-lever.md) part B: the history from git, and photos | 3 | Facts and photos for every stop, checked against git |
| 5 | [director](../roles/director.md) | First look, rows 0 to 4 | 4a and 4b are merged | Fresh eyes on the foundations. First bets |
| 6a | [build](../roles/build.md) | [26](26-rewind-lever.md) part C: the lever | 4b | F9 |
| 6b | [build](../roles/build.md) | [27](27-playable-projects.md) The Todo API you can play with | 4a | F10 |
| 7 | [caretaker](../roles/caretaker.md) | Whatever rows 0 to 6 left untidy | 6a and 6b are merged | Same behaviour, simpler code. The first real entry for the gardener |
| 8a | [build](../roles/build.md) | [21](21-arcade.md) part C: Undead Horizon | 7 | F11 |
| 8b | [build](../roles/build.md) | [30](30-gardener.md) The gardener | 7: there is a real entry to show | F16 |
| 9 | [build](../roles/build.md) | [09](09-sound.md) Sound | 8a and 8b are merged, so everything that makes a sound exists | F12 |
| 10 | [director](../roles/director.md) | Second look, with everything in | 9 | The whole is judged by someone who didn't build it |
| 11 | [security](../roles/security.md) | The audit before Version 1 | 10 | Known exposure, fixed or listed |
| 12 | [build](../roles/build.md) | [29](29-finish.md) Finishing touches | 10 and 11 | No rule is broken. Ready for people |
| 13 | Cameron | [29](29-finish.md) The phone check and the stranger check | 12 | F14, F15 |
| any gap | [build](../roles/build.md) | [28](28-true-words.md) True words. Never beside 6b, which shares `projects.ts` | nothing for the wording fixes. Cameron's answers for the rest | F13 |

Status, newest first. The session that finishes a row updates this line and nothing else in the table:

> **Row 0 is running. Rows 1 to 13 are waiting, in order.**

**Two at once.** Rows with the same number and a different letter may run side by side. They were cut so that they share no source files:

| Pair | The first one owns | The second one owns |
| --- | --- | --- |
| 4a, 4b | `src/arcade/`, one new part, `world.ts`, `src/content/arcade.ts` | `src/content/history*`, `scripts/`, `public/history/`, the proofs in `parts/index.ts` |
| 6a, 6b | `src/components/world/`, `src/lib/history.ts`, `world.ts`, `/history` | `src/playable/`, `place-card.tsx`, `projects.ts` |
| 8a, 8b | `src/arcade/` | one new part, `world.ts`, `src/content/upkeep.json`, the footer |

Each works in its own clone, on a branch named `build/NN-name`. **a** merges first. **b** then rebases, runs the full check again, and merges. Only then does **b** touch the shared documents (this file, the log, WORLD, RULES). If either needs a file the other owns, it waits for the merge. Everything not in this table runs alone.

**What beats the schedule:**

1. Main is red, or the live check failed: the next session fixes that and nothing else.
2. A build session says it fought the code: bring the caretaker forward.
3. A director finds a broken rule: that becomes the next build.
4. A role has nothing worth doing: it says so and ends early.

**If time or budget runs short,** drop 8a first (the game still opens in its own tab), then 9. Never drop 11 once 4a is live.

**After Version 1:** one automatic run stays, a [caretaker](../roles/caretaker.md) once a week. The gardener on the island shows what it did. No other scheduled builds.

**When a database arrives.** There is none, so there is no migration job. The day one is added: each change is a numbered file that is never edited after it ships, it runs on a copy of real data first, the old code keeps working while it runs, and the way back is written before the way forward.

## Architecture

```
src/content/*                facts. The only source of words about Cameron and his work
src/lib/*                    pure, typed, unit tested. No React, no three.js, no DOM
  world.ts places · walk.ts movement · beats.ts moments · minimap.ts · arrival.ts · mode.ts
  gestures and camera (specs 07 and 17) · history.ts (spec 26)
src/components/world/*       the 3D scene. Reads lib and content, owns no facts. Loaded only for play mode
src/components/play/*        the DOM over the scene: rail, cards, map, joystick, arrival screen
src/components/site/*        website mode. Plain HTML, no 3D
src/arcade/*                 the frame around games, and the games (spec 21). Each loads when opened
src/playable/*               projects you can try (spec 27). Each loads when opened
tests/unit, tests/e2e        what must stay true. tests/guard: the checks a builder may not edit (spec 25)
scripts/*                    check, budget, look, links
```

Dependencies point one way: `content` → `lib` → `components`. `lib` never imports a component. A game or playable never imports the world, and the world only knows its id.
