# 41 · The open island

**Status:** stages 1 and 2 built, with the climb and the glider of 3 and 4. The rest of stage 3 waits for Cameron's phone

## Goal

Cameron, Dec 28, 2026: "Right now I feel restricted on the island". Then, choosing between three drawn islands: "Build the island that will allow the most character and user interactive immersion and playability".

That is **Sundial Island**: a much bigger home island around a tall stone needle whose shadow points at the visitor's real time. You climb it, glide home, and meet the few who live there. Every stage goes live by itself, and every stage adds something to do or someone to meet.

## Why it felt small

Measured on main before this: 43 units across, 7 seconds on foot, with 0.7 between the lowest ground and the highest. Five of the eight places were in the first view. An invisible wall stood one step short of the water. The view never tipped more than 16 degrees above level on a phone and 11 on a computer, and on a computer it never turned at all.

## Stages

1. **Off the edge.** Everything below.
2. **The big land.** Hills, a canyon, a cove and a stream round today's island, which keeps every place where it is. One thing to play. The phone check. (Spec 42)
3. **The needle.** The climb (in stage 2 already), the moving sun, the shadow, the hour stones, a lamp at night.
4. ~~**Glide,** spring pads, the slide down the stream.~~ In stage 2 already.
5. ~~**The others** who live there, and talking to them. Cameron reads every line first.~~ In stage 2 already: Pim, Mags and Otto.
6. **Home,** and changing how the explorer looks, there or anywhere.
7. **Finds,** sounds, and the jetty the boat will leave from.

## Stage 1 · Off the edge

- [x] **The sea is somewhere to go.** The ground runs on under the water: the explorer wades, then floats up to the chest and swims at 72% of a walk. No wall: swimming is for the pale water: past 4 units off the shore a current brings the explorer back, and nobody gets beyond 9 (`lib/water.ts`). A tap on the sea swims there. On the round map the arrow waits at the edge.
- [x] **Shift runs,** as fast as the edge of the joystick (`RUN` in `walk.ts`).
- [x] **A jump button on phones,** under the hand that isn't on the joystick, beside the sun button. It jumps as the finger lands.
- [x] **A mouse looks around:** hold and drag, with the direction and speed a finger has. A click still walks.
- [x] **The camera goes down to the grass** (6 degrees, from 20) and then tips up at the sky by 8 more. Every view there was before is the same to the last decimal, and so are the directions and speeds Cameron settled.
- [x] **The camera stands on the ground the explorer stands on.** On today's island that is half a unit. The hills of stage 2 need it.
- [x] **A beach ball on the plaza** (`lib/ball.ts`): a walk rolls it, a run lifts it, a landing on top of it throws the explorer about 3 up, or nearly 5 with a jump at the right moment. It floats, and the sea brings it back.

**Look changes:** landing, every place, map (by up to half a unit of camera height, and the ball), buttons, welcome.

## Risks

- **Reach.** With a phone held sideways on a first visit the jump button waits for "Got it", like the sun button.
- **Low views.** A palm can stand between the lens and the explorer. The lift only keeps the lens itself out of things.

## Test plan

- Unit: `water.test.ts`, `ball.test.ts` (15,000 frames of being chased round the real island), `camera.test.ts` "looking up".
- Browser: `controls.spec.ts` (mouse, Shift, jump button on both kinds of phone view), `world.spec.ts` (wade, swim and back, the ball).
