# 21 · The arcade

## Outcome

There is a bright little arcade on the island. You walk up, its sign lights, and you pick a cabinet. Inside are games Cameron made, not copies of famous ones. First in: a tic-tac-toe that shows its thinking. Next: his zombie game in Rust.

Decided: D11, D15, D21, D23.

**May change:** `arcade-games.spec.ts`, because every new game adds its own way to start there.

## Part A · The frame every game uses

The site owns the frame. The game owns what is inside it and knows nothing about React, Next.js or the island. The same frame holds the playable projects in spec 27.

```
src/arcade/contract.ts     what the site and a game agree on, and what a cabinet is
src/arcade/registry.ts     the cabinets, one entry each. No game code
src/arcade/cabinets.tsx    the list of cabinets, and a project's "Play it" button
src/arcade/game-frame.tsx  the dialog: back arrow, title, sound button, safe areas, loading, error
src/arcade/framed-site.ts  a game that is a site of its own, in an iframe
src/arcade/game-sign.tsx   the small paper sign beside each game's name
src/arcade/games/tic-tac-toe/   arcade.js, arcade.d.ts, SOURCE.json
src/games/<name>/          a game written in this repo: tide, sand, fishing, racer, flyer
src/games/audio.ts         opens sound for each of those five, and decides when it may be heard
```

The types are in `contract.ts`, and the comments there are the contract. **To add a game:** its built file and `SOURCE.json` in `games/`, its words in `src/content/arcade.ts`, one entry in `registry.ts`. The tests find it by themselves. A game written in this repo lives in `src/games/` instead, imports its types from the contract, and gets a sign in `game-sign.tsx` and one line in `arcade-games.spec.ts` that starts it by keyboard.

How the frame behaves:

- Opening loads the game, shows a short loading state, then calls `mount` with an element that has a **definite height**. The world stops drawing while a game covers it, the way it does under the big map.
- `mount` puts the game in its own shadow root, so neither side's styles leak.
- The frame pauses the game when the tab is hidden. Closing calls `destroy` and puts focus back where it was.
- Escape and the back arrow, at the left end of the sign, close it. They lead back to what it was opened from: the list of games, or a project's card. A game may stop Escape only to close a panel of its own.
- A game that takes the keyboard while it mounts keeps it, so its keys work at once.
- Using the sound button hands the keyboard back to the game. A cabinet marked `silent` has no sound button, and one marked `fullGame` always links to its own page.
- If loading or mounting fails, say "This cabinet is out of order", with a link to the game's own page if it has one, and log the error. The island carries on.

**The building.** One new part in `src/components/world/parts/` (spec 26 part A made that folder) and one new place of kind `arcade`, at `[2, -17.5]`, straight ahead of the landing spot and 7.5 units or more from every place, with a notice (the sign lights up) and a beat (the door slides, 1 s at most). Its card lists the cabinets from the registry as 44 px buttons. Titles and lines come from `src/content/arcade.ts`, so the rule that the world says nothing of its own still holds. With no 3D, the same card opens from the list. The website has an Arcade section with the same cabinets, because every place on the island has its part there. (The first idea for the spot, `[-13, -8]`, is outside a phone's first view.)

## Part B · Tic-tac-toe

Agreed with the game's own session on Dec 22, 2026:

- The code is Cameron's repo `CPoooo/tic-tac-toe-minimax-ai-game`, folder `web/`. Build with `cd web && npm ci && npm run build:arcade`. Take only `web/dist-arcade/arcade.js` and `arcade.d.ts`.
- **Use this commit from the game's main branch:** `f7422320369e8980da4cf6760dddd6e589677e2d`. The `arcade.js` built there has sha256 `738a593d53450d6ab2912454bdd04e71118505dc08fa65c2b9bb9da658296e90`. If your build gives another hash, stop and find out why before you copy it.
- `SOURCE.json` holds the repo, the full commit and the file's sha256. A unit test recomputes the hash, so the copy can't drift or be edited here.
- About 27 KB gzipped. Each level is a character who talks to you in a chat above the board. The game keeps its own settings: board size, level, who starts, show the AI's scores, pruning, transposition table.
- It thinks in a worker made from a Blob. If a security policy is ever added, it must allow `worker-src blob:`.
- Say "can't lose" only about Hard and Max on 3x3, where a test in the game's repo plays every possible game. On 4x4 whoever starts can force a win. Bigger boards look ahead as far as time allows.
- The project card for Tic-Tac-Toe gets a "Play it" button that opens the same cabinet, and keeps its link to the Python original.

**To take a newer build:** `npm run game tic-tac-toe`. It builds the newest commit on the game's main, checks it, copies the file and records where it came from.

## Part C · Undead Horizon (its own session, after parts A and B)

Cameron's Rust and WebAssembly game is live at `https://cpoooo.github.io/undead-horizon/`. It is a whole site: menus, sign-in, a shop, chat, voice, co-op, a leaderboard and an offline worker. It takes over the window's keyboard, blur and visibility events. So it can't be a module in our page, and shouldn't be copied into this repo.

**The experiment's answer (Dec 22, 2026): yes, on phones and on desktop.** Run on GitHub's machines against the live game, on Safari's engine and Android at 390 × 844 and desktop at 1440 × 900.

| Question | Answer |
| --- | --- |
| Does it load and start in a sandboxed frame, with no camera or microphone? | Yes, with `sandbox="allow-scripts allow-same-origin allow-modals"`. Without `allow-modals`, "Abandon run" does nothing. It never asks for pointer lock |
| Can you play a full run on phone size, and leave? | Yes: joystick, dash, death, menu, a second run left half way. No sound before the first tap |
| Does the world come back after five opens and closes? | Yes: one canvas, 3D never lost, no workers left, memory up by under 1 MB |

What a visitor should know: progress inside the frame is kept apart from the game's own site, and sign-in may not work there. So the cabinet says so, and always has "Open the full game" as a second button. **Escape inside the game pauses the game and never reaches our page**, so the close button stays in view.

## Must stay true

- Nothing in `src/arcade/games/` is downloaded before its cabinet is opened. `arcade.spec.ts` checks it, and `arcade.test.ts` holds every game to 40 KB.
- A game can't reach the world's store or the site's storage keys, apart from its own prefix.

This changes `world.test.ts`, which lists every place: add `arcade`, and name D15 in that commit.

Look changes: landing spot, and the new building's own view.

## Checks

- [x] Unit: the registry has no duplicate ids, every module cabinet's `SOURCE.json` hash matches its file, and every string comes from content.
- [x] Browser: walk to the arcade, open tic-tac-toe, finish a game by touch, by mouse and by keyboard only, close it, and the explorer is where you left them. Android, desktop and Safari's engine.
- [x] Browser: opening and closing five times leaves one canvas, no workers, and no errors in the console.
- [x] Browser: with the game's file blocked, the "out of order" message shows and the island still works.
- [x] Look at pictures of the game inside the frame, at 390 × 844 and 1440 × 900. Its own tests only measured the layout, so its session never saw it.
- [ ] A screen reader hears the cell names and the result.
- [x] 0 KB of a game before its cabinet opens, and 40 KB or less after.
- [x] Part C: the experiment's three answers are written down, and the matching checks above pass for it.

## Out of scope

Scores shared between visitors, and walking around inside the arcade.
