# 17 · Touch joystick

**Status:** done (session 4), split between two hands in session 6. Waiting for a real iPhone

## Goal

Cameron, Dec 22, 2026: phones get an on-screen thumbstick like most mobile games, for full 360° movement. It rests bottom-right for the right thumb; touching anywhere on the open world moves its centre there. "Imagine a black circle that's the complete radius of the innermost point of the joystick. Now imagine a flat gray circle in the middle of that. When I move the joystick, I don't want it to lean over like a traditional giant red Pac-Man machine bending over. I want it to slide in like 2 dimensions." A little off centre walks; the edge runs.

## Acceptance criteria

- [x] Pure maths in `src/lib/joystick.ts` with unit tests (`tests/unit/joystick.test.ts`): dead zone, speed rises with distance, edge runs (1.35× walk speed), knob clamped to the base, direction in every angle (screen right = world +x, screen up = away from the camera).
- [x] Phones only (`pointer: coarse`), shown once the explorer has landed and hidden while a card is open. Not on desktop.
- [x] Rests bottom-right, clear of the Open button and the places rail, at least 44px.
- [x] Touch the stick to steer from its resting spot. ~~Touch anywhere on the open world and drag more than 10px: the stick jumps under the thumb and steers from there (floating).~~ Replaced in session 6, below.
- [x] The knob slides flat in 2D inside a dark base; it never tilts.
- [x] Taps still work: a still tap walks there or opens a place; a drag never counts as a tap on a place or the ground (300 ms guard after the thumb lifts). Two fingers still pinch to zoom.
- [x] Keys win over the stick on hybrid devices. Steering cancels a card waiting for its beat. Past walking speed the explorer runs: quicker steps, more lean.
- [x] ~~The first-visit hint on phones says "Drag to move, or tap a place to open it."~~ Reworded in session 6, below.

## Two hands (session 6, Dec 22, 2026)

This replaces the floating stick above. Cameron, after using it:

> "I think I'm feeling a little good on the joystick in the right hand and then just allowing users to flip it to the left maybe if you'd like, and having the camera just be the other hand if you're just not touching the joystick, it'll use the camera"

**Decision.** A stick that jumps to any touch and a camera that answers any touch can't both own the open world. Cameron's newest words give the open world to the camera, so the stick stops floating and stays in its corner. The earlier request (1:25 PM the same day, "touching anywhere on the open world moves its centre there") is retired, not forgotten.

**Who owns a finger** is settled when it lands and never changes while it's down (`src/lib/touch-gestures.ts`, pure):

| Finger lands on | It does |
| --- | --- |
| The stick, or within 20 px of it | Steers. Never part of a pinch. |
| The world, alone, and moves less than 10 px | A tap: walk there or open the place, as before. |
| The world, alone, and moves further | Turns the camera, less those 10 px, so the view starts gently and a quick flick isn't lost. |
| The world, with another finger already on the world | Both pinch. When one lifts, the other must move 10 px again before it turns the camera. |

So a thumb on the stick plus one finger is move and look; a thumb on the stick plus two is move and zoom.

- [x] The stick stays put: a drag on the open world turns the camera and never moves the explorer.
- [x] Steering is relative to the view, every frame: pushing up walks away from the camera, also while the other hand is turning it.
- [x] Moving and looking at once: each finger does its own job, and lifting one doesn't disturb the other.
- [x] A button by the minimap flips the stick to the other side; the choice is remembered (`localStorage` `cp-stick-side`). 44px, named for screen readers, away from both thumbs.
- [x] A drag that starts on a place's name turns the camera and doesn't open the place. A tap right after a drag, however quick, still counts.
- [x] Every finger is let go when the tab hides, the app switches or a card opens, so the explorer never runs on alone.
- [x] The stick clears the minimap on a phone held sideways.
- [x] The stick sits 48 px lower than it first did (Cameron, from an iPhone Air: "move joystick control down some"): its base is 116 px above the bottom of the page, or 138 px where the home indicator needs room. The Open button moves to the other side of the row on phones, so the two never overlap.
- [x] The first-visit hint teaches all three: "Move with the stick. Drag to look around. Tap a place to open it."

## Test plan

- Unit: `tests/unit/joystick.test.ts`.
- Unit: `tests/unit/touch-gestures.test.ts` (who owns a finger), `tests/unit/stick-side.test.ts`.
- E2E (`tests/e2e/play.spec.ts`, "touch joystick"): on phones the stick rests in the right half, steers under a synthetic touch (the hint goes away), lets go, and stays put when the world is dragged; not shown on desktop.
- E2E (`tests/e2e/controls.spec.ts`): several fingers at once, on Safari's engine and Chrome: move while looking, pinch, taps after drags, the flip and its memory.
- Real iPhone check still needed (Safari can't run in the sandbox).

## Out of scope

- A second on-screen stick for the camera.
- Haptics.
