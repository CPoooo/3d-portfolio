# Handover: the gardener (piece 9, spec 30, joins with row 8b)

Delete this file before merging. Nothing on this branch is reachable by a visitor yet.

## What is here

| File | What it is |
| --- | --- |
| `src/lib/gardener.ts` | Its round, pose and manners. Pure: `stepGardener` moves time, `gardenerPose` says where it is and what it does |
| `src/components/world/parts/gardener.tsx` | `<Gardener pose groundAt onClick>` (robot, five beds, water) and `<GardenShed>` |
| `src/lib/upkeep.ts` | The card's words, the footer's line, the ten-day rule, and the check of every entry against git |
| `src/content/upkeep.json` | `[]`. No caretaker run has finished, so there is nothing true to put in it |

It is a flowerpot that got up to look after the others: one round eye, two leaves that move like ears, a watering can, and a straw hat with a daisy in it (Cameron's idea). It walks past five beds, waters each, shuts its eye happily when a flower springs up, stubs its toe on the path once a round and looks back at the stone. Come within 3.2 units and it stops, turns, looks up and waves. If the last run is over 10 days old, or there is none, it dozes by its shed with its hat slipped over its eye, and the flowers droop. It still looks up at you.

## Proven

- Unit tests: the three wordings and the empty one, the 10-day rule at 9, 10 and 11 days, a made-up commit, a changed word, another role's commit and an unmerged commit all refused, the round never crosses a pad or treads on a bed, it never walks into a visitor, feet and can stay out of the ground, water lands in the bed, every colour is from the palette.
- 5 draw calls, shadows included, measured on the real island (176 to 181 at the landing spot). The place's ring makes 6, which is the limit.
- About 9,200 triangles a frame, shadows included. RULES leaves 16,000 for all of Version 1.
- 5.0 KB gzipped for the model and its round, 1.9 KB for `upkeep.ts` (some of both is already in the page).
- The hat is worn on the back of its head on purpose: the game's camera looks down, and a level brim hides the eye.
- Looked at in Chromium at 390 x 844 and 1440 x 900, from the game's camera and close up. Pictures are in the shared folder, `portfolio-polish/parallel/`, names starting `09-gardener`.

## What row 8b adds

1. **The place.** Kind and landmark `gardener`, biome `meadow`, position `SHED`. Then one entry in each table that lists landmarks. Numbers that fit the model: `FOOTPRINT` 1.0 · `LABEL_HEIGHT` 2.8 · `LANDMARK_SIZE` `{ radius: 1.1, height: 2.3 }` · `BEAT_MS` 700. In `LandmarkModel`: `case "gardener": return <GardenShed />`. If you change the footprint, change `SHED_PAD` in `gardener.test.ts` too.
2. **The robot**, beside `<Places>` in `world-scene.tsx`:

   ```tsx
   function GardenerAtWork({ pads }: { pads: Pad[] }) {
     // The age is worked out here, in the visitor's browser, never at build time.
     const [resting] = useState(() => !isFresh(upkeep, Date.now()))
     const state = useRef(GARDENER_START)
     const pose = useRef(gardenerPose(GARDENER_START, { visitor: [0, 0], resting }))
     const groundAt = useCallback((x: number, z: number) => heightAt(x, z, pads), [pads])
     useFrame((_, dt) => {
       // It waits for the arrival screen, so everyone sees the round from its start.
       if (worldStore.get().stage !== "ready") return
       const input = { visitor: world.pos, resting }
       state.current = stepGardener(state.current, dt, input)
       pose.current = gardenerPose(state.current, input)
     })
     const open = (e: ThreeEvent<MouseEvent>) => {
       e.stopPropagation()
       if (!tapAllowed()) return
       // Beside it, a tap opens its card. From further off, it sends you to its shed.
       if (dist(world.pos, pose.current.position) < NOTICE) arrive("gardener", openDelay("gardener", false))
       else walkTo("gardener", approachPoint(SHED, "gardener", world.pos))
     }
     return <Gardener pose={pose} groundAt={groundAt} onClick={open} />
   }
   ```

   If spec 25's stepped clock is in, `dt` comes from it like everyone else's.
3. **The explorer walks around it.** Add `gardener: null as { position: Vec2; radius: number } | null` to `world`, set it in the frame above to `{ position: pose.current.position, radius: GARDENER_RADIUS }`, and add it where `character.tsx` does `obstacles.concat(world.props)` (twice). Clear it on unmount.
4. **Nothing grows on its round.** In `Scatter`'s `clear`, before `return true`: `if (gardenDistance([x, z]) < 0.9 + room * 0.5) return false`. Without it a tree can stand in the robot's way. Adding a place already moves the trees, because they come from one random sequence, so look at the meadow again.
5. **The card.** `upkeepCard(upkeep, Date.now())`, called when the card opens, gives `headline`, `changes` (text and link) and `note`. A `Place` is built once, so don't store the result in it. `world.test.ts` wants every string from `src/content`, and these come from `src/lib/upkeep.ts`, so name that in the test's commit with D27.
6. **The footer.** `upkeepFooter(upkeep)` is a line with its year, or `null` when there is nothing to show. Link it to `/history`.
7. **The first real entry**, from row 7's caretaker commits. Full 40-character hashes, first lines word for word. The date is a day, or a time with its offset, like `2026-12-28T21:58:00-07:00`. The card shows the day as written, so every time zone reads the same one.

## Needs a decision or a change outside this branch

- **`check.yml` fetches one commit.** The git test needs the whole history, so the first real entry will fail on GitHub until the `code` job's checkout has `with: fetch-depth: 0`. `.github/` may only change if a spec names it, so spec 30 needs that line first. It is right to fail: without history nobody can tell whether an entry is true.
- The caretaker prompt says "the date" and "final hash". Say there: a time with its offset, and the full hash.

## Not checked

- A real phone, and Safari. Motion was checked by numbers and stills, because this machine draws about a frame a second.
- The browser checks in spec 30. They need the card and the place.
- Nobody else has read this against the spec yet: build.md's fresh reader belongs with row 8b's own check before the push.
