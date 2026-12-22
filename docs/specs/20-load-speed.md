# 20 · Load speed

## Outcome

The world starts sooner on a phone. Nothing looks different. (Spec 31 already took the 3D engine off the website and the website off the world.)

## What we know (measured Dec 22, 2026, production build, 1440 × 900, before spec 31)

`/play` downloaded 557 KB of script before it was ready. 242 KB of that was three.js, and about 71 KB was website code the world never uses, which spec 31 removes. Cameron saw it himself: "it took a while to load whenever I clicked play for the first time". He also agreed that Rust or WASM wouldn't help (D13).

## The design

1. **Warm the world while someone reads the website.** When the page is idle, prefetch the world's code, unless the visitor has data saving on. It must not compete with the website's own loading.
2. **Look at what happens between "engine" and "ready".** Put `performance.mark` around: building the island's geometry, scattering the scenery, the environment map, and compiling shaders. Log the four times with `?stats=1`. Then work on the biggest one only:
   - Geometry: the island is 13,000 points with several sums each, and the same shape every visit. If it is over a fifth of the total, work it out at build time and ship it as a small binary file.
   - Shaders: count the different ones with `gl.info.programs`. Materials that differ only in colour should share one. Use `compileAsync` so the loading animation keeps moving.
   - Environment map: 64 px and drawn once. Leave it unless it is the biggest.
3. **`?stats=1`** shows a small panel: milliseconds to ready, and the middle and worst frame rate over the last 30 seconds. It loads only with that address. Cameron uses it on his phone for F14.

## Setting the limits

Don't pick numbers in advance. After the work, run `npm run budget` and write its result plus 5% into `budgets.json` and the table in RULES.

## Must stay true

- F1 to F5. Above all, a crawler still gets the whole website, and the arrival script still runs before anything paints.
- `npm run look` shows no change in any world view.
- The back button, `#section` links, the command menu and "Skip to content" still work.

Look changes: none.

## Checks

- [ ] The four times are in the log, before and after, from the same machine, middle of five runs.
- [ ] The website's own paint isn't slower with the prefetch on. Compare the middle of five runs, with the network slowed.
- [ ] `/play?stats=1` shows the panel. Without it, the panel's code isn't downloaded.
- [ ] The new limits are in `budgets.json`.

## Risks

| Risk | What to do |
| --- | --- |
| Times on this machine say little about a phone | Only compare before and after here. The phone reading is spec 29's |
