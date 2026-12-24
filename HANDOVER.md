# Handover: Paper Weather (piece 14, `src/games/flyer/`)

A paper glider in a toy theatre. Hold to fold the wings and dive, let go to climb. Wind pushes open wings only, so each gust is a choice: ride it, or cut through it.

## What works

- **The wind is the twist, and you see it coming.** Rising air, sinking air and tailwinds are strips of tracing paper with streamers. A sign slides in at the right edge before one comes into view, then travels off with it. Riding a whole gust with open wings pays three stars.
- **Fifteen stars fold into a spare sheet**, which saves you from one crash. You can hold two.
- **Reasons to go again:** a flag at your best distance, five more papers to win, four hours of the day, and a restart on any press.
- **A notch harder every 300 m**, up to 2,100 m: a little faster, a little closer together. In simulated flights, a handy player passes 1,500 m about one time in five.
- Touch, mouse and keyboard (Space, Enter, Down or S). Best distance is kept on the device.
- `destroy()` leaves nothing behind. `mount()` works again afterwards.

## What is proven

- `tests/unit/flyer.test.ts`: the course is laid around the flight of an unseen glider with the player's own physics, and that line gets through 40 courses of 900 m, and 12 of 2,600 m, without a scratch. Also the wind, stars, spare sheets and soft start, and that doing nothing gets you nowhere.
- In Chromium, by script: touch, keyboard, no audio before a press, pause and resume, mute, losing focus mid-flight, Escape reaching the frame, six opens and closes with no frames, listeners or audio left, storage blocked, reduced motion, and 320 x 480, 844 x 390, 390 x 844 and 1200 x 800 with nothing overflowing.
- About 14 KB gzipped, bundled alone. No new package.

## To connect it

In `src/arcade/registry.ts`, add one cabinet (its words belong in `src/content/arcade.ts`):

```ts
{ id: "flyer", title: "Paper Weather", line: "Ride the wind between the pines and the paper clouds.", kind: "module", load: () => import("@/games/flyer") },
```

- Give it a storage prefix of its own, such as `cp-arcade:flyer:`.
- The game puts focus on its own play area when it mounts, so keys work at once. If the dialog then moves focus to its close button, Space would close the game: let the game keep focus. After your sound button is used, give focus back. Without it the game waits and says "Press to carry on".
- It reads `--arcade-bg`, `--arcade-panel`, `--arcade-ink`, `--arcade-accent`, `--arcade-radius` and `--arcade-font`. The theatre itself is painted from `palette.ts`.
- `contract.ts` here copies the shapes in `src/arcade/contract.ts`. Once both are on main, import those and delete the copy.
- Call `setPaused(true)` when the tab is hidden. Coming back waits for a press, so nobody returns to a crash.

## Not checked

- A real phone's frame rate and how the sound sounds. Pressing and letting go is confirmed on an iPhone. Difficulty was tuned with two stand-in players written in code, not people.
- Safari's engine.
