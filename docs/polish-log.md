# Polish log

A dated diary of each session. Newest entry at the bottom. The plan lives in [`docs/specs/MASTER.md`](specs/MASTER.md); this file records what happened.

## Concept

**Now: the World** (Cameron, Dec 22, 2026). A bright, polished 3D island in a clean sports-party-game style. The visitor's explorer walks to simple places: a house, a tree, a cactus, a windmill and a lighthouse hold the GitHub projects, a printer prints the résumé, a note nailed to a pole holds the one-line about, and a mailbox holds contact details. No baseball and nothing personal in the world. Website mode is one obvious tap away. Full spec: [`docs/specs/MASTER.md`](specs/MASTER.md); living design language: [`docs/specs/WORLD.md`](specs/WORLD.md).

**Session 1's pick, now rejected: Night Game.** The portfolio is a ballpark at night. The visitor bats, Cameron pitches, and every part of the work comes in as a pitch. The lineup card is the menu, the pitches fly with real physics (gravity, drag, Magnus), one tap swings, and Lame mode is the regular site. Full shortlist of 12 concepts, what was dropped and why, is in MASTER.md. Searches on Dec 22, 2026 found plenty of overworld, car, terminal, OS-desktop, planet, TV and receipt portfolios, and no batting or ballpark one.


## 2026-12-22 · Session 1 · Concept, specs, tests, the lineup, and a phone fix

**Theme:** plan the whole thing properly, then ship the first working stage.

### Shipped live first (Cameron asked for it ASAP)
- **Personal copy cut to one line.** Removed the "Off the record" and "for devs" asides, the Now list and two of three About paragraphs, from the site and the README. About is now "I build software end to end: data models, APIs, auth and interfaces."
- **Phone layout bug.** At 390px the page was 454px wide, so phones zoomed out and the menu button sat off-screen. Two causes: the nav's GitHub/LinkedIn/Résumé links never hid (`buttonVariants`' `inline-flex` beat `hidden`), and single-column grids couldn't shrink below long cover URLs. Fixed both at the source. Verified no sideways scroll on `/`, `/projects` and two case studies.

