# 07 · Character feel and camera

**Status:** in progress (session 3)

## Acceptance criteria
- [x] Acceleration and deceleration curves, turn-in-place smoothing, squash on stop and stretch on start.
- [ ] Footstep dust puffs and soft footprints on sand. (Puffs done, red on the mesa; footprints not yet.)
- [x] Idle animation after 3 s (look around, small hop).
- [x] A short arrival flourish when a card opens (turn to face the landmark, little wave).
- [ ] Camera: framing eases toward the place you're approaching; gentle zoom when a card opens; never clips into landmarks.
- [x] Optional pinch to zoom on phones, wheel on desktop, both clamped.
- [x] Unit tests for the motion curves in `src/lib/walk.ts`.

## Session 3 notes (Dec 22, 2026)
- Pure curves in `src/lib/walk.ts`, tested in `tests/unit/feel.test.ts`: `approachSpeed` (accel 26, decel 38), `arrivalSpeed` (eases into the stop, floor 1.6), `frameAim` (camera eases at most halfway toward a place within 14 units), `clampZoom` (0.7 to 1.45), `idlePose` (look-around after 3 s, a small hop every 5.5 s).
- The explorer coasts to a stop after keys are released, stretches when setting off, squashes when stopping, turns its head while idle, and waves when a card opens.
- Camera: low third-person framing (horizon and sky in shot), eases toward the place you're walking to, leans in for an open card, pinch and wheel zoom.
- Still open: footprints on sand; the camera can still pass through a tall prop between it and the explorer (needs a fade or a pull-in).
