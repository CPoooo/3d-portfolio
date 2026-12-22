# 08 · Place interactions

**Status:** in progress (session 4: every place reacts and plays its arrival beat, live)

## Goal

Walking up to a place should feel like a game, not a menu. Every place notices the explorer as they come near, and plays one short, satisfying moment (a **beat**) when they arrive, before its card opens. The beat is skippable and never slows a visitor who just wants the content.

## Two layers

1. **Notice** (`attention`, 0..1): eases up while the explorer stands near a place and back down when they leave. Continuous and gentle: a door swings open, a flag goes up, a note lifts toward you, a flower opens, a rotor speeds up, a beam brightens, a printer's light blinks faster.
2. **Beat** (`t`, 0..1 over the place's `BEAT_MS`): starts when the explorer arrives at a place they were sent to, or when the visitor opens it with the button or Enter. The card opens when the beat ends, or at once if the visitor taps or presses Open during it.

## User stories

- As a recruiter on a phone, I tap "Résumé" in the list, my explorer walks to the printer, the printer prints a sheet that rises out of the top and tips toward me, and the résumé card opens. I didn't have to wait more than about a second.
- As a visitor walking around with the keys, the house door swings open as I come close and a warm light spills out, so I know I can go in.
- As someone impatient, I tap during the printing and the card opens immediately.

## Acceptance criteria

- [x] Pure curves live in `src/lib/beats.ts` with unit tests (`tests/unit/beats.test.ts`); components only read them.
- [x] No beat lasts longer than 1.2 s; the card opens at the end of it.
- [x] Reduced motion: the delay is 0 (the card opens at once). (The 3D world doesn't mount with reduced motion anyway; this keeps the rule true if that ever changes.)
- [x] A tap on the ground, the place, its label, or the Open button during a beat opens the card at once. Walking away with the keys cancels the pending card.
- [x] Opening from the Open button or Enter still plays the beat behind the card (no delay).
- [x] **Résumé printer:** idle sheet just peeks out of the top slot; near, the light blinks fast and the print head shuttles; the beat feeds a printed sheet up out of the slot, pops it and tips it toward the visitor. It slides back in when the visitor leaves and the card is closed.
- [x] **About pole:** the note lifts toward the visitor when near; the beat peels it up toward the camera with a bigger flutter.
- [x] **Mailbox:** the flag goes up when near; the beat drops the front lid and a letter hops out and spins.
- [x] **House:** near, the door swings open and the windows glow, showing a warm room light; the beat flings the door wide and the house gives a little squash.
- [x] **Tree:** near, the crown sways a little more; the beat shakes it and leaves fall and fade.
- [x] **Cactus:** near, the flower opens; the beat pops it.
- [x] **Windmill:** spins faster near, bursts during the beat.
- [x] **Lighthouse:** beam brighter and faster near; the lamp flashes in the beat.
- [x] The camera leans in during the beat, and the explorer waves as it starts.
- [x] Cheap: a handful of small meshes per place, no new materials or geometry created in the frame loop.

## Design notes

- Every curve is a function of `(attention, t)` so it can be tested without three.js: `doorAngle`, `printerSheet`, `noteLift`, `bloomScale`, `rotorSpeed`, `beamPower`, `windowGlow`, `shake`, `leafFall`, `lidAngle`, `letterHop`, `houseSquash`.
- `hump(t)` is the one shared envelope (0 → 1 → 0), so beats rise and settle the same way across the island.
- The store holds `world.beat` (which place, when it started) and `world.pendingOpen` (which card opens, when). The character's frame loop opens the card when it is due.

## Test plan

- Unit: `tests/unit/beats.test.ts` (durations, reduced motion, every curve stays in range, settles back to rest, door and note open further in the beat than when merely near, the sheet is hidden at rest and fully out at the end).
- E2E: the existing "picking a place walks there and opens its card" and "résumé printer links the real PDF" flows still pass with the beat in between.
- Screenshots at 390 and 1440 of the printer mid-print and the house with its door open.

## Out of scope

- Sound for each beat (spec 09 picks these up by name).
- Interiors you can walk into.
