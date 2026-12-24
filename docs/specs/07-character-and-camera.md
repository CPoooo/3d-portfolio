# 07 · Character feel and camera

**Status:** in progress (character: sessions 3 and 4; camera: done in session 6, waiting for a real iPhone; footprints still open)

## Acceptance criteria: character
- [x] Acceleration and deceleration curves, turn-in-place smoothing, squash on stop and stretch on start.
- [ ] Footstep dust puffs and soft footprints on sand. (Puffs done, red on the mesa; footprints not yet.)
- [x] Idle animation after 3 s (look around, small hop).
- [x] A short arrival flourish when a card opens (turn to face the landmark, little wave).
- [x] Unit tests for the motion curves in `src/lib/walk.ts`.

## Camera (session 6, Dec 22, 2026; this is spec 23's camera half)

Cameron, after playing on his iPhone:

> "I would honestly like it to be a little not floaty. I want it attached on the character well. I want it back a little bit from where it's at now. You should be able to zoom out via pinching though and like look around"

> "having the camera just be the other hand if you're just not touching the joystick, it'll use the camera"

### Why it felt floaty

The old camera chased the explorer with an exponential lerp (rate 3 per second). That kind of follow trails by `speed / rate`, so it sat 2.1 units behind at a walk and 2.8 at a run, and slid for about a second after every stop. The aim chased separately at 2.6, so the explorer also wandered around the screen. No stiffness value fixes that; only smaller lag. So the follow has no spring at all: the camera's position is computed from the explorer's position each frame. The explorer's own speed already eases in and out, which is all the softness the camera needs.

There was a second cause, found by the planning session. The wide opening shot was timed from the scene's clock, and React Three Fiber sets that clock back to 0 on every `setFrameloop` call, which the page made whenever anything changed: landing, setting off, nearing a place, opening a card. Each time, the camera swung out and settled again. The opening now counts its own time (`openingShot`), and `setFrameloop` is called only when the world really pauses or resumes.

### Design

One pure function, `cameraPose` in `src/lib/camera.ts`, turns (explorer position, yaw, tilt, zoom, framing) into (camera position, aim point). The scene only copies the answer onto the camera.

- **Orbit.** The camera sits on a sphere around the explorer: `distance`, `pitch` above the ground, `yaw` around it. Yaw 0 is behind the explorer on +z, exactly where the camera has always been, so mouse and keyboard visitors see the same world the same way up.
- **Attached.** Nothing eases the follow. Only deliberate changes ease: zoom, the card lean-in, and the sideways framing toward a place you tapped.
- **Framing.** The aim leans toward a place only when you asked to go there (a tap, the rail, the map) or its card is open. It used to lean toward anything you walked past, which moved the view while you were steering.
- **Lift.** Now that the camera turns, a mesa or the lighthouse can end up in front of the lens. When something tall stands along the last stretch of the camera's arm, the camera rises over it (`liftOver`), smoothly with distance. It never pulls in, so the zoom you chose stays put.
- **Look directions.** One fixed speed wherever the finger lands, the way phone games with a joystick do it, in the direction they call inverted: the world goes with the finger, so swipe right to look left and swipe down to look up. Cameron picked it on his phone after trying both. `LOOK` in `camera.ts` holds both speeds, taken from Roblox's touch camera; flip both signs to change the direction. Also tried on Dec 23 and dropped: a drag that held on to the spot of ground under the finger (commit 31e5f17). It is exact, but its speed and direction change with where you touch, so the thumb can't learn it.
- **Persistence.** The view stays where you leave it. It doesn't swing back on its own.

### Values

| | Portrait | Landscape and desktop |
| --- | --- | --- |
| Field of view | 52° | 42° |
| Distance at zoom 1 | 21.7 (was 18.9) | 18.0 (was 15.7) |
| Resting pitch | 37.5° (same) | 30.6° (same) |

| Value | |
| --- | --- |
| Zoom range | 0.6 to 3 of the distance above (was 0.7 to 1.45 of a shorter one), so more than twice as far out as before and no less close |
| Pitch range | 20° to 65° |
| Turn speed | 0.4° per px across, 0.23° per px up and down (a 150 px swipe turns 60°) |

### Acceptance criteria
- [x] The camera keeps the same offset from the explorer at any walking or running speed: zero lag, on any frame rate.
- [x] Resting distance is 15% further back than session 5, same angle.
- [x] The explorer stays centred across and in the lower-middle of the screen at every yaw, pitch and zoom.
- [x] A 150 px sideways swipe turns the view 60°; pitch stops at 20° and 65° and answers at once when you swipe back.
- [x] Pinch and wheel reach 3x: the island from shore to shore, front to back on a phone and all of it held sideways or on desktop. (2.2x was tried first and still cut the island off.)
- [x] Names that would overlap when zoomed out give way to the place nearest the explorer (`src/lib/declutter.ts`), without flickering.
- [x] The lens never ends up inside a landmark, tree or mesa, at any position, yaw, pitch or zoom. (Checked against the real landmarks, and against made-up scenery of the scatter's own sizes.)
- [x] Yaw 0 with no input looks along -z, as before; the mouse never turns the camera.
- [x] Walking with keys or stick is relative to the view: up is always away from the camera (spec 17).
- [x] The wide opening shot plays once per visit. Landing, setting off, nearing a place, opening a card or closing the map never replays it.
- [x] Lean-in on an open card, the wide opening shot, labels, minimap, taps and website mode still work.

### Cost, measured before and after on the same machine

Script for `/play` +1.8 KB, draw calls and triangles at the landing spot unchanged (184 against 188 calls).

### Test plan
- Unit, `tests/unit/camera.test.ts`: each value above; a simulated run at 20, 60 and 120 fps with zero lag; the explorer's place on screen through a real `PerspectiveCamera`; a sweep of positions, yaws, pitches and zooms against the real places for the lift.
- E2E, `tests/e2e/controls.spec.ts`: turning and pinching move the DOM place labels, read off the page; the labels never draw together when setting off or closing the map (this failed before the fix).
- By eye: phone portrait, phone landscape and desktop, at rest, turned to all four sides, zoomed fully out.

### Out of scope
- A free camera that leaves the explorer ("maybe activate camera free roam or something"): a maybe for later.
- Turning the camera with a mouse or keys.
- Fading props that stand between the camera and the explorer. The lift clears the lens; a tree near the explorer can still cover it for a moment.

## Session 3 notes (Dec 22, 2026)
- Pure curves in `src/lib/walk.ts`, tested in `tests/unit/feel.test.ts`: `approachSpeed` (accel 26, decel 38), `arrivalSpeed` (eases into the stop, floor 1.6), `frameAim` (camera eases at most halfway toward a place within 14 units), `clampZoom`, `idlePose` (look-around after 3 s, a small hop every 5.5 s).
- The explorer coasts to a stop after keys are released, stretches when setting off, squashes when stopping, turns its head while idle, and waves when a card opens.
