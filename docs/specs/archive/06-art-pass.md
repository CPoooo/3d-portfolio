# 06 · Art pass

**Status:** in progress (session 3 shipped the first pass; see the unchecked items)

## Goal
Make the world look like a finished game, not a prototype: the clean, glossy, sunny feel of a polished sports-party game, entirely original.

## Acceptance criteria
- [x] Lighting: warm key sun with soft shadows, cool sky fill, subtle rim light on the character; colours graded (tone mapping and a light colour curve) so the palette pops without clipping.
- [x] Materials: toy-plastic look (soft specular, slight clearcoat on roofs and the character), consistent roughness palette written down in `src/components/world/palette.ts`.
- [x] Ambient occlusion feel at contact points (baked blob AO under props or a cheap SSAO only on desktop).
- [x] Water: shoreline foam ring, gentle waves, sparkle; sand gets a wet band near the water.
- [x] Foliage: grass tufts sway in a shader wind; tree canopies breathe; flowers in 3 colours.
- [x] Sky: softer gradient with a sun disc and a few big stylised clouds with gentle parallax.
- [x] A distant ring of low hills or islands so the horizon is never empty.
- [ ] Screens at iPhone, Android and desktop look like a game's marketing screenshot.

## Test plan
- Screenshots reviewed by eye at all three sizes; frame time checked with a Playwright trace on the Pixel 7 profile (note numbers in the log).

## Session 3 notes (Dec 22, 2026)
- `src/components/world/palette.ts` holds the palette, surface finishes (`FINISH`) and light rig (`LIGHT`). `terrain.ts` re-exports `PALETTE`.
- Neutral tone mapping instead of ACES, so greens, oranges and blues stay saturated.
- Sun moved to the front right (lower, longer shadows); a cool rim light from behind the island.
- Sky: three-stop gradient, a round sun disc with a halo. Clouds: eight big flat-bottomed clusters with a cool shaded belly.
- Surf: the foam band is built along the real waterline at 192 angles (bisection on `heightAt`), with a lapping lip and bands rolling in.
- Wind: `wind.ts` holds one clock; grass tufts, flowers and palm fronds bend with it (vertex shader), tree canopies breathe.
- Blob contact shadows under every tree, palm, cactus, rock, mesa and landmark (one instanced draw).
- Mesas: smooth columns with baked rock strata and a pale cap, replacing flat-shaded cylinders.
- Far islands pushed out to 135 to 180 units and hazed toward the horizon colour.
- Still open: the "marketing screenshot" bar and a measured frame time on a real phone (the sandbox's software GPU runs at about 1 fps, so no number yet).
