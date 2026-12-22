# 05 · World stage 1: island, landmarks, character, tap to walk

**Status:** done (session 2, Dec 22, 2026)

## Goal
A first world that is already lovely and fully usable: a round grassy island in a bright sea under a blue sky, a landmark per place, a character you walk with a tap or the keyboard, and cards that open when you reach a place.

## User stories
- As a phone visitor, I open `/play`, see the world in about a second, tap a house, my character walks there and the project opens.
- As a visitor who doesn't want to play, I tap a name in the places rail and the same thing happens for me.
- As a visitor with reduced motion or a weak device, I get the places rail and cards with no 3D.

## Acceptance criteria
- [x] `src/components/world/world-scene.tsx`, loaded with `next/dynamic` and `ssr: false`, only when `resolveMode()` is `"play"`.
- [x] Island, beach ring, animated sea, gradient sky, drifting clouds, decorative trees, flowers and rocks, all built in code (no downloads). Repeated scenery is instanced.
- [x] One landmark per place from `buildPlaces()`, each with a floating name label (DOM) and a ground ring that lights up when you're close.
- [x] Original character: rounded body, head, hands and feet, with a procedural walk (bob, swinging hands, stepping feet, lean). No third-party likeness.
- [x] Tap or click the ground to walk there; tap a landmark (or its label) to walk to it and open its card on arrival. Arrow keys / WASD walk; Enter or E opens the place you're at.
- [x] A DOM prompt ("Open <name>") appears when you stand at a place; tapping it opens the card.
- [x] The places rail lists every place as a 44px+ button; tapping one walks there and opens it. With reduced motion it opens the card directly.
- [x] Camera follows smoothly from a three-quarter view; portrait screens pull back so more of the island fits.
- [x] DPR capped at 1.75 on touch devices and 2 elsewhere, lowered by a performance monitor under load. Rendering pauses when the tab is hidden.
- [x] An error boundary removes the scene if it throws; the DOM keeps working.
- [x] No baseball, and nothing personal in the world.

## Test plan
- E2E `tests/e2e/play.spec.ts`: canvas present in Play mode; absent with `reducedMotion: "reduce"`; each place in the rail is a 44px button; a place opens its card with real content; Esc closes; Lame mode toggle stores `lame`.
- Screenshots at iPhone, Android and desktop sizes, reviewed by eye.

## Known gaps (carried into 06 to 10)
- Lighting and materials are good, not yet AAA (06).
- Walk cycle is procedural and simple; camera has no collision or framing of places (07).
- Places open a card but don't animate (08). No sound (09). No loading screen beyond a fade (10).
