# 06 · The at-bat

**Status:** todo (spec drafted; refine at the start of the session that builds it)

## Goal
Tap a lineup spot (or tap the field to take the next one): the pitcher winds up, the pitch flies with real physics, you swing with one tap, and the ball goes out to where that section's card opens.

## Acceptance criteria
- [ ] Ball flight comes from `simulatePitch()` for that at-bat's pitch type, rendered with `positionAt()`.
- [ ] One tap or click anywhere on the field, Space or Enter swings. Contact window is generous (about 250 ms). A miss still ends with the card open ("caught looking").
- [ ] Tapping a lineup name auto-swings, so nobody has to time anything.
- [ ] A small, quiet readout labels the pitch: type, simulated speed and spin, marked "sim".
- [ ] Reduced motion: no flight; the card opens directly.
- [ ] Keyboard: arrows/WASD move the lineup selection; Enter swings; Esc closes the card.
- [ ] Every at-bat opens the same card component as spec 03.

## Test plan
- Unit: timing window logic (`src/lib/at-bat.ts`).
- E2E: tap a lineup name, the card for that at-bat opens within 3 s on all projects; keyboard path on desktop.
