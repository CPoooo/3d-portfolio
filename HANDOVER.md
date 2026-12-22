# Handover: Hold the Tide

An extra arcade game, for the session that adds it after row 4a. Delete this file before merging.

## What works

`src/games/tide/`, about 16 KB gzipped, no new package. It meets contract version 1.

- Five lanes of paper sea. The tide comes in and carries creatures at five sandcastles, then goes out and strands them. Stranded ones can't swim and score double.
- Pops give pearls. Twenty of them buy an undertow, which pulls the sea back at once.
- Five waves (each brings one new creature, the fifth a whale), a pick of three upgrades after each, then endless.
- Touch, mouse or keys. The best score is kept under the frame's own prefix.

| File | What it does |
| --- | --- |
| `rules.ts` | every number and upgrade |
| `sim.ts`, `water.ts`, `waves.ts`, `random.ts` | the whole game with no screen or clock, in fixed steps |
| `draw.ts`, `scenery.ts`, `cutouts.ts`, `paper.ts`, `icons.ts` | the pictures, coloured from the world's palette |
| `sound.ts` | every sound, made on the spot. Nothing is created while sound is off |
| `index.ts`, `style.ts`, `host.ts` | `mount`, the panels, the contract's types |

## Lines to add

1. `src/arcade/registry.ts`:

   ```ts
   { id: "tide", kind: "module", ...arcade.games.tide, load: () => import("@/games/tide") },
   ```

2. `src/content/arcade.ts`, in `games`. `page` is where a visitor goes if the game won't start, so pick what suits:

   ```ts
   tide: {
     title: "Hold the Tide",
     line: "Keep the paper sea creatures off your sandcastles, and mind the tide.",
     page: "/projects",
   },
   ```

3. `host.ts` repeats the contract's types so this branch builds alone. Once `src/arcade/contract.ts` is on main, import them from there and delete it.

## Proven

- 13 unit tests on the rules. In them, doing nothing loses in under a minute, following the nearest creature gets past wave 3, and the same seed gives the same round.
- In Chromium, with a bot playing through real taps and keys at 320 x 480, 390 x 790, 740 x 340 and 1200 x 800: no errors, no sideways scroll.
- By keyboard alone: start, change lane, undertow, pause, pick a card, lose, play again.
- Inside the real frame from `build/21-arcade-frame`, at 390 x 844 and 1440 x 900: opens, plays, sound button, closes by button and by Escape, focus returns to the cabinet's button, opens again. No console errors. Opening it fetches 31 KB, half of it the frame.
- Paused: no frames run and the sound is suspended. After `destroy`: no nodes, frames or sound left, also after five opens and closes. It never listens on `window` or `document`.

## Not checked

- No person has played it. How hard it is was tuned with bots: a careless one ends around wave 8 and a good one around wave 10. If it feels off, change `hp` and `swim` in `rules.ts` and the counts in `waves.ts`.
- Nobody has heard the sounds.
- Safari's engine, and a real phone.
- No second session has reviewed the code.
- Playing by screen reader: waves, scores and hints are announced, but it needs sight to aim.
