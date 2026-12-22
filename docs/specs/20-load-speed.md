# 20 · Load speed

## Outcome

The website is plain and instant. The world starts sooner on a phone. Nothing looks different.

## What we know (measured Dec 22, 2026, production build, 1440 × 900)

| Page | Script | Of that |
| --- | --- | --- |
| `/` as a website visitor | 518 KB | 242 KB is three.js, for a background nobody asked for. 31 KB is the command menu and smooth scrolling, 40 KB is `motion` |
| `/play` until ready | 557 KB | 242 KB three.js, and the same 71 KB of website extras, which the world doesn't use |

Cameron saw it himself: "it took a while to load whenever I clicked play for the first time". He also agreed that Rust or WASM wouldn't help (D13).

## The design

1. **Two layouts, not one.** The root layout loads the menu, smooth scrolling, navigation and the old 3D background for every page, and four components then check whether they're on `/play` and hide. Use two route groups, `(site)` and `(world)`, each with its own layout. The root keeps only fonts, metadata and the arrival script. Then the world never downloads the website, and no component needs to ask where it is.
2. **Delete the old background.** Remove `src/components/three/` and everything only it uses. The website gets the still gradient that is its fallback today.
3. **Warm the world while someone reads the website.** When the page is idle, prefetch the world's code, unless the visitor has data saving on. It must not compete with the website's own loading.
4. **Look at what happens between "engine" and "ready".** Put `performance.mark` around: building the island's geometry, scattering the scenery, the environment map, and compiling shaders. Log the four times with `?stats=1`. Then work on the biggest one only:
   - Geometry: the island is 13,000 points with several sums each, and the same shape every visit. If it is over a fifth of the total, work it out at build time and ship it as a small binary file.
   - Shaders: count the different ones with `gl.info.programs`. Materials that differ only in colour should share one. Use `compileAsync` so the loading animation keeps moving.
   - Environment map: 64 px and drawn once. Leave it unless it is the biggest.
5. **`?stats=1`** shows a small panel: milliseconds to ready, and the middle and worst frame rate over the last 30 seconds. It loads only with that address. Cameron uses it on his phone for F14.

## Setting the limits

Don't pick numbers in advance. After the work, run `npm run budget` and write its result plus 5% into `budgets.json` and the table in RULES. The only fixed target is the website: no three.js at all.

## Must stay true

- F1 to F5. Above all, a crawler still gets the whole website, and the arrival script still runs before anything paints.
- `npm run look` shows no change in any world view.
- The back button, `#section` links, the command menu and "Skip to content" still work.

Look changes: the website's first screen (the moving background becomes the still gradient).

## Checks

- [ ] No script loaded by `/`, `/projects` or a project page contains three.js. No script loaded by `/play` contains `cmdk`, `lenis` or the website navigation.
- [ ] `src/components/three/` is gone, and `npm run unused` is clean.
- [ ] The four times are in the log, before and after, from the same machine, middle of five runs.
- [ ] The website's own paint isn't slower with the prefetch on. Compare the middle of five runs, with the network slowed.
- [ ] `/play?stats=1` shows the panel. Without it, the panel's code isn't downloaded.
- [ ] The new limits are in `budgets.json`.

## Risks

| Risk | What to do |
| --- | --- |
| Going from the website to the world crosses two layouts | With one shared root layout this stays an in-app move. If the two groups need their own `<html>`, it becomes a full load, so keep one root |
| Next.js 16.5 has its own rules for route groups with `cacheComponents` | Read its guide first. Run an experiment: two groups, one shared root, does a link between them keep the page alive? If not, load the website's extras from its pages instead of a layout |
