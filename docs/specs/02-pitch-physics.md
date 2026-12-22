# 02 · Pitch physics

**Status:** done (session 1, Dec 22, 2026)

## Goal
Real ball flight for every pitch, so curveballs curve for the right reason. Pure TypeScript, no three.js, so it is fast to test.

## Acceptance criteria
- [x] `simulatePitch(pitch)` in `src/lib/pitch-physics.ts` integrates gravity, quadratic drag and the Magnus force (lift coefficient from spin factor, after Alan Nathan's fits) from release to the front of home plate.
- [x] Frame: metres and seconds; `y` up, `z` from release toward the plate, `x` to the catcher's right. Backspin points along `-x`.
- [x] A four-seamer (backspin) drops less than the same pitch with no spin; a curveball (topspin) drops more.
- [x] A slider moves sideways; a knuckleball (no spin) has no sideways movement.
- [x] Flight time for every preset is between 0.35 s and 0.6 s, and the ball loses speed to drag.
- [x] Results are deterministic, and `positionAt(flight, t)` interpolates between samples for smooth rendering.
- [x] Speeds and spin rates are labelled as simulation in the UI wherever they appear (enforced in spec 06).

## Test plan
`tests/unit/pitch-physics.test.ts`.

## Out of scope
Bat-ball collision (spec 06 uses a simple scripted launch), wind, altitude.
