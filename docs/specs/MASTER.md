# Master plan

Where the site is going, what stands where, and what comes next. It is the only place that holds status.

| File | Holds | Who follows it |
| --- | --- | --- |
| **MASTER.md** (this) | Direction, the state of every piece, and the order | everyone, first |
| [`../RULES.md`](../RULES.md) | What must never break, the limits, and how each is proven | everyone |
| [`../roles/`](../roles/) | One short prompt per kind of session: build, director, caretaker, security | the session doing that job |
| `NN-name.md` here | One piece: outcome, design, checks, risks | the session building it |
| [`WORLD.md`](WORLD.md) | The names of everything in the world | anyone touching the world |
| [`../DECISIONS.md`](../DECISIONS.md) | What Cameron decided, in his words | anyone about to change direction |
| [`../BACKLOG.md`](../BACKLOG.md) | Ideas and bets nobody is building | director sessions |
| [`../polish-log.md`](../polish-log.md) | What each session did | the next session reads the newest entry |
| [`archive/`](archive/) | Finished specs. History, not instructions | code comments point here by number |

If two files disagree: Cameron's newest words, then DECISIONS, then this file, then RULES, then the spec. Fix the loser in the same commit.

## The direction, in a sentence

A stranger lands on a beautiful island on their phone, wants to see what is over the hill, plays with real work instead of reading about it, and leaves knowing who built it and how to hire him.

Three feelings, in order: *this is lovely*, *wait, it actually works*, *who is this guy?*

**Since Dec 28 the island leads** (D41): bigger, freer, with someone to meet and something to do wherever you go. What is left of Version 1 comes after it, and is listed further down so that it isn't forgotten.

## Every piece, and where it stands

**The rule that keeps this true: whoever joins a piece to main changes its row here in the same pull request.** One line, nothing else to remember. States: **live**, **joining** (finished, going in or waiting its turn), **building**, **next**, **waiting** (on what), **parked**.

Places are ground units from the middle of the plaza: right, then toward the camera.

### On the island

| Piece | What a visitor gets | Where | State | Spec |
| --- | --- | --- | --- | --- |
| Home plaza | The places that hold the work: resume printer, note on a pole, mailbox, and one landmark for each project | 0, 0 | live | [01](archive/01-places.md), [08](archive/08-place-interactions.md) |
| Arcade | Seven games in one frame | 2, -17.5 | live | [21](21-arcade.md) |
| Clock and sky | Turn the day by hand. Light, sea, lamps and music follow | -2, 3 | live | D38 |
| Music and sound | Slow Boat, a sound for each surface, off until one tap | everywhere | live | [33](33-music.md), [09](09-sound.md) |
| Windmill made of code | Touch it and it turns into the code that draws it | 14.7, 2.8 | live | [40](40-code-lens.md) |
| Off the edge | Swim, run, jump, look up at the sky, kick a beach ball | the shore | live | [41](41-open-island.md), stage 1 |
| Butterfly and soft-serve cart | Stand still and it lands on you. Pour ice cream that coils by itself | 6, 5 | live | 47, to be written with the next toy |
| Big land | Eleven times the ground: hills, woods, a canyon, a stream, a cove, a tower to climb, a glider, spring pads and 24 sparks | north of the plaza, 160 long | joining now on `build/open-island-2`, not on main yet. Then Cameron's phone check | 41, 42 |
| Pim, Mags and Otto | Three who live there, notice what you do and answer | plaza, tower top, tower stairs | joining, with the big land. Cameron has read all their lines, the stranger ones on `build/41-folk-odd` too | 41, stage 5 |
| Piano | Play it, and a paper roll writes down what you played and plays it back | -8, -9.2 | joining, `build/piano` | 44 |
| Showpiece | The one thing people tell a friend about | not settled | waiting on Cameron's pick of three: draw it and it gets up, shake the island, pull the loose thread (D53) | none yet |
| Chess opponent | A chess engine of our own to lose to | the arcade | waiting on the big land | none yet |
| The Needle | A shadow that tells the visitor's own time, hour stones, a lamp at night | 0, -64 | building. Joins after the phone check | 43 |
| Boat | Sail, unfold a deck, a map that rises out of the sea, paint it, and fly home from anywhere | south-east beach | building, `build/boat` | 46 |
| Ten small details | Ants, fish stall, kites, lemonade press, postcards, dominoes, skipping stones, parting grass, paper hats, golf | all over | building, easiest first (D47) | 47 |
| Changing your look | Hats, suit colours, a visor. Kept on the visitor's own device | anywhere | next, after the Needle | 41, stage 6 |
| Building sign | A paper sign on anything unfinished, with a link to its code (D52) | where needed | next. Two or three drawings first | none yet |
| Phone, Arcade and Commit Island | Somewhere to sail to | the open sea | waiting on the boat. Drawn, and nobody builds them yet | none yet |

