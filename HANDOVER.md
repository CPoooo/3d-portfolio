# Handover: Cornerfold, the paper kart game (piece 15)

For the session that joins it to the arcade (after row 4a). Delete this file before merging.

## What it is

Three short island tracks, three laps each, against the ghost of your own best lap. The kart drives itself. You steer, and hold a drift until it turns gold. Let go on gold and the fold is crisp, which fires you forward. Too early is soft, too late crumples.

- `Clover Loop`, `Terracotta Twist` and `Driftwood Bay`, which has a jump over water. All drawn in code from the island's palette, plus one gold of its own (`GOLD` in `art.ts`).
- One thumb anywhere on the picture: slide to steer, slide further to drift, lift to let go. Mouse works the same way. Keys: arrows or A and D, Space to drift, P to pause, R to start again.
- Two cameras: behind the kart, or the whole track from one that never moves. Reduced motion gets the second by default, with no shake, zoom, scraps or moving menu.

## Lines to add

It follows version 1 of the contract in `docs/specs/21-arcade.md` (`contract`, `meta`, `mount`), as TypeScript in this repo, so there is no built file, `SOURCE.json` or hash. In `src/arcade/registry.ts`:

```ts
{ id: "cornerfold", title: "Cornerfold", line: "Three paper tracks and your own ghost to beat", kind: "module", load: () => import("@/games/racer/index") }
```

If every title and line must come from `src/content/arcade.ts`, put those two strings there. The words inside the game live in `src/games/racer/ui.ts`, `index.ts` and `tracks.ts`. `storagePrefix` is `cp-arcade:cornerfold:`.

`docs/DECISIONS.md` D22 says the kart racer waits until after Version 1. Cameron asked for it to be built now, on this branch, so it's yours to add the later decision when it joins.

## What is proven

- `tests/unit/games/racer/`: 50 tests. The same inputs give the same race, a kart can't leave the track or cheat a lap, the gold window, the jump, every medal can be won, the ghost drives the line you drove, broken or blocked storage, thumb and keys, and no listener outside its own element.
- In Chromium, with real touch, mouse and keyboard events: a drift and a crisp fold on touch and mouse, and a race from the menu to "Race again" on keys alone.
- Five opens and closes leave no nodes, no frames and every audio context closed. No audio is made before a tap. Pausing stops the race and the sound.
- 390 x 844 at double pixels and 1200 x 800: about 60 frames a second with no graphics card, about 1 ms of script a frame, no task over 50 ms. Cameron saw a slight stutter on his iPhone in the first version. The next one makes a fifth of the memory leftovers and never repaints the cutouts mid-race. Ask him whether it is gone.
- About 21 KB gzipped, minified, everything included (limit 40 KB).
- Looked at: 390 x 844, 1440 x 900, 320 x 480, 740 x 360.

## Worth knowing

- Medal times were set by driving the real simulation with test drivers of different skill (late reactions, unsteady timing). They are a starting point until people have played.
- The game pauses itself if keyboard focus leaves it during a race, for example when the frame's sound button is pressed.
- Raise `HANDLING` in `ghost.ts` if you change how the kart drives, so old ghosts don't become unfair.

## Not checked

- Frame rate on a real phone, and Safari's engine in tests. Cameron has played the first version on his iPhone and liked it.
- Inside the arcade's own frame, which wasn't ready.
