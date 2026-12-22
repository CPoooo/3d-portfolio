# Handover: the arcade building and the rewind lever (piece 7)

Two models for rows 4a and 6a. Delete this file before merging.

## What works

- `parts/arcade-building.tsx`: `<ArcadeBuilding accent open lit />`. A games cabinet as big as a house: pixel sign, a screen showing the island at dusk, a control deck for a porch, a door in two leaves, and a room with two cabinets behind it.
- `parts/lever-machine.tsx`: `<LeverMachine accent pull />`. The arm swings from right (today, 0) to left (the start, 1), the toothed wheel turns against it and seven lamps light on the way.
- Both face +z, stand on y = 0 and keep no state. `open`, `lit` and `pull` take a value or a function. Pass a function and it is read every frame with no React render.
- The words stay in the page: neither model has any text.

## What is proven

- `tests/unit/arcade-lever.test.ts`: triangle limits, footprint, the door covers and clears its opening, the arm's angles, the lamps' order.
- Lint, types, all unit tests and the build pass. Pictures on the real island at 390 x 844 and 1440 x 900, beside the house and close up.
- Cost, counted from the code: arcade 5 draw calls (one is its shadow) and about 5,000 triangles. Lever 6 draw calls (two are shadows) and about 5,500. That is 11 of the 18 draw calls and about 10,500 of the 16,000 triangles RULES leaves for Version 1.

## Row 4a: connect the building

```tsx
// in the place's own part, with fx from usePlaceFx(id, "arcade")
<ArcadeBuilding accent={accent} lit={() => fxr.current.a} open={() => arcadeDoor(fxr.current.a, fxr.current.t)} />
```

- New in `src/lib/beats.ts`: `arcadeDoor(attention, t)`, ajar when you come near (about 0.25) and fully open in the beat, and `BEAT_MS.arcade` of 1000 or less.
- `FOOTPRINT.arcade`: 2.4. `LABEL_HEIGHT.arcade`: 6.4. `LANDMARK_SIZE.arcade`: `{ radius: 2.4, height: 5.8 }`.
- Accent: `#ffd84a`, the yellow of the meadow's flowers. Orange disappears beside the house's roof, and cyan into the sea.
- **Decide the spot.** At `[-13, -8]` the building is outside a phone's first view, and half cut off on a desktop. At `[2, -17.5]` it stands straight ahead on both, facing the visitor, at least 7.5 units from every place. Pictures of both are in the shared folder, `portfolio-polish/parallel/07-models/`. The spec names `[-13, -8]`, so change the spec first if you agree.

## Row 6a: connect the lever

```tsx
<LeverMachine accent={accent} pull={() => rewind.current} />
```

- `leverAngle(pull)`, `PIVOT_Y` and `LEAN` are exported, so a drag can be turned into a pull. A tap area bigger than the ball helps thumbs: the whole machine is about 2.5 units wide.
- "Hums forward a little" when you come near: add up to 0.06 to `pull`. The first lamp comes on at 0.07, so it stays dark.
- `FOOTPRINT.lever`: 1.25. `LABEL_HEIGHT.lever`: 3. `LANDMARK_SIZE.lever`: `{ radius: 1.4, height: 2.7 }`.
- Accent: `#3fd6e3` (`PALETTE.seaShallow`).
- At `[0, -6.5]` the signpost stands in front of it from the landing spot. Moving the signpost aside, or the lever to about x = 1, clears the view.

## Also worth knowing

- `fuse`, `box`, `read` and the two painted materials sit in `lever-machine.tsx` because this piece owned two files only. When you own `parts/`, move them to a file of their own. Any other new building can use them to stay at one draw call.
- Two colours aren't in `palette.ts`, only suggested here as accents, which belong in `src/content`.

## Not checked

- Frame rate on a real phone, and Safari.
- `npm run look` and `npm run budget`, which don't exist yet (spec 25).
- No second pair of eyes has compared the code with the spec.
