# 01 · Batting order from content

**Status:** done (session 1, Dec 22, 2026)

## Goal
One pure function turns `src/content` into the batting order the ballpark and the `/play` page use, so the game can never say anything the regular site doesn't.

## User stories
- As a visitor, I see every part of the portfolio as a numbered spot in a lineup.
- As Cameron, I edit `src/content` only, and the ballpark updates by itself.

## Acceptance criteria
- [x] `buildLineup()` in `src/lib/lineup.ts` returns at-bats in this order: experience, each featured project (content order), all projects, stack, about, contact.
- [x] Each at-bat has a unique `id`, a 1-based `order`, a `title`, a `pitch` type, an `accent` hex, a `summary`, `facts`, `bullets`, `links` and a `lameHref` pointing at the same content on the regular site.
- [x] Every string comes from `src/content` (tested by checking each fact and bullet against the content objects).
- [x] Empty content (no featured projects, no email, no socials) drops those items instead of rendering blanks.
- [x] No two consecutive at-bats share a pitch type.

## Design notes
Pitch types: four-seam, slider, curveball, changeup, sinker, cutter, knuckleball, splitter. Assigned by position from a fixed rotation so the order never repeats a pitch back to back.

## Test plan
`tests/unit/lineup.test.ts`.

## Out of scope
Rendering. Copy changes to the content itself.