### Then, on claude/polish and merged to main
- `docs/specs/MASTER.md` plus sub-specs 00 to 06 (05 and 06 written, not built).
- Test harness: Vitest (`npm test`, 28 tests) and Playwright (`npm run test:e2e`, iPhone 13 WebKit, Pixel 7 Chromium, 1440 desktop).
- `src/lib/lineup.ts`: content becomes a batting order of 8 at-bats. A test checks every string against `src/content`, so the game can't invent anything.
- `src/lib/pitch-physics.ts`: ball flight with gravity, drag and Magnus lift (Nathan's lift fit). Tests check backspin holds a fastball up, topspin drops a curveball, a slider breaks sideways, a knuckleball doesn't, and every pitch reaches the plate in 0.35 to 0.6 s.
- `src/lib/mode.ts`: Play/Lame rules (Lame for reduced motion, no WebGL, Save-Data, 2 GB or 2 cores) and storage that never throws.
- `/play`: a night ballpark drawn in one SVG, a paper lineup card with every at-bat as a 56px button, and an at-bat card (bottom sheet on phones) with the real content and a link to the same thing on the regular site. A Play/Lame toggle, remembered in `localStorage`.
- A "Play" pill in the nav on every screen size and a "Night game" entry in the ⌘K menu.

### Before / after
- Phone `/`: before, the page was zoomed out with the Résumé button cut off and no menu button. After, it fits, with CP, Play, email and menu in the bar.
- `/play` is new. Reviewed at 390x844, 412x915 and 1440x900: no overflow, the card reads well, the sheet works with thumb and Esc.

### Verification
- `npm run lint`, `npm run build`, `npm test`: pass.
- `npm run test:e2e`: 17 passed, 1 skipped (phone-only check on desktop) on the `android` and `desktop` projects. The `iphone` (WebKit) project could not run here because this sandbox blocks Playwright's browser download; Chromium came from the `@sparticuz/chromium` npm package via `PW_CHROMIUM_PATH`. Run `npx playwright install` and `npm run test:e2e` on a normal machine to cover WebKit.

### Reverted
- A first CSS-only field (rotated squares and blurred bars). The light-tower bars looked like loading skeletons; replaced with the SVG field.

### Next, ranked by impact
1. Spec 05: the 3D ballpark scene on `/play`, lazy-loaded, DOM lineup still on top.
2. Spec 06: the at-bat (pitch, one-tap swing, ball out to the card).
3. Hero on phones: the 3D orb sits behind the headline and the subline loses contrast; the hero's LinkedIn icon wraps onto its own row.
4. Spec 08: Play by default with a pre-paint redirect, after Cameron has seen the field.
5. Specs 10 to 14: infield-dirt sandbox, dirt on text, Home Run Derby, minimax on the scoreboard, Easter-egg discovery.

### Needs Cameron
- **Next.js security update.** `next build` warns that Next.js 16.4.0 has known vulnerabilities, and `npm audit` lists critical advisories for it. Upgrading the framework is your call; nothing was changed. The build's own suggestion is `next upgrade --agent=security`.

## 2026-12-22 · Session 2 · Next.js upgrade, the pivot, and world stage 1

**Theme:** Cameron rejected the baseball concept mid-session and asked for a polished 3D world instead, built to AAA standard over back-to-back sessions. This session ships its first stage.

### Shipped
- **Next.js 16.4.0 → 16.5.3** (Cameron said yes), with `eslint-config-next` to match and `npm audit fix` inside existing ranges. Production dependencies audit clean. Its own commit, pushed to main first.
- **Specs rewritten for the world.** `MASTER.md` (concept in Cameron's words, arrival and website mode, new sub-spec list 06 to 16), new specs 01, 02, 05 to 10, and `WORLD.md`, the growing design language with its add/polish/cut ritual. Baseball specs deleted.
- **`src/lib/world.ts`:** content becomes places (pole, printer, each project, mailbox) with a landmark, a biome and a position. A test checks every string against `src/content`, that places are spaced out and in their biome, and that the about note is only name, role and the about line.
- **`src/lib/walk.ts`:** movement, collisions, reach, approach points and steering around props, all pure and tested (31 unit tests in total).
- **The world on `/play`** (`src/components/world/`): island with meadow, red mesa and coast blended by vertex colour; animated sea with sparkles and rolling foam; gradient sky with sun glow; drifting clouds; far islands; instanced trees, palms, cacti, rocks, mesas, flowers and grass; stepping-stone trails from a landing plaza; a signpost with an arm per biome; eight landmarks built from primitives (house with glowing windows, tree with fruit in the project's accent, cactus with a spinning bloom, desert wind pump, lighthouse with a sweeping beam, printer feeding paper, a note fluttering on a pole, mailbox whose flag pops up when you're close).
- **The explorer:** an original, faceless astronaut-style figure that drops from the sky with a squash and a dust ring, then walks with a procedural cycle. Tap or click to walk, WASD/arrows, Enter or E to open. Tapping a landmark, its label or a rail button walks there and opens the card on arrival.
- **DOM layer:** places rail (every place a 48px button), "Open <place>" prompt when you're close, first-move hint, light place cards (bottom sheet on phones), and a dark "Take me to website mode" button top right ("Website mode" on phones). Reduced motion, no WebGL or a weak device gets the same places as a grid over the sky with no 3D.
- **Performance basics:** DPR capped (1.75 touch, 2 desktop) and lowered by a performance monitor, shadow map 1024 on touch, sun shadow follows the explorer, rendering pauses in hidden tabs, repeated scenery instanced.
- Nav "Play" pill and ⌘K entry now point at the world (rocket icon, no ball).

### Before / after
- Before: `/play` was a night ballpark drawn in SVG with a lineup card.
- After: a sunny island at 390x844, 412x915 and 1440x900. The explorer lands in the plaza with the about pole and résumé printer either side, the cactus and red mesas to the right, the meadow and house to the left. Labels, rail and website button all readable at 390px with no sideways scroll.

### Reverted or fixed along the way
- drei's `Html` dropped the first label (the About note) in this React version; replaced with a lighter DOM label layer the scene moves each frame.
- A straight walk could stall against another landmark and give up; added steering around footprints and made scenery solid.
- Signpost text was unreadable at every distance; the arms are now painted in each biome's colour instead.
- Meadow hills dipped below the sea and made accidental ponds on the trails; inland ground is clamped above water.

### Verification
- `npm run lint`, `npm run build`, `npm test` (31): pass.
- `npm run test:e2e` on `android` and `desktop`: 21 passed, 3 skipped (two walking tests skip on desktop in this sandbox, see below; one phone-only check). The `iphone` WebKit project can't run here: this sandbox points Playwright's browser download at a dead host. Chromium comes from `@sparticuz/chromium` via `PW_CHROMIUM_PATH`, with a software GPU that renders the world at about 1.4 fps at 1440px.
- Screenshots reviewed by eye at iPhone 13, Pixel 7 and 1440x900, before and after walking to a project and to the printer.
- Not measured yet: real-device frame rate and the 3D chunk size (spec 10).

### Next, ranked by impact
1. Spec 06, art pass (lighting, materials, foam, wind, sun, AO).
2. Spec 07, character feel and camera framing.
3. Spec 16 then 11: website mode as "paragraph, résumé, project after project", and landing in the world by default.
4. Spec 08, place interactions (printer prints, doors open, note lifts).
5. Spec 09, synthesized sound, muted by default.
6. Spec 10, loading moment and quality tiers.

### Needs Cameron
- Look at `/play` on your iPhone and say what feels off first. The test browser here can't show real frame rate or Safari.
- The world puts five projects at five landmarks in content order (house, cactus, tree, windmill, lighthouse). If you'd rather pick which project lives where, tell me the pairs.

## 2026-12-22 · Session 3 · Art pass and character feel

**Theme:** make the world look and move like a finished game (specs 06 and 07, first pass of each).

### Shipped
- **Camera.** Low third-person framing instead of a map view, so the horizon, sea and sky are in shot. It eases toward the place you're walking to, leans in for an open card, and zooms with pinch (phones) or the wheel (desktop), clamped.
- **Light and colour.** `palette.ts` now holds every colour, surface finish and the light rig. Neutral tone mapping keeps the toy colours saturated. The sun sits front right with longer shadows, plus a cool rim light from behind.
- **Sky.** Three-stop gradient with a round sun disc and halo; eight big flat-bottomed clouds with a cool shaded belly.
- **Coast.** The surf is built along the actual waterline at 192 points, with a lapping foam lip and bands rolling in.
- **Wind.** One shared wind clock: grass tufts, flowers and palm fronds bend in it (vertex shader, no CPU cost), tree canopies breathe.
- **Contact shadows.** Soft blob shadows under every tree, palm, cactus, rock, mesa and landmark, in one instanced draw.
- **Mesas.** Smooth columns with layered rock bands and a pale cap, replacing flat-shaded cylinders. Far islands moved out and hazed toward the horizon.
- **The explorer.** Eases into and out of walks, coasts to a stop after the keys are released, stretches when setting off, squashes when stopping, kicks up dust at each step (red dust on the mesa), looks around and hops after 3 s idle, and waves when a card opens.
- **Labels** no longer slide under the top bar or the places rail on phones.
- **Tests.** 12 new unit tests for the feel curves (`tests/unit/feel.test.ts`); 43 in total.

### Before / after
- Before: a steep, map-like view where the island filled the screen and the sky was hidden; flat cylinders for mesas; no movement in the scenery; the explorer started and stopped instantly.
- After: at 1440x900 the explorer stands on the plaza with the meadow left, red mesas right, and the sea and sky across the top. At 390px the same, with labels clear of the header. Walking to the résumé printer and opening its card works on Android and desktop.

### Verification
- `npm run lint`, `npm run build`, `npm test` (43): pass.
- `npm run test:e2e` on `android` and `desktop`: 21 passed, 3 skipped (the same two walking tests skip on desktop here as in session 2, plus the phone-only check).
- WebKit (`iphone`) still can't install in this sandbox (tried `npx playwright install webkit` again: download failure). Screenshots at iPhone 13 size were taken in Chromium.
- Not measured: real-phone frame rate. The new effects are cheap by design (shader-only wind, one instanced shadow draw, 10 dust puffs), but this needs a real device.

### Reverted or adjusted
- Contact shadows started too dark and too wide (they looked like dark discs on the grass); softened the gradient, dropped opacity to 0.26 and shrank them under landmarks.
- The first lower camera still looked down too steeply; raised the aim point and pushed it further ahead.

### Next, ranked by impact
1. Spec 08: place interactions (printer prints on arrival, door swings, note lifts).
2. Spec 16 then 11: website mode as "paragraph, résumé, project after project", then landing in the world by default.
3. Finish spec 07: footprints on sand, keep tall props from blocking the camera.
4. Spec 09: synthesized sound, muted by default.
5. Spec 10: loading moment and quality tiers.

### Needs Cameron
- Open `/play` on your iPhone and say what feels off first. Safari can't run in this sandbox, so a real phone is the only check on frame rate and feel.

## 2026-12-22 · Session 4 · Places that react, and a stupid-simple website mode

**Theme:** make arriving at a place feel like a game (spec 08), and make website mode exactly what Cameron asked for: "a paragraph. Here I am. here's my resume, and then what I built, what I built, what I built" (spec 16).

### Shipped
- **Notice and beat for every place** (`src/lib/beats.ts`, 19 unit tests; store logic, 6 unit tests). Places ease into a "noticed" state while you stand near them, and play a beat of at most 1.1 s when you arrive, then the card opens. Tapping anything during the beat opens the card at once; walking off with the keys cancels it. The Open button and Enter open at once and play the beat behind the card.
  - Résumé printer: the sheet rests with a peek; near, the print head shuttles and the light blinks fast; on arrival a printed sheet (title bar in the printer's accent, ink lines) rises out of the top like toast, pops and tips toward you. It stays out while you're there and slides back in after.
  - House: the door is hinged and swings open as you approach, showing a warm lit room; the beat flings it wider with a small squash.
  - About note: lifts toward you near, peels right up in the beat.
  - Mailbox: flag up near; the beat drops the round lid and a letter with an accent stamp hops out and spins.
  - Tree drops seven leaves, cactus bud opens and pops, windmill winds up and bursts (eased), lighthouse beam brightens and the lamp flashes.
  - The explorer's wave and the camera lean-in start with the beat.
  - The Open button says "Open About me" at the pole instead of the note's title.
- **Website mode (`/`).** Intro (name, role, one paragraph built from `site.headline` and `site.subline`, Résumé (PDF), Play the world, GitHub, LinkedIn), then the résumé (`ExperienceSection` with the PDF button), then every project in content order (year, status, tagline, summary, stack, Live / Code / Write-up as 44px buttons), then contact. Nav and ⌘K list Résumé, Projects, Contact. Deleted the unused hero, aside, snapshot, work stack, gallery, stack, about and contact sections. Case-study "back" links point at `/#projects`. The background orb is dimmer on phones so it doesn't fight the paragraph.

- **Touch joystick (spec 17, Cameron's request mid-session).** A dark base with a flat grey knob rests bottom-right for the right thumb. Drag anywhere on the open world and it jumps under your thumb (floating); the knob slides flat and clamps to the base; a nudge walks slowly, the edge runs at 1.35× with quicker steps and more lean. 14% dead zone. Taps on places and the ground still work (a drag is never a tap), pinch still zooms, keys win on hybrid devices. Phones only; hidden while a card is open. 6 unit tests plus a phone browser test.

### Before / after
- Before: arriving at the printer opened the card instantly while a sheet wobbled in and out on a loop; doors never opened. After (Pixel 7 size): walking to the printer, the sheet stands up out of the slot and the card follows; walking to Rabbit Holes, the door is open as you arrive; the About note tilts up toward you.
- Before: `/` was a long showcase (hero, snapshot, featured stack, filterable gallery, experience, stack, about, contact). After: one screen of intro with the résumé button first, then the résumé, then project after project. Checked at 390 and 1440.

### Verification
- `npm run lint`, `npm run build`, `npm test` (74): pass.
- `npm run test:e2e` on `android` and `desktop`: 32 passed, 4 skipped (walking tests on software-GPU desktop, phone-only checks on desktop). New `tests/e2e/website.spec.ts`: section order, intro from `site.ts`, every job, every project in order with a write-up link, tap sizes, server-rendered HTML.
- WebKit (`iphone`) still can't install here. Real-phone frame rate still unmeasured; the beats add a few small meshes per place and no new materials per frame.

### Reverted or adjusted
- The first printed sheet looked grey from behind; gave the paper a little self-light, ink on both sides, and widened it.
- The phone hero orb sat right behind the paragraph at full strength; dimmed it to a backdrop.
- The intro's Play link first used a plain link and didn't remember the choice; switched to `ModeLink`.

### Next, ranked by impact
0. Session 5 is a live review with Cameron on his phone (minimap, engineering standard; see PROMPT.md). Follow its decisions over this list.
1. Spec 11: first-time visitors land in the world, website mode one tap away, no flash.
2. Spec 09: synthesized sound per beat, footsteps, ambience; muted by default.
3. Spec 07 finish: footprints, fade props that block the camera.
4. Spec 06 finish: raised pads for places, a less empty plaza, `(trail :next-unvisited)`.
5. Spec 10: loading moment and quality tiers.

### Needs Cameron
- Open `/play` on your iPhone and say what feels off first, especially the joystick's size and position. Safari still can't run here.
- Website mode shows every project in content order. If you want a different order or fewer projects, say which.

## 2026-12-22 · Session 5 · Live review with Cameron, the minimap, and the first engineering review

**Theme:** go over the world with Cameron while he plays it on his iPhone, record his decisions in MASTER.md ("Vision, from Cameron"), build the minimap he asked for, and start holding the code to the engineering standard (spec 19).

### Decisions from Cameron (full list in MASTER.md)
- The current look is "actually beautiful": keep it.
- No Rust/WASM rewrite: the world chunk is about 240 KB gzipped (three.js, loaded after tapping Play) plus shader compile and island building on the first frame; WASM speeds up none of that. He agreed.
- The world is too easy to miss as a nav link: land visitors in it, with an instant arrival screen, funny honest lines and quick links (spec 11, next).
- An arcade of original mini games (spec 21) and a boat with free sailing and fishing (spec 22).

### Shipped
- **Spec 18, minimap.** Corner map (north-up, real coastline, blended biome colours, accent pins, live arrow) and a big map (tap a pin, tap ground, or pick from a list of 44px buttons). 23 new unit tests, 3 e2e tests.
- **Spec 19, first fixes.** Shared `SEA_LEVEL`/`shoreRadius`; one `placeName`; PCF shadows asked for directly (the old setting warned on every load).

### Verification
- `npm run lint`, `npm run build`, `npm test` (93): pass.
- `npm run test:e2e` on `android` and `desktop`: pass, with the big-map click tests skipped on the software-GPU desktop like the walking tests.
- Screenshots at Pixel 7 size reviewed: corner map clears the website button and the hint; big map pins and list read cleanly.

### Reverted or adjusted
- The first big map put every place's name pill on the map; near the plaza they piled on top of each other. Now pins only, with the names in a list under the map.
- Biomes were first drawn as hard pie wedges with sand gaps between them, which wasn't true to the island. Now the ground is painted from the island's own blend.

### Needs Cameron
- Arcade first or boat first?
- `src/content/skills.ts` isn't shown anywhere any more. Keep it for later or delete it?

### Later in session 5 · Spec 11, land in the world
- Opening `/` as a first-time player now goes straight to the world before anything paints, with an instant arrival screen: the explorer bobbing on a cloud, rotating lines ("No, you're not being hacked. This is a portfolio."), a progress bar tied to real loading steps, and Take me to the website, Résumé (PDF), GitHub and Email from the first second. After 6 s the website button grows. Shaders compile behind the screen and the explorer's drop waits for it to clear.
- The redirect is an inline head script tested against the same table as `resolveMode` (13 cases), so the two can't drift.
- Verification: lint, build, 109 unit tests, e2e on android and desktop pass (the website-mode button test now waits for the arrival screen to clear). Screenshots at Pixel 7 size reviewed.
- More decisions from Cameron are in MASTER.md: islands (one main, themed others, fast travel, after Version 1), the boat later, the camera tighter and further back, the joystick on one side with the other hand turning the camera, and a draft "Version 1 is done when" list.

### Needs Cameron (added late in session 5)
- ~~What is the live address of the site?~~ Answered Dec 22: `https://3d-portfolio-beta-lemon.vercel.app`. Fixed in `site.ts`.

## 2026-12-22 · Planning · The road to Version 1

**Theme:** direction first, so tests confirm a design instead of searching for one. No features built.

- **Structure.** MASTER now holds only the direction, the finished state (F1 to F17) and the schedule. RULES holds what must never break. `docs/roles/` holds one prompt per kind of session. DECISIONS holds what Cameron decided, in his words. BACKLOG holds the rest. Finished specs moved to `specs/archive/`, with their numbers kept, because code comments use them.
- **Specs written:** 20 load speed, 21 arcade, 25 safety net, 26 rewind lever, 27 playable projects, 09 sound, 28 true words, 29 finishing and the two people checks, 30 the gardener.
- **Live address fixed.** The sitemap, social card and JSON-LD pointed at a dead address. Checked on the live site after release.
- **Checks on every push**, and of the live site after each release. First run: every browser test passed on Safari's engine. Two big-map tests time out on desktop with no graphics card, so they're skipped there until spec 25 part A.
- **Tried before it was written down:** a stepped clock for tests (10 s of world in 41 ms, the same answer twice), 400 walks (31 gave up, with a trap near `[-11.4, -7.6]`), and building five old versions (all still run).

### Needs Cameron
- ~~Two questions about true words.~~ Both answered on Dec 22 (D29, D31).
- The release hold in Vercel, once the checks have been green for a while. Spec 25 part D has the exact buttons.

### Later the same day

- **Website mode gets its own direction (D28).** Cameron asked for the space background to go, and chose a cut-paper version of the same island. It is spec 31 and line F18, and it is one of the first two rows in the schedule, because employers read that page.
- **A reviewer who had never seen the plan tried to follow it** and found 18 places where it broke. All are fixed in the specs. The biggest: adding one building would have moved nearly every tree, so spec 26 part A now pins the map first. It also found why the opening camera shot can replay by itself (spec 25 part A).
- The schedule's table now holds each row's status.
- **The new checks found a live bug, now fixed.** On a slow phone, pressing "Take me to the website" before the page's script had loaded sent a first-time visitor straight back to the island. The choice was only remembered by script that wasn't there yet. The arrival script now treats coming from `/play` as that choice.

## 2026-12-22 · Session 6 · The camera, attached, and controls for two hands

**Theme:** Cameron's own notes from playing on a phone (specs 07 and 17): not floaty, attached, pulled back, pinch to zoom out, the stick in one hand and the camera in the other.

- **Why it felt floaty.** The camera chased the explorer on a spring, so it trailed 2 to 3 units and slid after every stop. Now it has no spring: its position is computed from the explorer's each frame (`camera.ts`). It also stopped leaning toward every place you walk past.
- **And a second cause:** the wide opening shot replayed whenever you landed, set off or neared a place, because React Three Fiber resets its clock on every `setFrameloop` call. The planning session's cold reviewer found it; a browser test now fails if it comes back.
- **Two hands.** A finger's job is settled where it lands: the stick steers, anywhere else looks, two pinch (`touch-gestures.ts`). Up on the stick is always away from the camera, also mid-turn. The stick stays put; a button by the minimap flips it and remembers.
- **Also new because the camera turns:** it rises over a mesa or tower in front of the lens (`liftOver`), and names that would pile up when zoomed out give way to the nearest place (`declutter.ts`).
- **Decided:** "touching anywhere moves the stick there" (1:25 PM) and "if you're just not touching the joystick, it'll use the camera" (2:18 PM) can't both hold. The newer words win; spec 17 keeps both.
- **Surprises.** A fixed look-ahead hid the explorer behind the places rail from high up. A quick flick can arrive as one big move, and the first version threw it away. Held sideways, the stick sat under the minimap. All three have tests now.
- **Still open in spec 07:** footprints, and fading a tree that stands between the camera and the explorer.

### Needs Cameron
- On a real iPhone: is the look speed right, and does swiping right to look right feel natural? Each is one number in `LOOK` (`camera.ts`).

## 2026-12-23 · Session 7 · The website, cut from paper

**Theme:** what employers read now looks like the island (spec 31, F18). The space background, its planet and its 3D code are gone.

- **Three real versions** of the top of the page, judged by someone who had seen none of it: the low "stage" shipped. The other two are pictures in `docs/looks/`.
- **Lighter:** 216 KB of script on the home page, was 508. `/play` loads 478 KB, was 545, because it no longer downloads the website.
- **True words (D29, D32 to D34):** Axum is off, every project fact is checked against its public code, and "Resume" has no accents.
- **What surprised us:** a turning piece is edge-on twice, and a press then fell through it. A plain `#section` link gives Next a history entry it ignores, so Back got stuck. Both have tests.
- **A fresh reviewer** found 12 things. Left for others: `lenis` and `motion` are unused in `package.json` (1a), six files in `components/ui` are unused (row 7), and only ⌘K leads to `/projects`.
- **Known red:** the world's tests time out on GitHub's Android runner, before and after this. Row 1a has them.
- The Rust Todo API is finished and live since. Bringing it back means changing D29, and it already has a landmark waiting, the lighthouse.

### Needs Cameron
- Typesafe Todo API is private, so it has no Code button until a public copy exists.

## 2026-12-23 · Session 8 · The safety net

**Theme:** damage to behaviour, looks or size is caught by a script before a visitor meets it (spec 25).

- **Tests step the world by hand** (`/play?probe=1`), so they give the same answer every time, with no retry and no skip for a slow machine. Android on GitHub takes 3 minutes, was 12. Its red run on `13159a6` was tests waiting for real drawing.
- **Walks always arrive.** The explorer saw only what was right ahead, so it wedged between things or circled rocks for good. It plans its way now (`route.ts`), and 400 random walks all arrive.
- **`npm run look`** photographs main and a change side by side. **`npm run budget`** holds the limits in RULES. **`npm run check`** runs everything.
- **It catches real damage.** Moving the printer half a unit, adding a heavy package to `/play` and deleting the website button turned `look`, `budget` and the browser tests red, in that order.
- **What surprised us:** the old drawing numbers missed most of each frame, because three.js reports only its last pass. A press on the way out waits behind the 3D set-up on a slow phone, which is a real bug: spec 20 has it.
- **Cleared:** six unused files in `components/ui`, and the packages `lenis` and `motion`.
- **Known red, not solved:** Playwright's Safari freezes for good about once in 200 openings of the world (7 in 1,380 measured), so by estimate one `iphone` run in eight fails for no fault of the change. Script, frames and pictures all stop answering, and once the browser said its page had crashed. One page at a time doesn't help (4 in 780). Leaving out the drawing may (1 in 780), but that is too few to be sure. Not known: whether a real iPhone ever does it.
- **Next:** 2a. Nobody has reviewed this one with fresh eyes: the builder read its own diff once.

### Needs Cameron
- The release hold in Vercel, once the checks have been green three pushes in a row. The buttons are in [spec 25](specs/archive/25-safety-net.md), part D. Until then a red check stops nothing. With the freeze above it would also hold about one good release in eight, so settle that first.

## 2026-12-23 · Session 9 · The arcade opens

**Theme:** you can play Cameron's games on the island itself (rows 3, 4a and 8a). "Arcade first", so it went ahead of load speed.

- **The island is made of named parts now** (spec 26 part A): one file each in `parts/`, a list with the proof of when each came, and a map written by hand. All 30 pictures before and after the split were the same to the pixel.
- **The arcade** stands straight ahead of the landing spot. Tic-tac-toe and Undead Horizon play inside it, on the website, and from their own project cards. It adds 6 draw calls, and the frame has 2,000 fewer triangles than before, because its spot and trail cleared some trees and grass.
- **Changed from the specs, with reasons there:** the scenery is worked out from the first places instead of saved as data, `presence` moved to the lever's own part, and every cabinet is one kind, so there is no page that opens in another tab.
- **A fresh reviewer** found ten things, all fixed. The worst: if the cabinet's own frame didn't download, the whole page would have gone down.
- **Adding a game:** its file in `src/arcade/games/`, its words in `src/content/arcade.ts`, one entry in `src/arcade/registry.ts`.
- **Next:** the five finished games on their branches (tide, sand, fishing, karts, glider), then 2a and 4b.

### Needs Cameron
- On a real iPhone: does Undead Horizon's joystick feel right in the frame, and is the sound right with the ring switch off?

## 2026-12-23 · Session 10 · Five more games in the arcade

**Theme:** seven games to play on the island. Hold the Tide, Paper Sandbox, Paper Bay and Cornerfold came from their own branches, one commit each.

- **The website stays inside its budget** because the server draws the signs. Sent as script they put it 1 KB over.
- **The list of games** is tighter and has a small sign for each, so it stays easy to read on a small iPhone.
- **Keys work at once.** The kart game ignored them until you pressed Tab, and the frame could take the keyboard back from any game that loaded quickly.
- **Read and found sound:** the kart's last change (`3018536`), which nobody had reviewed.
- **Paper Weather, the glider,** joined last, after Cameron flew it on his iPhone and asked for a flash to go and for the course to get harder with distance.
- **A red check that wasn't the site:** the two-thumb test landed its second finger on the joystick on a short iPhone. It lands higher now.
- **Next:** 2a and 4b.

### Needs Cameron
- Play each one on a real phone. How hard they are was tuned with scripted players, and nobody has heard their sounds.

## 2026-12-24 · Session 11 · The island gets its voice

**Theme:** music and sound on the island, and transitions that move and sound together (row 9, with spec 33).

- **Low Tide**, picked by Cameron from three pieces, plays quietly with the effects. It changes on the beach, under the trees, on the rocks and at the arcade, and it can already follow a time of day.
- **One speaker button** beside the map. Silent until it is pressed, then remembered.
- **Crossing** between the world and the website is three sheets of cut paper. The music comes along to the website, at its thinnest, with a button to stop it.
- **Cards** unfold like a sheet of paper and fold away again.
- **Found on the way:** the page you came from stays in the document, hidden, so a test that looks for a button by name can find two. Only the one in sight counts.
- **Moved up:** row 9 waited for the gardener and the lever. It doesn't need them: each says its event when it arrives, and the sound is already there.
- **Not proven:** real ears on a phone. Nobody has reviewed this one with fresh eyes.
- **Next:** 2a and 4b. The website's script is 0.1 KB under its limit, so whoever adds to its nav has to take something away.

### Needs Cameron
- Listen on a phone, ring switch both ways. Is anything too loud or too quiet?

## 2026-12-24 · The arrow back to the games

Cameron asked for a back arrow in place of the X inside a game, so it's plain that the rest of the games are behind it. The list keeps its own X, back to the island.

## 2026-12-24 · Quieter sand

Cameron, on dropping sand in Paper Sandbox: "might be a little too loud". It measured -30 LUFS, louder than anything else in the box by 8 dB, at a pitch the ear is sharpest at. It's -44 now, lower and softer, and it sinks further while you hold. The other materials came down with it. `tests/unit/games/sand/sound.test.ts` keeps them there.

## 2026-12-24 · Session 12 · A welcome for first visits

**Theme:** the first thing a new visitor learns is how to move and how to leave (spec 39, D37). Not a row in MASTER: Cameron asked for it on Dec 23 and picked the look from drawings.

- **One card over the sea,** so the island, the explorer and both thumbs stay free. The paper explorer stands on it and points a looping arrow at the website button.
- **The arrow is worked out, not drawn:** from the hand and the button, wherever they are on that screen.
- **The explorer's cutout moved** to its own file, `paper/cutout.tsx`, so the world can use it without the rest of the website's pieces.
- **The website got about 5 KB lighter.** It fetches the island page's own script ahead of time, for the Play link. The map, the joystick and the welcome now arrive with the island instead (`island.tsx`). That is room for the next session, which had 0.1 KB left.
- **Browser tests now visit as someone who has closed the welcome,** except its own.
- **Next:** 2a and 4b.

### Needs Cameron
- On a real iPhone: is anything tight around the card with Safari's bars showing?

## 2026-12-24 · Session 13 · The clock that turns the day

**Theme:** one turn of a wheel takes the island through noon, sunset, midnight and sunrise, live (D38).

- **The sky** starts at the visitor's own hour. From 8 in the morning to 5 in the afternoon it is exactly the look it always had.
- **Two clocks, one time.** The one in the square is a real toy you turn with a finger, and a tap walks the explorer up to it. The one in the corner is always there on a computer, and opens from the sun button on a phone. Both are cut from the same drawing.
- **It never flashes.** However hard the wheel is flicked, the light takes at least two thirds of a second to go round a day.
- **Lamps** come up at dusk: the house's windows and the arcade's sign.
- **The music** hears the wheel too, whichever piece is playing: `island-sound.ts` passes on the time of day, and the piece decides what to do with it.
- **No clock** where there is no 3D (reduced motion, weak devices): their still sky follows the visitor's own hour.

## 2026-12-24 · Session 14 · Slow Boat

**Theme:** music that sounds like a cartoon island video game (spec 33, D36). Low Tide went live this morning and Cameron called it "daycare": clean, but plinky and sing-song.

- **Slow Boat replaces it.** Guitar on the off-beats, upright bass, hand drums and a steel pan. Three takes were written and Cameron picked this one.
- **No nursery instruments left:** the thumb piano, toy keyboard, bells and tin whistle are out of the code, and the transitions play on guitar and electric piano.
- **More air:** the far layers sit in a wider, longer space, and the near ones are almost dry.
- The places, the hours, the speaker button and the effects work as before.

### Needs Cameron
- On a real iPhone, on the island itself: is anything too loud or too quiet?

## 2026-12-24 · Session 15 · Things the right way round

**Theme:** Cameron asked for every mistake like the windmill's upside-down tower. Each model was built, measured and photographed up close.

- **Fixed:** the windmill's legs and hoops, the note that swung back through its pole, the mailbox's flag (it stuck straight out) and lid (it vanished when it opened), the big tree's buried fruit, the palms' trunks, the explorer's belt, two mesas and the flowers that hung above the ground, and the lighthouse's beam (no lighthouse stands on the island today).
- **Why nothing caught them:** a wrong sign or axis still builds, and the look check only asks what changed. `tests/unit/models.test.ts` now builds a model as the site does and measures where its pieces stand (`built-model.ts`).

## 2026-12-28 · Session 16 · Jump, a lower stick, and five small oddities

**Theme:** two things Cameron noticed in use (D39), and what session 15 left for later.

- **Space jumps.** The numbers are pure (`lib/jump.ts`) and the same at every frame rate. A press just before landing counts. A button that has the keyboard still gets its own Space.
- **The joystick is 24 px lower** on an upright phone. Its catch area stops 4 px above the list, so a thumb on a place never grabs the stick.
- **Oddities:** the mailbox's letter goes out through its door and not the roof, a boot is up while it swings forward (steps sound as it lands), the square clock's paper lies flat on its wheel, the arcade's doormat stays on its step, and the printer's paper comes out of its slot.
- **Two red checks on `iphone` that had a cause.** The tic-tac-toe test read the "status" while the frame's loading line was still up beside the game's own, which failed 8 runs in 180. And the first tap's sound could stay silent on a slow download: Safari wants the sound started inside the tap, so `sound-switch.ts` now does.

## 2026-12-28 · Session 17 · The windmill made of code

**Theme:** Cameron's own idea (D40, spec 40): touch a thing and it turns into the code that draws it.

- **The `</>` button** by the map puts a dotted edge round the windmill. A tap on it sends the code up the tower and opens a panel with that part's real lines, one short sentence and the numbers to play with.
- **The shown text is the file itself.** Next's bundler hands over `windmill.tsx` as text as well as code (`?raw` in `next.config.ts`), so the two can't drift. Pieces are tied to their lines by `name`. Unit tests hold both.
- **Changing a number changes the real windmill,** through `useTuned`, on that screen, until it closes.
- **The camera rig wasn't touched.** The lens's frame runs after it and moves the camera on from there, so letting go hands the view back exactly.
- **What surprised me:** a step of the test world that draws nothing doesn't tell three.js where new things stand, so a tap misses them. Draw one frame first.
- **A second reader found eight small things,** all fixed: the walking keys were dead after a click on the cross, one tap could close the code and also open a place, and a failed download would have taken the island down.
- **`npm run look` with Chromium 158** can't take three photographs at once here ("Unable to capture screenshot"). With `AT_ONCE` at 1 it ran through. The same but for the new button and the new view.
- **Next:** trees and grass the same way, only if Cameron likes this one.

### Needs Cameron
- On a real iPhone: does it stay smooth while the code climbs?

## 2026-12-28 · Session 18 · Off the edge

**Theme:** Cameron felt restricted on the island, and picked a much bigger one from three drawings (D41, spec 41). This is stage 1, on today's island: nothing holds you in any more.

- **The sea** can be waded and swum. A current far out takes the place of the invisible wall.
- **The view** goes down to the grass and up at the sky, and on a computer it turns with a drag of the mouse. Until now it couldn't turn there at all.
- **Shift runs,** phones have a jump button, and a beach ball rolls, floats and works as a springboard.
- **The camera's old views didn't move:** the new pose was compared with the old one at 1,656 settings and never differed by more than rounding.
- **What surprised me:** two explorers left standing by earlier tests shared one press of the space bar. A test now takes its models away (`clearModels`).
- **Checked on GitHub, not here:** this session had no browser, so the browser tests and the pictures were made there, from a branch.
- **Next:** stage 2, the big land.

### Needs Cameron
- On a real iPhone: does the jump button sit well under the thumb?

## 2026-12-28 · Session 19 · The first two small details

**Theme:** details most visitors never find, and the ones who do tell people. Cameron picked twelve from drawings on Dec 24. These are the first two, on the branch `build/butterfly-and-cart`.

- **A butterfly.** Stand still for ten seconds on grass or sand and one sets off from the nearest flower, in that flower's colour, and lands on the helmet. One step and it is gone.
- **A soft-serve cart.** Hold one lever and thick cream falls into a cone. Nothing in the code says "loop": the rope buckles where it lands, by a published rule for falling ropes of honey, so it coils wider from higher up and narrows to a tip as the pile grows.
- **The kit the next ten use:** a list of where each toy stands (`content/toys.ts`), loading by distance, a shared stall body, and one hook for walking up to a toy and leaving it.
- **The view leans in while someone pours.** The spec said to leave the camera alone. From the usual distance the swirl is about a thumbnail tall on a phone. The camera rig is untouched, as with the code lens.
- **Numbers:** 6 KB more script, downloaded after the landing, and 4 more drawings a frame at the landing spot. `npm run budget` now waits for the toys, or it would have measured the island without them.
- **What surprised me:** poured exactly over the middle, a perfect rope never turns. It needs a nudge of two hundredths of a unit.
- **Next:** the ants, who come for the crumbs.

### Needs Cameron
- On a real iPhone: does it stay smooth while pouring?

## 2026-12-28 · Cornerfold drives more kindly

**Theme:** Cameron liked the kart game but found the driving "kind of hard". He tried this version on his iPhone before it joined: "Feels right".

- **Changed:** drifts hold the bend instead of cutting into the grass, the road nudges a kart back from its edge, and small slides or taps make small turns. The timing of the gold fold is unchanged.
- **Measured** with stand-in players who react late and wobble: a beginner spent 19 to 27% of a race off the road, and now 3 to 8%. Steering alone still can't win gold, and full lock still ends in the edge. New tests hold both.
- **Medals:** gold and silver ask for a little more, because everyone is quicker. Bronze and saved best laps stay.
- **Turn it down or up:** `DRIFT_HELP` in `src/games/racer/sim.ts`.

## 2026-12-28 · Session 20 · The big land

**Theme:** the island is eleven times bigger, and there is something to do on all of it (D42, spec 42).

- **A tower to climb, a glider to fly home with,** eight springs, a stream that carries you, a canyon, a cove, and 24 sparks to find.
- **The plaza hasn't moved a hair,** and a test holds that to the last bit.
- **It draws no more than before at the landing view.** What the hills cost, the old trees, clouds, printer and cactus gave back. Out on the land it is a third of that.
- **What surprised me:** the ground, the feet, the surf and the map all read one grid of heights. That was meant to save time, and it also ended every "floating above the grass" at once.
- **What went wrong first:** long walks ended at the printer. The planner took it for a tree trunk, and the last steps can't end inside a desk.
- **The first second was wasted.** Everything new stood out of sight behind the landing view. Now the opening shot shows the whole island, Needle and all, and then swoops in.
- **Two readers hunted for bugs** and proved sixteen, from walks that stopped at a cliff to a roof one could fall into. The harness that found the walking ones runs the real frame loop in Vitest.
- **Checked on GitHub, not here:** this session had no browser either.
- **Next:** his iPhone. Then the sun that moves, the shadow and the hour stones.

### Needs Cameron
- On a real iPhone: smooth at the landing view, below the Needle, and gliding from the top?

## 2026-12-28 · Session 21 · The piano

**Theme:** Cameron's own idea (spec 44): a piano on the island that anyone can play, in the arcade's frame, with a roll of paper that plays it back.

- **A coral upright** by the big tree. Its paper climbs when you come near, and its keys stroll about by themselves.
- **One press on Play opens it.** Fingers or letters play it, every note punches a hole, and the paper plays the piano back live, keys and all. Three original tunes, and a mode that waits for you at every note.
- **One button floats it:** only the keys are left, on glass, over an island that stays alive.
- **No audio files.** Every string is drawn by arithmetic before it opens. Cameron picked the warm sound by ear.
- **What surprised me:** the spot in the drawing put the house's roof in front of the lens, so it moved three steps. And a press on the sound button while a game still loads used to leave the keyboard outside that game. It is fixed for every game.
- **On the big land (Dec 29):** its clearing is inside the part that didn't move, so it kept its spot.

### Needs Cameron
- On a real iPhone: is there any delay between finger and sound, and does the ring switch leave it alone?
