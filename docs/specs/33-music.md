# 33 · Music and transitions

Cameron, Dec 23, 2026: "Everywhere needs to be beautiful and not too loud ... And beautiful animations and beautiful sounds in between transitions." This lifts the line in [09](09-sound.md) that puts music out of scope. Record it in `docs/DECISIONS.md` when this merges.

## Outcome

With sound on, quiet original music follows you round the island. It is one piece, and it changes with where you stand: open on the beach, thin and wooden under the trees, a bounce in the arcade, bells at night. Opening a card, walking into the arcade and crossing to the website each get one short movement with its own sound.

## The step this branch does

Three complete directions, for Cameron to hear and choose from. Only the one they pick is kept: the other two are deleted before this merges.

| | Low Tide | Paper Boats | Lantern Hour |
| --- | --- | --- | --- |
| Feel | a warm thumb piano over soft pads | a small folk waltz, picked guitar and whistle | a felt piano, half asleep |
| Key, metre, speed | D major, 4/4, 76 | G major, 3/4, 112 | E flat, leaning Lydian, 4/4, 68 |
| Once through | 16 bars, 50.5 s | 32 bars, 51.4 s | 16 bars, 56.5 s |

## The design

- `src/lib/music.ts`, pure: the places, the hours, how loud each layer is in each, the form, and the level. Unit tested.
- `src/components/world/music-scores.ts`: the three pieces as notes. All original (D11).
- `src/components/world/music-voices.ts`: the instruments, drawn by arithmetic like the effects. No audio files, no samples.
- `src/components/world/music-engine.ts`: plays them with WebAudio, a moment ahead of time. It takes the same context and the same -12 dB ceiling as the effects, and loads with them, after the first tap.
- **One tune, many clothes.** Every layer keeps time together, so walking somewhere only fades layers in and out. Nothing restarts.
- **The day turns, and so does the music.** Time is one number from 0 to 1, round the clock. Every place has a noon and a midnight, and each hour between is a blend of the two by loudness, so a wheel under a finger can take it round and round with no switch and no dip. The wheel itself is a later piece.
- **Not grating.** Four times through make one round: whole tune, second half only, first half only, no tune at all. The picking changes with them, a stray high note is never in the same place twice, and no two notes land with quite the same weight.
- **Transitions are in key.** Their notes come from the scale of the piece that is playing, so they never clash with it.

## Must stay true

- Everything in 09: silent until one tap, that tap remembered, no audio context and nothing downloaded while sound is off, nothing running in a hidden tab, down to a quarter behind an open card or game.
- Music sits behind the footsteps: about -33 LUFS, never above -17 dB at the peak.
- With reduced motion, a transition is simply there. Its sound still plays, because sound has its own switch.
- No transition is longer than 1.2 s, and a tap skips it.

## Checks

- [x] Unit: bars add up, every note is one its instrument can play, no two notes grind (a semitone apart, held together), and every place has something to hear.
- [x] Measured from rendered audio: level by place, peak, no click at the seam, ten minutes with no round exactly like the last.
- [ ] Cameron listens on their phone and picks. No number says whether it is beautiful.

## Out of scope here

Joining it to the world, the speaker button and the real transitions. That is the next step, with 09.
