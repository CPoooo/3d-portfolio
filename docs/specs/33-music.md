# 33 · Music and transitions

Cameron, Dec 23, 2026: "Everywhere needs to be beautiful and not too loud ... And beautiful animations and beautiful sounds in between transitions." This lifts the line in [09](09-sound.md) that puts music out of scope. Record it in `docs/DECISIONS.md` when this merges.

## Outcome

With sound on, quiet original music follows you round the island. It is one piece, and it changes with where you stand: the whole band on the beach, fewer players and more air under the trees, dry strings and drums on the red rocks, everybody in at the arcade, an electric piano at night. Opening a card, walking into the arcade and crossing to the website each get one short movement with its own sound.

## The piece

**Slow Boat**: a guitar on the off-beats, an upright bass, hand drums, and a steel pan that takes its time. G major, 92 beats a minute, 16 bars, 41.7 seconds. Cameron picked it on Dec 24.

It replaced Low Tide, a thumb piano over soft pads, which was live for a few hours. Cameron liked how clean it was and nothing else: too much like a daycare. What he asked for is "just like what a cartoon island video game would sound like": fun and playful, never scary, with space in it. So:

- No nursery sounds: no thumb piano, glockenspiel, toy keyboard or recorder. The play is in the timing, not in the instrument.
- Far things are wide, slow and mostly air. Near things are small, dry and gone at once, like a cut-out in front of a view.

## The design

- `src/lib/music.ts`, pure: the places, the hours, how loud each layer is in each, the form, and the level. Unit tested.
- `src/components/world/music-scores.ts`: the piece, and the notes that go with each transition. All original (D11).
- `src/components/world/music-voices.ts`: the instruments, drawn by arithmetic like the effects. No audio files, no samples.
- `src/components/world/music-engine.ts`: plays them with WebAudio, a moment ahead of time. Everything passes the effects' -12 dB ceiling.
- `src/components/world/island-sound.ts`: effects and music together, following the explorer and what is open. `sound-switch.ts` loads it after the first tap, and keeps it while a visitor crosses to the website.
- `src/lib/crossing.ts`: three sheets of cut paper slide over, the other page opens behind them, and they slide away. 0.84 s, and however long the page needs.
- A card unfolds from the edge it stands on, and folds away.
- **One tune, many clothes.** Every layer keeps time together, so walking somewhere only fades layers in and out. Nothing restarts.
- **The day turns, and so does the music.** Time is one number from 0 to 1, round the clock. Every place has a noon and a midnight, and each hour between is a blend of the two by loudness, so a wheel under a finger can take it round and round with no switch and no dip. The clock wheel only has to call `day(turn)` on the music engine, through `island-sound.ts`. Until it exists, it is always noon.
- **Not grating.** Four times through make one round: whole tune, second half only, first half only, no tune at all. The picking changes with them, a stray high note is never in the same place twice, and no two notes land with quite the same weight.
- **Transitions are in key.** The paper's own sound is an effect. The notes with it come from the piece's scale.

## Must stay true

- Everything in 09: silent until one tap, that tap remembered, no audio context and nothing downloaded while sound is off, nothing running in a hidden tab, down to a quarter behind an open card or game.
- Music sits behind the footsteps: about -34 LUFS by day and -35 at night, 5 less on the website, never above -15 dB at the peak.
- The website never starts music. It goes on playing what was already on, and shows a button that stops it.
- With reduced motion, a transition is simply there.
- No transition is longer than 1.2 s, and a tap skips the crossing.

## Checks

- [x] Unit: bars add up, every note is one its instrument can play, no two notes grind (a semitone apart, held together), and every place has something to hear.
- [x] Measured from rendered audio: level by place, peak, no click at the seam, ten minutes with no round exactly like the last.
- [x] Browser (`sound.spec.ts`): no audio before the tap, one context after it, asleep in a hidden tab, remembered, over to the website and stopped there.
- [x] Cameron heard Slow Boat on a private page and chose it over two others.
- [ ] Cameron listens on the island itself, on their phone. No number says whether it is beautiful.

## Out of scope

The clock wheel, and the sounds of things that don't exist yet.