### Around it

| Piece | State | Spec |
| --- | --- | --- |
| Website, cut from paper | live | [31](archive/31-paper-website.md) |
| Resume that follows its own document | live. The first real edit is still to be watched | [32](32-living-resume.md) |
| Kinder kart steering | live | [21](21-arcade.md) |
| Checks before live, a player who tries each piece, and locks | live | [roles](../roles/) |

### What it weighs

Every piece passes the limits in RULES alone. Together, on Dec 28. Down to one gate is still in that sum and has been dropped since (D53), so the real one is a little lower. Live was the same on Dec 29:

| | Script, KB | Draw calls | Website script, KB |
| --- | --- | --- | --- |
| Limit | 560 | 201 | 232 |
| Live | 523.1 | 193 | 229.6 |
| Live and everything marked joining, measured on one trial branch | 550.4 | 192 | 231.2 |
| The boat on top, as it is now | about 577 | about 194 | |

**So the finished pieces fit and the boat doesn't,** and the Needle and the ten details come after it.

- Nothing raises a limit. The boat loads after landing, or when someone nears the beach.
- A new detail adds no draw call to the landing view, and loads by distance.
- [20](20-load-speed.md) (a faster start) makes the room, so it goes before the boat.

## The order onto main

One piece at a time, each with every check green on the newest main.

1. **Big land, with Pim, Mags and Otto**
2. **Cameron's phone check.** Smooth at the landing view, on the hill below the tower, and gliding from its top? By eye, until row 2a brings the frame rate panel. If not, the land shrinks before anything is added
3. Piano
4. A faster start
5. Boat
6. The Needle
7. The small details, two at a time
8. The showpiece, once it is picked

The piano may pass the phone check, because it doesn't stand on the new land.

**What to settle on the way**

- The cart and Pim want the same spot, and E would answer both. The big land moves one of them, and hides the talk button beside a toy.
- The boat rebases on the big land's branch, and takes its sea and its coast from there.
- One map at a time: the corner map on foot, the glass compass aboard. The arrows serve both. The boat's Home button is stage 6's Home.
- Specs are numbered as in the table above: 42 is the big land, and the others take their own number when they join.

## What is left of Version 1

Each line is true or false, and names what proves it. **[x]** is proven on main. The island leads, so of the open ones only the faster start is being built.

| | Statement | Proof |
| --- | --- | --- |
| [x] F1 | Opening `/` on a capable phone goes straight to the world with no flash of the website. | `arrival.spec.ts` |
| [x] F2 | The loading screen has honest lines, a real progress bar and four working exits from the first second. After 6 s the website button grows. | `arrival.spec.ts` |
| [x] F3 | "Website mode" is on screen at every moment in the world, and it is one paragraph, the résumé, then project after project. | `play.spec.ts`, `website.spec.ts` |
| [x] F4 | Search engines, link previews, reduced motion and phones with no 3D get the full website. | `arrival.test.ts`, `website.spec.ts` |
| [x] F5 | The minimap shows where you are and takes you to any place. | `minimap.spec.ts` |
| [x] F6 | The camera is attached to the character, sits back, zooms by pinch, and turns with the hand that isn't on the joystick. The joystick can switch sides. | `camera.test.ts`, `touch-gestures.test.ts`, `controls.spec.ts`, including "the wide opening shot plays once" |
| [x] F18 | **Website mode is the same island, cut from paper:** completely flat pieces standing in real depth, laid out by the real map. The space background and its planet are gone, nothing moves with the scroll, and the name, role and Resume button are on the first screen of a phone. | `paper.spec.ts`, `paper.test.ts`, `website.spec.ts` |
| [ ] F7 | The website loads no 3D code. The world stays inside the download, draw and set-up limits in RULES, which are set from measurements in spec 20. | `npm run budget`, specs 31 and 20 |
| [x] F8 | The arcade holds tic-tac-toe with settings, playable to the end by touch, mouse and keyboard. None of it loads before it is opened. | `arcade.spec.ts`, `arcade.test.ts` |
| [ ] F9 | **Pulling the lever un-builds the island through its real commits to bare ground, and builds it back.** Every stop's hash, date, author and message match git. | spec 26 |
| [ ] F10 | **At the Todo API's place you send a request, good or bad, and see the answer the project's own validation rules give.** | spec 27 |
| [x] F11 | Undead Horizon can be played from the arcade: inside it. | `arcade.spec.ts`, `framed-site.test.ts` |
| [x] F12 | Sound is off until one tap, and that tap is remembered. | spec 09 |
| [ ] F13 | Every claim on the site is backed by public code or the résumé, and every link opens for a stranger. | spec 28 |
| [ ] F14 | On Cameron's iPhone and one Android phone, `/play?stats=1` shows a middle frame rate of 50 or more over a 30-second walk, with no second below 30. Low Power Mode is off, because it caps Safari at 30. | the phone check, spec 29 |
| [ ] F15 | Three developers who had never seen it tried it cold, and it passed the test in spec 29. | the stranger check, run by Cameron |
| [ ] F16 | A small robot shows when the site last looked after itself and what changed, from the real history. | spec 30 |
| [ ] F19 | The resume PDF follows Cameron's own Google Doc by itself, and a bad or unfinished version never replaces a good one. Live since Dec 28; proven once the first real edit has gone through. | spec 32 |
| [ ] F17 | Every check on GitHub is green, no spec has an open item, and Cameron has said "that's Version 1". | GitHub, and his words |

