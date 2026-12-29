# 44 · The piano

**Status:** built. Cameron's iPhone is the check that's left

Cameron, Dec 23, 2026: "Can we also build a piano on the island that will open up a pretty cutesy style in the same design pattern we have established for a playable in game piano. On touch screen in iOS or android and keyboard for desktop". On Dec 28 they picked the Paper Roll from three drawings, and added: "It should play the piano live if that punchcard works", with "the option to zoom in and have a more iOS Style (or desktop) piano only Hovering interface."

## Outcome

A coral upright stands in the clearing between the house and the big tree. You play it with fingers or letters. Every note punches a hole in its paper, and the paper then plays the piano back, keys and all. One button lets the scenery go: only the keys are left, floating over the island.

## The design

`src/games/piano/`, a game like the others (spec 21). About 15 KB gzipped. No audio files.

- `keys.ts`, pure: where each key is, which one a finger is on, how many to show, and the letters.
- `roll.ts`, pure: writes playing down as holes, reads it back, and waits for the visitor in a tune they are learning. The paper stops when nobody plays.
- `voice.ts`, pure: one struck string by arithmetic: a soft upright, which Cameron chose by ear over a felt and a brighter one.
- `sound.ts`: plays it through `games/audio.ts`. One note in three is drawn, and its neighbours are wound a half step.
- `tunes.ts`: Slow Boat (the island's music), Lantern Hour and Crab Walk, all original.
- `paper.ts`: the roll is a canvas with real holes. The sky is an element behind it.
- `index.ts`, `style.ts`, `icons.ts`: the page.

## On the island

- **It is a place** like the others: `parts/piano.tsx`, one line in LATER_PLACES, a card with one button. The website lists it with the games. Moving it is changing its two numbers in `content/map.ts`.
- **Where:** `[-8, -9.2]`, between the house and the big tree. The drawing had it at `[-11, -7]`, where the camera of a visitor standing at the keys looks over the house's roof. From here nothing is in the way, and a computer's first view has all of it. Its trail goes `by` a point, because the note on its pole stands in the straight way there.
- **The frame** has one new wish it can grant, `float(on)`: the sign, the bulbs, the shade and the colour go, and the back arrow and the sound button stay. Behind it the card, the names and the buttons go too (`bare` in the world's store) and the island runs on. On the website the page behind stays shaded.
- **Sound:** a cabinet marked `aloud` starts with sound on, whatever was chosen for the island, and doesn't change that choice. `hushed` in the store takes the island's music to silence.

**Look changes:** landing, every place, map, website, website-all.

**May change:** `beats.test.ts` (the list of landmarks gains the piano), `world.test.ts` (the list of places and the ground each stands on gain the piano) and `sound-switch.test.ts` (its opening comment counted five games). Each gains a case and no check is taken out. `toys.test.ts`: the spot it clears to see what goes was the clearing the piano now stands in, with nothing left there to take away. It clears another one, thicker with trees, and checks the same things. `piano.test.ts`, which came with this piece: its import line names two more things, for a new check.

## Later

The island's piano softly plays your roll once as you walk away. Drawn, not built.

## Checks

- [x] Unit: every key is found from its own middle, the roll reads back what was played at any frame rate, a tune waits for each note, every note is in tune and starts and ends silent (`games/piano.test.ts`).
- [x] By hand in Chromium, 390 x 844, 844 x 390, 320 x 568 and 1440 x 900: five fingers, a slide, a cancelled touch, letters, the pedal, playing back, learning, the floating view, Escape.
- [x] The whole project: lint, types, unused code, unit tests, size, and the browser tests on Chromium. `piano.spec.ts` holds the visit, the floating view and the way back.
- [x] Weight, on the big land: 189 of 201 draw calls and 305,000 of 331,000 triangles at the landing spot. The website is at 231 of 232 KB of script, and `/play` at 553 of 560.
- [x] Safari's engine, on GitHub, and a place on the big land with every other piece running.
- [ ] A real iPhone: the delay from finger to sound, the ring switch, and whether it is beautiful.
