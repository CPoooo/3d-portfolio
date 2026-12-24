# 09 · Sound

## Outcome

One tap and the island has a voice: soft waves, a bird now and then, footsteps that change from grass to sand, and a small sound for each place's moment. Until that tap, silence.

## The design

- `src/lib/sound.ts`, pure: which sound for which event, how loud, how often, and which ground is underfoot (from `biomeWeights`). Unit tested.
- `src/components/world/sound-engine.ts`: makes the sounds with WebAudio. No audio files. Loaded only after the first tap on the button.
- One speaker button, 44 px, near the minimap. The choice is kept in `cp-sound`. Browsers only allow sound after a tap, so a returning visitor who had it on hears it from their first touch.
- The world says what happened ("step", "beat:printer", "card-open", "lever-stop"). The engine decides what it sounds like. Nothing in the world imports the engine.
- An open card or game turns the world down to a quarter. The arcade's frame passes `sound` on to the game.
- The rewind lever gets a falling and rising tone that follows the slider.

## Must stay true

- With sound off, no audio context exists and nothing of the engine is downloaded.
- Never louder than -12 dB at the peak, and no sound shorter apart than 60 ms, so a fast runner doesn't rattle.

Look changes: the new button, landing spot.

## Checks

- [x] Unit: every event has a sound, the ground is chosen right on grass, sand and rock, and steps can't come too close together.
- [ ] Browser: no audio context before the tap, one after it, none running in a hidden tab, and the choice is remembered. Safari's engine included.
- [ ] Cameron listens on his phone with the ring switch both ways. Only he can judge whether it's nice.

## Out of scope

Voices. Music has its own spec, [33](33-music.md) (D36).

## Handover: the sounds are made, nothing is connected yet

Built early on `build/09-sound`, in new files only. The island doesn't use any of it until row 9 connects it. Rebase this branch first.

| File | Holds |
| --- | --- |
| `src/lib/sound.ts` | the one list of sounds, their loudness and pacing, the ground underfoot, the lever's pitch, `say` and `listen`, and the remembered choice |
| `src/components/world/sound-scores.ts` | what each sound is made of, and the arithmetic that draws it. A new sound is one line in the list and one score here |
| `src/components/world/sound-engine.ts` | plays them. Only the speaker button may import it, with `import()` |

**Proven.** Unit tests cover every rule above and measure every sound: length, clicks, rumble, hiss, and loops with no seam. In Chromium's real audio, a busy walk stays under -14 dB. Every sound fired at once, far past what the island can do, stays at -12.1 dB.

**Heard by Cameron, Dec 22.** He listened on a separate page, asked for the waves and birds to sit further behind the footsteps, and then said "They're right". A unit test holds that balance. He asked for no other changes.

**Not proven.** The ring switch both ways, how it sounds inside the island, and the browser checks on Safari's engine. No fresh-eyes review of the diff yet.

**Connected with the music, Dec 24:** steps 1 to 4, 7 and 8, in `island-sound.ts` and `sound-switch.ts`. Steps 5 and 6 wait for the lever, the gardener and the Todo API. Each only has to `say` its event.

**Row 9 connects:**

1. The speaker button. Make the `AudioContext` inside the tap, then `import()` the engine and pass it in. Safari can refuse a context made after the `import()` answers. A second tap calls `close()`.
2. A returning visitor who had it on: the same, on their first `pointerup` or key press. A `pointerdown` from a finger doesn't count as a tap.
3. Steps, where `character.tsx` plants a foot: `say("step", groundUnder(biomeWeights(x, z), beachAt(x, z)))`.
4. Moments: `say(beatEvent(place.landmark))` in `arrive`, `say("land")` with `markLanded`, and `card-open` and `card-close` where the open card changes.
5. Later places use `beat:arcade`, `beat:lever` and `beat:gardener`. If they add those landmarks to `BEAT_MS`, a test already holds the list to it. The rest are `lever-stop`, `gardener-water`, `gate-send`, `gate-pass` and `gate-bounce`.
6. The rewind slider: `engine.lever(position)`, 0 for bare ground and 1 for today, on every move. The tone fades by itself.
7. `engine.duck(cardOpen || gameOpen)`.
8. The browser checks above, and `npm run budget`: nothing of the engine or the scores before the first tap.
