# 42 · The big land

**Status:** built. Stage 2 of the open island (spec 41). The needle's climb and the glider came forward from stages 3 and 4, because a big place needs a way up and a way home

**May change:** `tests/unit/water.test.ts`, `tests/unit/ball.test.ts`, `tests/e2e/toys.spec.ts`, `.github/workflows/frames.yml`. The sea now starts at a coast that isn't round, a ball can roll off a tower 39 high, the ice cream cart has moved, and frames.yml only ever took pictures for this work.

## Goal

Cameron, Dec 28, 2026: "I want that thing to be fucking crazy." Eleven times the ground, and something to do on every part of it, with every place exactly where it was.

## What there is

- [x] **The land.** 160 units from end to end, about 20 seconds at a run. A meadow that climbs to the Needle, woods, west hills with a stream, a red plateau with a canyon through it, and a round cove with an islet in the north.
- [x] **The first thing anyone sees is all of it.** The opening shot starts out over the beach with the whole Needle in the picture, waits a moment, then swoops in as the explorer drops out of the sky (`openingPose` in `lib/camera.ts`).
- [x] **Today's end hasn't moved.** Within 20 of the plaza the ground is the old island's, to the last bit (`land.test.ts`). Beyond that the old shore is gone, except on the south beach.
- [x] **The Needle.** A walkway goes 2.75 times round the outside to a flat top 39 up, with a ring to stand in. Each turn stands inside the one below, so every spot on the ground still has one height. While they climb, the view comes round by itself to face the tower, unless a hand has turned it.
- [x] **Cliffs, drops and slopes** (`lib/footing.ts`). A wall turns a step along itself. A ledge leaves the feet in the air at the height they had. Nothing hurts.
- [x] **A glider** (`lib/glide.ts`). Jump again in the air: it opens, and the stick steers. Again: it folds. From the Needle it reaches past the plaza. A tap somewhere flies there.
- [x] **Eight spring pads,** three to five times as high as the beach ball throws.
- [x] **The stream carries** whoever steps in down to the sea.
- [x] **Twenty-four sparks** to find, one for each hour. Found ones are kept on the visitor's own device. Find them all and the glider turns gold.
- [x] **The map** widens to the whole island as the explorer leaves the plaza. The big one has a button to change over, and shows which sparks are left.
- [x] **Pim, Mags and Otto live here** (spec 41, stage 5, built on its own branch). Pim is by the plaza. Mags is on top of the Needle, beside the ring. Otto is on the stair the date says, close to the edge, so others can get by. Cameron read all 48 lines and said to use them, and then 19 more. A name pops up over a head from close by, and pressing it talks to them.
- [x] **Taps still take you anywhere.** `lib/wayfinder.ts` plans long walks on a coarse grid that knows what is too steep, and `lib/route.ts` the last steps between its corners. A tap on the Needle walks up it.

- [x] **The butterfly and the ice cream cart** came along. The butterfly sets off from the new flowers too. The cart stands nearer the beach than before, because Pim walks round the plaza where it stood.

## How it is drawn

`land.ts` holds one height for each spot. It is worked out once on a grid of 1.5, and everything shares that grid: the mesh, the feet, the surf and the shore on the map (`shoreline.ts`), and the shallows in the sea. So what you see is what you stand on.

What grows there (`land-scatter.ts`) is drawn by `herd.tsx`: one call for what is near, with shadows, and one plainer for what is far and in view. The landing view costs what it did before (under 201 calls and 331,000 triangles, Pim included). To make the room, the plaza's trees, clouds, printer and cactus were drawn in fewer pieces.

A tree between the lens and the explorer turns into a fine sieve there (`see-through.ts`), so nobody loses themselves in the woods.

**Look changes:** landing (land behind the places where there was sea), every place, map, sky (clouds further out).

## Needs Cameron

- **His iPhone, before stage 3:** is it smooth at the landing view, on the hill below the Needle, and gliding from the top?

## Risks

- **A phone's speed is an estimate** until then. If it isn't smooth, the land shrinks before anything is added.
- **The canyon's walls** are cut in facets of 1.5. Up close they look folded.

## Test plan

- Unit: `land.test.ts`. The climb on foot, 24,000 steps of running into things, the way home from every spark, nothing planted on a path.
- Browser: `land.spec.ts`. A spring and the glider with real keys and a real button, a tap up the Needle, the map's two sizes.
