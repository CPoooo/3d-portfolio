# 39 · First-visit welcome

Cameron, Dec 23 and 24, 2026: a quick heads up when someone first joins, showing how to move and where website mode is, with a funny arrow, "and then you click it off". From two drawn looks he chose a mix (D37): the simple card with the controls, the arrow that loops on its way to the button, and the explorer as a flat paper cutout saying the line.

## What a visitor sees

1. The loading screen clears and the explorer lands. Nothing of this shows before that.
2. The card slides in over the sea, with the paper explorer standing on it. The arrow is drawn on from the explorer's hand, loops, and stops under the website button.
3. "Got it", Enter or Escape folds it away for good. So does opening a place. Until then the world works underneath it.

The words: "Normal website this way. Eventually." and, smaller, "Your emergency exit, if you don't want to have fun." They are in `src/content/welcome.ts`, away from `site.ts`, so the website doesn't download them. Under them, four controls: stick, drag, tap and pinch on a touch screen; WASD, click, E and scroll with a mouse.

## How it works

- `src/lib/loop-arrow.ts` works the arrow out from where the hand and the button really are, so it fits any screen. One loop on a phone, two where there is room.
- `src/lib/welcome.ts` remembers it was closed (`localStorage` `cp-welcome`). With storage blocked it shows each visit.
- `src/components/play/welcome.tsx` arrives with the island (`island.tsx`), not with the page. The website fetches the page's own script ahead of time for its Play link, so everything there counts toward the website's limit.
- Someone coming back gets the short hint from spec 17 instead, until they move.
- Reduced motion never gets the 3D world, so never this. If the setting changes while it is up, it holds still.

## Checks

- [x] Shows once, after the landing, on phone and desktop. Never over the loading screen's exits.
- [x] The card covers none of: the website button, the map, the speaker, the joystick, its flip button, the list of places. Also at 320 × 568, 375 × 553 and 844 × 390, where it takes a smaller size. One exception: on a small upright phone (620 px high or less) it lies over the map and the speaker until it is closed, because the joystick matters more.
- [x] The arrow's tip ends within 20 px under the website button, loops, and stays on the screen.
- [x] Closes by touch, mouse, Enter and Escape. "Got it" is at least 44 px high.

Tests: `tests/unit/loop-arrow.test.ts`, `tests/unit/welcome.test.ts`, `tests/e2e/welcome.spec.ts`. Every other browser test visits as someone who has already closed it (`playwright.config.ts`).

Look changes: `welcome` is new. No other view changes.
