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

- [ ] Unit: every event has a sound, the ground is chosen right on grass, sand and rock, and steps can't come too close together.
- [ ] Browser: no audio context before the tap, one after it, none running in a hidden tab, and the choice is remembered. Safari's engine included.
- [ ] Cameron listens on his phone with the ring switch both ways. Only he can judge whether it's nice.

## Out of scope

Music, voices, and sound in website mode.
