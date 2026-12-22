# Piece 8: Undead Horizon inside the arcade (spec 21, part C)

**The answer is yes, on phones and on desktop.** Row 8a can put it in the arcade's frame. Delete this file before merging.

## The three answers

Tested on Dec 22, 2026 against the live game, on GitHub's machines: Safari's engine and Android at 390 × 844, desktop at 1440 × 900. The runs are on draft pull request 1 (closed, never merged), commit `700d558`. All six tests passed on that commit.

| Question | Answer | Seen |
| --- | --- | --- |
| Does it load and start in a sandboxed frame, with no camera or microphone? | Yes, with one change to the sandbox | It loads, fits, never scrolls sideways, and starts. The spec's sandbox needs `allow-modals`: without it "Abandon run" did nothing on all three. It doesn't need `allow-pointer-lock`, because the game never asks for it |
| Can you play a full run on phone size and leave? | Yes | Play, joystick, dash, death screen, main menu, then a second run left through "Abandon run". No sound engine exists before the first tap, and it is running after it |
| Does the world come back after five opens and closes? | Yes | Same single canvas, 3D never lost, no workers left, no errors. The page's memory went from 13.1 to 14.0 MB on Android and 13.2 to 13.9 MB on desktop, nearly all of it on the first open |

Pictures: `undead-phone.png` (top row Safari's engine, bottom row Android) and `undead-desktop.png`, in the shared folder `portfolio-polish/parallel/`.

## What is on this branch

- `src/arcade-undead/undead-horizon.ts`: the frame, in the arcade contract's shape (`contract`, `meta`, `mount`, then `setPaused`, `setSound`, `destroy`).
- `tests/unit/undead-horizon.test.ts`: 5 tests. Lint, types and all 162 unit tests pass.

The browser test ran before two small changes: the function now takes one object, and it carries `contract` and `meta`. What `mount` does is the same.

## Lines the joining session adds

1. In `src/arcade/registry.ts`, replace the `page` cabinet for Undead Horizon:

   ```ts
   {
     id: "undead-horizon", title, line, kind: "module",
     load: async () => {
       const { undeadHorizon } = await import("@/arcade-undead/undead-horizon")
       return undeadHorizon({ url: project.links.live!, title: project.title, controls })
     },
   }
   ```

   `title`, `line` and `controls` come from `src/content/arcade.ts`, the address from `src/content/projects.ts`.
2. In the adapter, swap the local `Handle` type for `ArcadeHandle` from `src/arcade/contract.ts`.
3. In `src/arcade/game-frame.tsx`, for this cabinet:
   - Show "Open the full game" beside the close button, always. It is a plain link to the live game in a new tab.
   - Hide the sound button. A page can't mute a frame on another address, and the game has its own sound settings.
   - Keep the close button outside the frame and always visible. **Escape inside the game pauses the game and never reaches our page**, so it can't close the frame while the game has the keyboard.
   - Give the game all the room there is: on a phone, the full width and everything under the title bar.
4. In `docs/specs/21-arcade.md`, part C: put `allow-scripts allow-same-origin allow-modals` in the table, and the three answers.
5. In MASTER, F11: "inside it".

## What a visitor should know

Coins, saves and settings made in the frame are kept apart from the game's own site. Signing in may not work there. "Open the full game" covers both.

## Not checked

- **Only a real iPhone can prove:** how smooth it feels, whether Safari keeps the island in memory behind the game, how sound acts with the ring switch off, and the joystick under a real thumb. Safari's engine won't let a test make real touches, so there the drag was made up. Taps were real. On Android all touches were real.
- Sign-in, co-op and voice chat in the frame. The frame gives no microphone.
- A blocked or offline game: a page can't see that a frame on another address failed, so the browser's own error page shows inside the frame. "Open the full game" and the close button still work.
- Tests drew the island at about a frame a second, so nothing here says anything about speed.

## Worth doing in the game's own repo, later

Nothing here is needed for the yes, and nothing was changed there.

- When it runs in a frame (`window.self !== window.top`), skip the iPhone tip "Add to Home Screen". In the arcade it would add the portfolio, not the game. It shows a few seconds after loading.
- Tell the page around it when it is ready, and listen for "pause" and "mute" (`postMessage`, checking the sender's address). Then the arcade's sound button could work, and a failed load could show "This cabinet is out of order".
- The pause button on phones is 40 px. The site's own rule is 44.

The branch `experiment/undead-frame` holds the browser test, in case it is worth running again. It can go once this is joined.
