# 01 · Places from content

**Status:** done (session 2, Dec 22, 2026)

## Goal
Turn `src/content` into the list of places in the world, each with a landmark, a position and the card it opens, without writing a single new fact.

## User stories
- As a visitor, every GitHub project I can see on the regular site has its own place in the world.
- As Cameron, editing `src/content` is the only way to change what the world says.

## Acceptance criteria
- [x] `src/lib/world.ts` exports `buildPlaces()` (pure) returning, in order: the about pole, the résumé printer, one place per project in `projects.ts` order, and the mailbox.
- [x] Project landmarks cycle through house, tree, cactus, windmill, lighthouse, so neighbours never share one.
- [x] The résumé printer card shows each job from `experience.ts` (role, org, dates, summary) and links the real PDF from `site.resume`.
- [x] The about pole shows only `site.name`, `site.role` and `site.about`. Nothing else personal.
- [x] The mailbox shows the email, the résumé and the socials from `site.ts`.
- [x] Every string on every card is copied from content (a unit test walks them all).
- [x] Positions: all places sit on the island, at least 4.5 units apart, at least 3 units from spawn, and the about pole and printer are the two closest to spawn.
- [x] Each place has a `lameHref` to the same content on the regular site.

## Test plan
- Unit: `tests/unit/world.test.ts`.

## Out of scope
Rendering (05), interactions (08).