Why 50 in F14: phones draw 60 times a second, and one missed frame in six is about where walking stops feeling smooth. Nobody has measured a real phone yet, and the panel that shows the number (`?stats=1`) isn't built: it is part of row 2a. The first reading on Cameron's phone goes in spec 29. If it is below 50, reaching it is the work, and lowering the number needs his yes.

**Three of these are built and have waited since Dec 22:** the lever's history (`build/26b-history`), the Todo API panel (`build/27-playable-todo-api`) and the gardener (`build/30-gardener`). Their branches are about 150 commits behind, so each needs a rebase and a fresh look before it joins.

| Row | Status | Role | Item | Must be true first | True after |
| --- | --- | --- | --- | --- | --- |
| 2a | building | [build](../roles/build.md) | [20](20-load-speed.md) The world starts faster | nothing. It joins after the big land | F7, and room for the boat |
| 10 | next | build | [28](28-true-words.md) True words. The note on the pole still lacks the line Cameron chose (D31) | nothing | F13 |
| 4b, 6a | waiting | build | [26](26-rewind-lever.md) The rewind lever: its history, then the lever. Two more of the four lines live here | 2a | F9 |
| 6b | waiting | build | [27](27-playable-projects.md) The Todo API you can play with | 2a | F10 |
| 8b | waiting | build | [30](30-gardener.md) The gardener | 2a | F16 |
| 11 | waiting | [director](../roles/director.md) | A cold look at the whole island. None has been done yet | the big land, piano and boat are live | Judged by someone who didn't build it |
| 12 | waiting | [security](../roles/security.md) | The audit before Version 1 | 11 | Known exposure, fixed or listed |
| 13 | waiting | build | [29](29-finish.md) Finishing touches | 11, 12 | Ready for people |
| 14 | waiting | Cameron | [29](29-finish.md) The phone check and the stranger check | 13 | F14, F15, F17 |

**Two at once.** Pieces are built side by side on branches of their own, in new files wherever they can, with one page of joining notes. Only one joins at a time. The one that joins second rebases and runs every check again.

**What beats the order:**

1. Main is red, or the live check failed: the next session fixes that and nothing else.
2. A piece makes the island stutter on a real phone: it goes back before anything is added.
3. A build session says it fought the code: bring the [caretaker](../roles/caretaker.md) forward.
4. A director finds a broken rule: that becomes the next build.

**After the big push,** one job a week, taking turns: the island, security, the smallest details, code, ideas. The resume follows its document by itself, with no AI in it.

**When a database arrives.** There is none, so there is no migration job. The day one is added: each change is a numbered file that is never edited after it ships, it runs on a copy of real data first, the old code keeps working while it runs, and the way back is written before the way forward.

## Architecture

```
src/content/*                facts. The only source of words about Cameron and his work
src/lib/*                    pure, typed, unit tested. No React, no three.js, no DOM
  world.ts places · walk.ts movement · beats.ts moments · minimap.ts · arrival.ts · mode.ts
  gestures and camera (specs 07 and 17) · history.ts (spec 26)
src/content/map.ts           where each place stands, by hand · parts.ts what the island is made of (spec 26)
src/components/world/*       the 3D scene. Reads lib and content, owns no facts. Loaded only for play mode
src/components/play/*        the DOM over the scene: rail, cards, map, joystick, arrival screen
src/components/site/*        website mode, the paper island (spec 31). HTML, SVG and CSS, no three.js
src/arcade/*                 the frame around games, and the games (spec 21). Each loads when opened
src/playable/*               projects you can try (spec 27). Each loads when opened
tests/unit, tests/e2e        what must stay true
scripts/*                    check, budget, look, links
```

Dependencies point one way: `content` → `lib` → `components`. `lib` never imports a component. A game or playable never imports the world, and the world only knows its id.
