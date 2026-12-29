# 41 · The piano

Cameron, Dec 23, 2026: "Can we also build a piano on the island that will open up a pretty cutesy style in the same design pattern we have established for a playable in game piano. On touch screen in iOS or android and keyboard for desktop". On Dec 28 they picked the Paper Roll from three drawings, and added: "It should play the piano live if that punchcard works", with "the option to zoom in and have a more iOS Style (or desktop) piano only Hovering interface."

## Outcome

A coral upright stands in the clearing between the house and the big tree. You play it with fingers or letters. Every note punches a hole in its paper, and the paper then plays the piano back, keys and all. One button lets the scenery go: only the keys are left, floating over the island.

## The design

`src/games/piano/`, a game like the others (spec 21). About 15 KB gzipped. No audio files.

- `keys.ts`, pure: where each key is, which one a finger is on, how many to show, and the letters.
- `roll.ts`, pure: writes playing down as holes, reads it back, and waits for the visitor in a tune they are learning. The paper stops when nobody plays.
- `voice.ts`, pure: one struck string by arithmetic. Three tones to choose from until Cameron picks one: then the other two go.
- `sound.ts`: plays it through `games/audio.ts`. One note in three is drawn, and its neighbours are wound a half step.
- `tunes.ts`: Slow Boat (the island's music), Lantern Hour and Crab Walk, all original.
- `paper.ts`: the roll is a canvas with real holes. The sky is an element behind it.
- `index.ts`, `style.ts`, `icons.ts`: the page.

## Still to do, in this order

1. Cameron picks the tone by ear, on their iPhone. Delete the other two and `setTone`.
2. Join it: a cabinet in `registry.ts`, its words in `src/content/arcade.ts`, a sign, a line in `arcade-games.spec.ts`, a case in `sound-switch.test.ts`.
3. The frame: add `float?(on)` to `ArcadeHost`. While it is on, the frame drops its sign, its backdrop and its colour, and keeps only the back arrow and the sound button.
4. Sound is off until a visitor asks for it. Pressing Play on the piano is asking.
5. The model at `[-11, -7]`, turned 0.62 rad, in LATER_PLACES. One press on Play opens it, with no list first.
6. The island's music fades out while the piano is open.

## Checks

- [x] Unit: every key is found from its own middle, the roll reads back what was played at any frame rate, a tune waits for each note, every tone is in tune and starts and ends silent (`games/piano.test.ts`).
- [x] By hand in Chromium, 390 x 844, 844 x 390, 320 x 568 and 1440 x 900: five fingers, a slide, a cancelled touch, letters, the pedal, playing back, learning, the floating view, Escape.
- [ ] Lint, types with the whole project, and the browser tests.
- [ ] A real iPhone: the delay from finger to sound, the ring switch, and whether it is beautiful.
