# Handover: Paper Sandbox (piece 17)

A falling-sand toy: sand, water, seeds, stone, fire and a rubber. Damp sand holds its shape, watered seeds grow into one of four plants, fire makes steam, rain, glass, popcorn and bonfires. Three starting scenes, eight things to find, no score.

## Plug it in

It needs `src/arcade/` from `build/21-arcade-frame`. Two edits:

In `src/content/arcade.ts`, inside `games`:

```ts
sand: {
  title: "Paper Sandbox",
  line: "Pour sand, water, seeds, stone and fire, and see what they do.",
  page: "/projects",
},
```

In `src/arcade/registry.ts`, inside `cabinets`:

```ts
{ id: "sand", kind: "module", ...arcade.games.sand, load: () => import("@/games/sand") },
```

`page` is where the "out of order" message links. The sandbox has no page of its own, so pick whatever fits by then. If the registry test expects a `SOURCE.json` for every module cabinet, exempt this one: its source is in this repo.

## Proven

- 45 unit tests in `tests/unit/games/sand/`, with no browser: every rule, the scenes at three sizes, and the drawing.
- 15 KB compressed, everything included. No new package. It uses `PALETTE` and nothing else from the site.
- In Chromium, inside the real frame from `build/21-arcade-frame`, at 390 x 844 and 1440 x 900: opened and closed five times with no console errors, sound on, and Escape closes the sandbox's own panel before it closes the frame.
- On a test page: two fingers pour at once, keyboard only works, the picture downloads, turning the phone keeps the scene, 320 x 480 and 844 x 390 fit, buttons are 44 px or more, and a still or paused box asks for no frames.
- With the processor slowed four times at phone size, half the frames arrive within 16.7 ms and 95% within 33.3 ms.

## Not checked

- Safari's engine, and any real phone. On an iPhone, "Picture" should open the share sheet, where "Save Image" is.
- How it sounds. The sound code runs without errors, but nobody has listened to it.
- No second pair of eyes has reviewed the code against the brief.

## Worth adding when it joins

A browser test: open the cabinet, press and hold on `.stage`, see the box change, close it, and see the explorer where you left them.
