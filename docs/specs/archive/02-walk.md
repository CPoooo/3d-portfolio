# 02 · Walking, collisions and proximity

**Status:** done (session 2, Dec 22, 2026)

## Goal
All movement rules as small pure functions, so the scene stays thin and the feel can be tuned with tests.

## Acceptance criteria
- [x] `src/lib/walk.ts`: `stepToward` moves at a set speed, never overshoots and reports arrival.
- [x] `inputVector` turns held keys (WASD, arrows) into a unit vector; opposite keys cancel.
- [x] `clampToIsland` keeps the character inside the walkable radius.
- [x] `resolveCollisions` pushes the character out of landmark footprints.
- [x] `nearestPlace` returns the closest place within the interaction radius, or null.
- [x] `approachPoint` gives the spot in front of a place where the character stops to open it.

## Test plan
- Unit: `tests/unit/walk.test.ts`.
