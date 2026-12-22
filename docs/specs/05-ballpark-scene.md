# 05 · Ballpark scene

**Status:** todo

## Goal
The `/play` page gets its night: a lit diamond seen from the batter's box, an original pitcher figure on the mound, and a calm idle loop. No swinging yet.

## User stories
- As a phone visitor, I open `/play` and within a second see a gorgeous night field, with the lineup card still one tap away.
- As a visitor with reduced motion or a weak phone, I get the DOM lineup card with a still image-like field (or none), never a janky one.

## Acceptance criteria
- [ ] `src/components/ballpark/ballpark-scene.tsx`, loaded with `next/dynamic` and `ssr: false`, only when `resolveMode()` is `"play"` and WebGL exists.
- [ ] Camera sits just behind and above home plate looking at the mound; portrait phones get a taller field of view so the mound and lineup card both fit.
- [ ] Field: infield dirt, grass with mow stripes (shader or texture generated in code, no image downloads over 50 KB), foul lines, mound, plate, a low outfield wall, four light towers with soft glow, a few stars. Built from primitives and code, no external models.
- [ ] Pitcher: original, faceless, low-poly figure (capsules and spheres) in Cameron's accent ember color, idle breathing and a set position. No team names, numbers or logos.
- [ ] Device pixel ratio capped at 1.75 on phones and 2 on desktop. Rendering pauses when the tab is hidden.
- [ ] The DOM lineup card stays above the canvas, readable, and usable at 390px; the canvas never blocks taps on it.
- [ ] If the scene throws, an error boundary hides it and the DOM page keeps working.
- [ ] Main-thread long tasks over 200 ms: none after load on a mid-range phone profile (checked with a Playwright trace or the Performance panel; note results in the log).

## Test plan
- E2E: `/play` renders a `canvas` in Play mode on all three projects; with `reducedMotion: "reduce"` there is no canvas and the lineup still opens a card.
- Screenshots of `/play` at iPhone, Android and desktop sizes, reviewed by eye.

## Out of scope
Throwing and hitting (06), the scoreboard (09).
