# 06 · Art pass

**Status:** todo

## Goal
Make the world look like a finished game, not a prototype: the clean, glossy, sunny feel of a polished sports-party game, entirely original.

## Acceptance criteria
- [ ] Lighting: warm key sun with soft shadows, cool sky fill, subtle rim light on the character; colours graded (tone mapping and a light colour curve) so the palette pops without clipping.
- [ ] Materials: toy-plastic look (soft specular, slight clearcoat on roofs and the character), consistent roughness palette written down in `src/components/world/palette.ts`.
- [ ] Ambient occlusion feel at contact points (baked blob AO under props or a cheap SSAO only on desktop).
- [ ] Water: shoreline foam ring, gentle waves, sparkle; sand gets a wet band near the water.
- [ ] Foliage: grass tufts sway in a shader wind; tree canopies breathe; flowers in 3 colours.
- [ ] Sky: softer gradient with a sun disc and a few big stylised clouds with gentle parallax.
- [ ] A distant ring of low hills or islands so the horizon is never empty.
- [ ] Screens at iPhone, Android and desktop look like a game's marketing screenshot.

## Test plan
- Screenshots reviewed by eye at all three sizes; frame time checked with a Playwright trace on the Pixel 7 profile (note numbers in the log).
