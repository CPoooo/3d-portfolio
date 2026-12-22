# 18 · Minimap

**Status:** done (session 5, Dec 22, 2026)

Cameron, Dec 22, 2026, playing `/play` on his iPhone: "I like the play mode, but I do not like the fact that there's no like mini map."

## Goal

A clean map that always tells you where you are, where everything is and which way you're facing, and lets you travel by tapping, without getting in the way of the joystick, the website-mode button or the places rail.

## User stories

- As a visitor on a phone, I glance at the corner and see the island, every place and my arrow, so I never feel lost.
- As a visitor, I tap the map and get a big map where I can pick any place and walk there.
- As a keyboard or screen-reader user, the big map has a list of real buttons for every place.

## Acceptance criteria

- [x] A round map sits top right, under the website-mode button, once the explorer has landed. It hides (and is inert) while a place card is open.
- [x] North-up, matching the camera: world -z is up, +x is right.
- [x] The coastline is the island's real one (`shoreRadius`, shared with the surf), and the ground colours blend exactly as the island blends its biomes (`biomeWeights`, `beachAt`), painted once into a 64x64 image.
- [x] Every place is a dot in its own accent; the explorer is an arrow that follows position and heading every frame without React renders.
- [x] Tapping the map opens a big map (dialog: Esc closes, focus is trapped). Tapping within 3.2 world units of a place walks there and opens it; tapping open ground walks to that spot, kept on the island.
- [x] The 3D world stops rendering while the big map covers it (`mapOpen` in the store), and picks up where it was on close.
- [x] The big map also lists every place as a 44px button with its icon and name.
- [x] Pure geometry in `src/lib/minimap.ts` (`toMap`, `fromMap`, `headingToDegrees`, `coastline`, `pathFrom`, `pickAt`, `mixColours`, `groundPixels`), unit tested.

## Design notes

- Corner map: 88px on phones, 112px from `sm`. The first-visit hint moved below it on phones so they never overlap.
- Big map: on phones the map sits above a two-column list; from `sm` the list sits beside it.
- Place names come from `placeName` in `world.ts`, the one place that decides "About me" versus the title.

## Test plan

- Unit: `tests/unit/minimap.test.ts` (projection round-trip, north-up, heading angles, coastline, picking, colour mixing, pixels).
- E2E: `tests/e2e/minimap.spec.ts`: the map appears below the website button; the big map lists every place as a big enough button; picking one closes the map and sets the explorer walking.

## Out of scope / next

- Fog of war or "visited" ticks (pairs with `(trail :next-unvisited)` in WORLD.md).
- A rotating map. The camera never turns, so north-up is always right.
