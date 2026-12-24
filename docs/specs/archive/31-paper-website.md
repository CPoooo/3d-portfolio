# 31 · The website, cut from paper

## Outcome

Website mode is the same island, made of cut paper. Flat pieces stand up in a space with real depth, on a map that matches the 3D one. Under it, the résumé and the projects sit on still, plain paper cards that a recruiter can scan in seconds. The dark space scene is gone, and so is its 3D engine.

Cameron on the planet that swings in as you scroll: "I don't love it". On this direction: "it's like a cut paper version of the same map that's fire", and "the way it's like three dimensional but he's completely flat is really amazing" (D28).

This is what employers read. **If beauty and quick reading ever pull apart, reading wins.**

## First commits, before any looks

1. **True words, the part that needs no permission.** Spec 28 says how. Fix the wording that public code proves out of date, in `projects.ts` **and** in `README.md`, and drop the "Code" button for any repo a stranger can't open.
2. **Two layouts.** Today the root layout loads the navigation, command menu, smooth scrolling and the old background for every page, and each one checks whether it's on `/play` and hides. Use two route groups, `(site)` and `(world)`, under one shared root that keeps only fonts, metadata and the arrival script. Then the world stops downloading the website. Read the guide for this Next.js version first, and prove with a small experiment that a link between the groups keeps the page alive.
3. **Delete `src/components/three/`** and everything only it uses, scene director included. That takes 242 KB of the website's 518 KB of script with it.

## The paper island

- **Same map.** Places come from `buildPlaces()`, the coast from `coastline(shoreRadius)` (`src/lib/minimap.ts` and `components/world/terrain.ts`), colours from `components/world/palette.ts`. None of those import three.js. If a place moves on the island, it moves on the paper.
- **How it's made:** one element with CSS `perspective`. The ground is three or four stacked sheets (sea, sand, grass, red rock), tilted back. Each place is a flat SVG cutout that stands up on the ground at its own depth: every landmark in `lib/world.ts`, so house, cactus, tree, windmill, lighthouse, printer, note on a pole and mailbox, and the explorer. With four projects the lighthouse isn't on the island.
- **Paper you can believe in:** a thin lighter edge along each cut, a slightly uneven outline, and a soft shadow drawn as a second flat shape. No blur filters, because they're slow on phones.
- **Flat is the magic.** (With a mouse, pointing turns it and a click goes at once. A tap or the Enter key turns it, then goes.) When you tap or point at a piece, it turns once on its own axis. For a moment you see it edge-on, as thin as a line, and it's back. Then it takes you to its section. With a mouse, the whole stage tilts by up to 5 degrees. On a phone it settles once when the page opens, and then holds still.
- **Nothing moves with the scroll.** That is the thing he disliked.
- **Drawn on the server.** The scene is plain HTML, SVG and CSS. Script is only for the turn and the tilt: 3 KB or less.
- Each piece is a real link with a name, at least 44 px, in a sensible keyboard order. The scene is decoration to a screen reader apart from those links.

## The page around it

- Paper island at the top with his name, role, the one paragraph, and the Résumé button, all visible without scrolling on a phone.
- Then the résumé, then project after project, then contact, in the order spec 16 fixed. Each on its own paper card, on one calm flat colour. A strip of cut-paper waves or hills may divide sections. Nothing behind text.
- **Headings:** one rounded, friendly display face from Google Fonts under an open licence, replacing Instrument Serif. **Body:** the plain sans the site already has, dark ink on warm white.
- The résumé card is the quietest thing on the page: no tilt, no decoration inside, dates and roles lined up.
- Same treatment, lighter, on `/projects`, the project pages and the not-found page.
- **The link preview** (`opengraph-image.tsx`) becomes the paper island with his name. It's the first thing anyone sees of a shared link, and today it's the dark card.
- The page becomes light: change `colorScheme` and `themeColor`, and the loading screen's sky must still match the world.

## Original, all of it

The feeling is flat paper in a deep space, which nobody owns. The pieces are our own places and our own explorer. No characters, icons, lettering, item shapes, battle stages or layouts from any game. If a stranger would name a game character when looking at a piece, redraw it.

## Three takes, then choose

**Done, A shipped.** Three real versions of the top of the page, not mock-ups, each built with `PAPER_TAKE=a`, `b` or `c` (a `?paper=` switch would have made the page wait for the server):

- **A, the stage:** you look across the island from low down, like a toy theatre.
- **B, the map table:** you look down at about 50 degrees, and the pieces stand up from the map.
- **C, the pop-up book:** a smaller island on top, and each section opens with its own stand-up piece.

Take pictures of each at 390 × 844 and 1440 × 900. Ask a fresh subagent, who knows only "this is an engineer's portfolio", which one it would trust with a job, which it would remember, and what the person does. Ship the best. Keep the other two pictures in `docs/looks/`, and name them in the report so Cameron can swap.

The subagent put A first and called it the most memorable, B second, C third. Their pictures are `docs/looks/website-take-*.webp`. Only A's code is on main.

## Must stay true

- Everything in RULES about website mode: complete without script, right order, no sideways scroll at 390 px, 44 px targets, `#section` links.
- With reduced motion, the scene is completely still, and pieces go straight to their section.

Look changes: every website view. World views: none.

## Checks

- [x] No page of the website loads three.js, and `/play` loads no `cmdk`, `lenis` or website navigation.
- [x] The website's script is under 280 KB (518 KB today, less the 242 KB engine), and the paper scene's own script is 3 KB or less.
- [x] Unit: every place from `buildPlaces()` has a cutout, and a cutout's left-to-right and front-to-back order matches the real map.
- [x] Browser: name, role, paragraph and Résumé button are inside the first screen at 390 × 844 and 1440 × 900.
- [x] Browser: tap the printer and you're at the résumé. Same by keyboard. With reduced motion, nothing moves at all.
- [x] Browser: scroll from top to bottom, and no piece changes its position on the page.
- [x] Contrast: body text 7 to 1 or better, everything else 4.5 to 1 or better, measured by an accessibility checker on every website page. None of its serious findings are left.
- [x] With script off, the page is complete and the scene is still there.
- [x] The existing `website.spec.ts` passes, changed only in how it spells "Resume" (D33).

Proof: `paper.spec.ts`, `paper.test.ts`, `website.spec.ts`. The home page loads 216 KB of script, and the scene's own is about 1 KB. The accessibility checker (axe, by hand, phone and desktop size) found nothing on any page.

## Risks

| Risk | What to do |
| --- | --- |
| Safari flattens or cuts through 3D CSS layers | Experiment first: nine pieces on a tilted ground in the `iphone` tests on GitHub, and look at the picture it saves. If layers cut each other, order the pieces by depth and drop the ground's tilt |
| It turns childish | The résumé card and project text stay plain. If the subagent says "a children's site", calm the colours and shrink the scene |

## Out of scope

Sound, moving the explorer on the paper map, and a dark version.
