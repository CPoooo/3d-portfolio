# 17 · Touch joystick

**Status:** done (session 4)

## Goal

Cameron, Dec 22, 2026: phones get an on-screen thumbstick like most mobile games, for full 360° movement. It rests bottom-right for the right thumb; touching anywhere on the open world moves its centre there. "Imagine a black circle that's the complete radius of the innermost point of the joystick. Now imagine a flat gray circle in the middle of that. When I move the joystick, I don't want it to lean over like a traditional giant red Pac-Man machine bending over. I want it to slide in like 2 dimensions." A little off centre walks; the edge runs.

## Acceptance criteria

- [x] Pure maths in `src/lib/joystick.ts` with unit tests (`tests/unit/joystick.test.ts`): dead zone, speed rises with distance, edge runs (1.35× walk speed), knob clamped to the base, direction in every angle (screen right = world +x, screen up = away from the camera).
- [x] Phones only (`pointer: coarse`), shown once the explorer has landed and hidden while a card is open. Not on desktop.
- [x] Rests bottom-right, clear of the Open button and the places rail, at least 44px.
- [x] Touch the stick to steer from its resting spot. Touch anywhere on the open world and drag more than 10px: the stick jumps under the thumb and steers from there (floating).
- [x] The knob slides flat in 2D inside a dark base; it never tilts.
- [x] Taps still work: a still tap walks there or opens a place; a drag never counts as a tap on a place or the ground (300 ms guard after the thumb lifts). Two fingers still pinch to zoom.
- [x] Keys win over the stick on hybrid devices. Steering cancels a card waiting for its beat. Past walking speed the explorer runs: quicker steps, more lean.
- [x] The first-visit hint on phones says "Drag to move, or tap a place to open it."

## Test plan

- Unit: `tests/unit/joystick.test.ts`.
- E2E (`tests/e2e/play.spec.ts`, "touch joystick"): on phones the stick rests in the right half, jumps under a synthetic touch drag on the world, steers (the hint goes away) and lets go; not shown on desktop.
- Real iPhone check still needed (Safari can't run in the sandbox).

## Out of scope

- Camera turning with a second stick or drag; the camera stays behind the explorer.
- Haptics.
