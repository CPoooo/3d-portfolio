# 21 · The arcade

## Outcome

There is a bright little arcade on the island. You walk up, its sign lights, and you pick a cabinet. Inside are games Cameron made, not copies of famous ones. First in: a tic-tac-toe that shows its thinking. Next: his zombie game in Rust.

Decided: D11, D15, D21, D23.

## Part A · The frame every game uses

The site owns the frame. The game owns what is inside it and knows nothing about React, Next.js or the island. The same frame holds the playable projects in spec 27.

```
src/arcade/contract.ts     the types below
src/arcade/registry.ts     the cabinets: id, title, one line, how to load. No game code
src/arcade/game-frame.tsx  the dialog: title, close, sound button, safe areas, loading, error
src/arcade/games/tic-tac-toe/   arcade.js, arcade.d.ts, SOURCE.json
```

```ts
export type ArcadeHost = {
  sound: boolean            // false unless the visitor turned sound on
  reducedMotion: boolean
  storagePrefix: string     // "cp-arcade:tic-tac-toe:"
  seed?: number             // tests only: makes every random choice repeatable
  exit(): void
}
export type ArcadeHandle = { setPaused(p: boolean): void; setSound(on: boolean): void; destroy(): void }
export type ArcadeModule = {
  contract: 1
  meta: { id: string; title: string; controls: string }
  mount(el: HTMLElement, host: ArcadeHost): ArcadeHandle
}
export type Cabinet =
  | { id: string; title: string; line: string; kind: "module"; load: () => Promise<ArcadeModule> }
  | { id: string; title: string; line: string; kind: "page"; href: string }   // part C
```

How the frame behaves:

- Opening loads the game, shows a short loading state, then calls `mount` with an element that has a **definite height**. The world stops drawing while a game covers it, the way it does under the big map.
- `mount` puts the game in its own shadow root, so neither side's styles leak.
- The frame pauses the game when the tab is hidden. Closing calls `destroy` and puts focus back where it was.
- Escape and the close button close it. A game may stop Escape only to close a panel of its own.
- If loading or mounting fails, say "This cabinet is out of order", with a link to the game's own page, and log the error. The island carries on.

**The building.** One new part in `src/components/world/parts/` (spec 26 part A made that folder) and one new place of kind `arcade`, in the meadow at `[-13, -8]`, where the nearest place is 10 units away, with a notice (the sign lights up) and a beat (the door slides, 1 s at most). Its card lists the cabinets from the registry as 44 px buttons. Titles and lines come from `src/content/arcade.ts`, so the rule that the world says nothing of its own still holds. In website mode and with no 3D, the same card opens from the list.

## Part B · Tic-tac-toe

Agreed with the game's own session on Dec 22, 2026:

- The code is Cameron's repo `CPoooo/tic-tac-toe-minimax-ai-game`, folder `web/`. Build with `cd web && npm ci && npm run build:arcade`. Take only `web/dist-arcade/arcade.js` and `arcade.d.ts`.
- **Use this commit from the game's main branch:** `50444847cad74547057d313f578e9498c101ff8c`. The `arcade.js` built there has sha256 `c29e8b3fc67ede6bf0ef0547a341254081415288d436db7ba1e669e10cc2a51e`. If your build gives another hash, stop and find out why before you copy it.
- `SOURCE.json` holds the repo, the full commit and the file's sha256. A unit test recomputes the hash, so the copy can't drift or be edited here.
- About 27 KB gzipped. Each level is a character who talks to you in a chat above the board. The game keeps its own settings: board size, level, who starts, show the AI's scores, pruning, transposition table.
- It thinks in a worker made from a Blob. If a security policy is ever added, it must allow `worker-src blob:`.
- Say "can't lose" only about Hard and Max on 3x3, where a test in the game's repo plays every possible game. On 4x4 whoever starts can force a win. Bigger boards look ahead as far as time allows.
- The project card for Tic-Tac-Toe gets a "Play it" button that opens the same cabinet, and keeps its link to the Python original.

**Undead Horizon goes in from the first day** as a `page` cabinet that opens the live game in its own tab. That already meets F11. Part C is the attempt to do better.

## Part C · Undead Horizon (its own session, after parts A and B)

Cameron's Rust and WebAssembly game is live at `https://cpoooo.github.io/undead-horizon/`. It is a whole site: menus, sign-in, a shop, chat, voice, co-op, a leaderboard and an offline worker. It takes over the window's keyboard, blur and visibility events. So it can't be a module in our page, and shouldn't be copied into this repo.

**Experiment first, one sixth of the session.** Can it run in a frame inside the arcade?

| Question | If yes | If no |
| --- | --- | --- |
| Does it load and start in a frame, with `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` and no permission for camera or microphone? | go on | open it in its own tab |
| Can you play one full run in it on phone size: joystick, dash, sound after a tap, and leaving again? | go on | own tab on phones, frame on desktop |
| Does the world come back after five opens and closes, with no lost 3D and no growing memory? | build the frame | own tab |

`allow-same-origin` is safe here only because the game lives on a different address from ours. Never use it for a page on our own address.

What a visitor should know, whichever way it goes: progress inside the frame may be kept apart from the game's own site, and sign-in may not work there. So the cabinet always has "Open the full game" as a second button, and nothing of the game loads before a tap. If it opens in its own tab, F11 is still met. Write which it was, and why, in the log.

## Must stay true

- Nothing in `src/arcade/games/` is downloaded before its cabinet is opened. `npm run budget` checks it.
- A game can't reach the world's store or the site's storage keys, apart from its own prefix.

This changes `world.test.ts`, which lists every place: add `arcade`, and name D15 in that commit.

Look changes: landing spot, and the new building's own view.

## Checks

- [ ] Unit: the registry has no duplicate ids, every module cabinet's `SOURCE.json` hash matches its file, and every string comes from content.
- [ ] Browser: walk to the arcade, open tic-tac-toe, finish a game by touch, by mouse and by keyboard only, close it, and the explorer is where you left them. Android, desktop and Safari's engine.
- [ ] Browser: opening and closing five times leaves one canvas, no workers, and no errors in the console.
- [ ] Browser: with the game's file blocked, the "out of order" message shows and the island still works.
- [ ] Look at pictures of the game inside the frame, at 390 × 844 and 1440 × 900. Its own tests only measured the layout, so its session never saw it.
- [ ] A screen reader hears the cell names and the result.
- [ ] `npm run budget`: 0 KB before opening, 40 KB or less after.
- [ ] Part C: the experiment's three answers are written down, and the matching checks above pass for it.

## Out of scope

New games, scores shared between visitors, and walking around inside the arcade.
