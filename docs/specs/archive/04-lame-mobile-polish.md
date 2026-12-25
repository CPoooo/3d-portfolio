# 04 · Lame mode mobile polish

**Status:** done (session 1, Dec 22, 2026)

## Goal
No ugly view of the regular site on a phone.

## Findings (390px, before)
- The page was 454px wide on a 390px phone, so mobile browsers zoomed out and the menu button sat off-screen. Cause: the nav's GitHub, LinkedIn and Résumé links were meant to hide below 640px, but `buttonVariants`' own `inline-flex` beat `hidden` in the stylesheet, so they always showed.
- The project grid and the featured work cards used grid tracks that couldn't shrink below their content, so long cover URLs pushed the page wide too.

## Acceptance criteria
- [x] `document.documentElement.scrollWidth` equals the viewport width at 390px on `/`, `/projects` and a project page.
- [x] The menu button is fully on-screen at 390px.
- [x] Fix the causes (merge classes with `cn`; `grid-cols-1` so tracks are `minmax(0, 1fr)`) rather than hiding overflow on `<body>`.
- [x] Shipped live on Dec 22, 2026 with the personal-copy cut (commits 1b082af, 4095096, c55e67b).

## Test plan
`tests/e2e/smoke.spec.ts` (no-overflow check) on all three projects.

## Ideas logged for later
- The hero's glowing sphere sits behind the headline on phones and lowers contrast of the subline.
- The hero's social icons wrap onto a lonely second row at 390px.
