# Piece 18: Paper Bay, the fishing game

Delete this file before you merge.

## What works

A two-minute day of fishing, cut from paper. Hold to send the ring out, let go on a ripple, pull when the float goes under, then hold to reel and ease off before the line snaps. Four kinds of ripple, twelve invented fish, three times of day, one ripple that counts double each day, and a journal kept on the device. Touch, mouse and keyboard each play a whole game.

| File | What it holds |
| --- | --- |
| `sim.ts` | the rules, in fixed steps of 1/60 s. No drawing, no browser |
| `fish.ts` | the twelve fish and their numbers |
| `journal.ts` | what the device remembers, under `<storagePrefix>journal` |
| `scene.ts`, `art.ts` | the drawing |
| `sound.ts`, `style.ts`, `host.ts` | sound made in code, the shadow root's CSS, the contract's types |
| `index.ts` | `contract`, `meta` and `mount` |

## To connect it

In `src/arcade/registry.ts`, with the title and line in `src/content/arcade.ts`:

```ts
{ id: "fishing", title: "Paper Bay", line: "Read the ripples. Twelve odd fish to find.", kind: "module", load: () => import("@/games/fishing") }
```

- `mount(el, host)` follows the contract. `el` needs a definite height.
- **From the boat:** `mount(el, host, { from: "boat" })` puts a hull under the explorer. Everything else is the same.
- Escape closes the journal if it is open. Otherwise it reaches your frame.
- With `host.seed` set, the root element carries `game` and `view`, so a browser test can read the state.

## Proven

- `tests/unit/game-fishing.test.ts`: the rules, the journal, and 40 simulated days each for a clumsy and a sharp player at phone and desktop width. The clumsy one lands about two in three of the fish it hooks.
- Played in Chromium with real touch, mouse and key events at 390 x 844 and 1440 x 900, with no console errors. The evening and the end of the day were reached by touch from a day that started in the afternoon. Looked at 320 x 480 and 800 x 340 too.
- Pausing stops time, frames and sound. `destroy` leaves an empty shadow root and a closed audio context, and `mount` works again after five rounds. No audio exists before a tap. It plays with storage blocked.
- About 17 KB gzipped, nothing imported.

## Not proven

- Nobody has played it by hand. A script did, so whether it is fun, and how it sounds, still needs a person.
- Safari, a real phone, and frame rate. Script takes about 0.3 ms a frame here, but there is no graphics card, so painting times mean nothing.
- It is a game for the eyes. A screen reader hears bites, catches and the day's result, but not where the ripples are.
- No single playthrough ran from morning to night in the browser. Whole days are proven in the simulation only.
- No second reader has checked the code against the brief.
