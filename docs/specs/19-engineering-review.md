# 19 · Engineering review

**Status:** in progress (started session 5, Dec 22, 2026)

Cameron, Dec 22, 2026: "treating this like we're not fucking around ... whatever anthropic would do, we need to do here, whatever Google would do with agentic coding ... make sure to be using foundational principles."

The standard every session holds the code to (also in PROMPT.md, ENGINEERING STANDARD):

1. Typed, pure, unit-tested logic in `src/lib`, separate from rendering.
2. One source of truth for every fact, constant and rule. No copies.
3. No magic numbers without a name and a one-line reason.
4. No dead code.
5. Small commits with messages that say why.
6. Performance budgets measured, not guessed.
7. Accessibility checked (keyboard, screen reader, 44px targets, reduced motion).
8. Every session reviews the last session's code before adding features.

## Findings (session 5)

| # | Finding | Fix | Status |
| --- | --- | --- | --- |
| 1 | The surf had its own copy of the waterline search and its own `SEA_LEVEL`. | `SEA_LEVEL` and `shoreRadius` live in `terrain.ts`; the surf and the minimap both use them. | done |
| 2 | "About me" versus the title was decided in four components and two tests. | `placeName` in `world.ts`, used everywhere. | done |
| 3 | `shadows="soft"` asks three r186 for a shadow type it removed; it warns on every load and falls back to PCF. | Ask for PCF directly (same look, no warning). | done |
| 4 | The website (`/`) still mounts the old three.js hero background (`src/components/three/*`, about 500 lines) from the first concept, so the "stupid simple" website downloads a 3D engine. | Spec 11 is live, so only website visitors see it now. The website should be plain HTML with no WebGL: remove `three/`. | todo |
| 5 | Unused shadcn components: `tooltip`, `tabs`, `badge`, `scroll-area`, `card`, `separator`; unused `src/content/skills.ts`. | Delete (check `skills.ts` with Cameron first: it's content). | todo |
| 6 | `landmarks.tsx` (740 lines) and `scenery.tsx` (704 lines) each hold many unrelated components. | Split one file per landmark / scenery part, no behaviour change. | todo |
| 7 | Camera and label layout use unnamed numbers (`15`, `13.5`, `11.5`, `8`, `2.6`, `132`, `104`, `96`). | Name them in a `CAMERA` / `LABEL_CLEARANCE` constant with a reason each; move the pure parts into `walk.ts` with tests. | todo |
| 8 | No measured performance budget. | Spec 20. | todo |
| 10 | `site.url` falls back to `https://3d-portfolio.vercel.app` when `NEXT_PUBLIC_SITE_URL` isn't set, and that address reportedly returns 404. Without the variable, the social card image, `og:url`, the sitemap, robots and the JSON-LD all point there (checked in a local build). The repo's homepage on GitHub lists `https://3d-portfolio-beta-lemon.vercel.app`. This sandbox can't open either address, so whether production sets the variable is unconfirmed. | Cameron confirms the live address; then set `NEXT_PUBLIC_SITE_URL` in Vercel, or change the fallback in `site.ts` to the real address. | needs Cameron |
| 9 | `THREE.Clock` deprecation warning comes from React Three Fiber itself. | Nothing to do until R3F updates; noted so nobody chases it. | won't fix |

## Test plan

Each fix lands with the tests that prove it (unit for pure code, e2e for flows) and passes the gate: lint, build, unit, e2e on android and desktop.
