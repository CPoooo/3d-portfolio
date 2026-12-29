# Handover: the boat and its sea camera

Branch `build/boat`. New files only: `src/components/world/boat/` and `tests/unit/boat.test.ts`. Nothing on main imports them yet, so merging this branch as it is changes nothing a visitor sees. Delete this file before merging.

## What it does

Walk to the boat on the south-east beach and press "Get in the boat" (or E). The explorer hops in and the camera comes round behind. One thumb on the joystick, or the arrow keys, sails it: up goes forward, sideways turns, down slows and then backs off. The other hand looks around, exactly as on land. Near any beach, slow down and press "Step ashore".

| File | Holds |
| --- | --- |
| `sea.ts` | The swell, written once. The hull floats on it, and the shader is generated from the same numbers |
| `hull.ts` | The boat's measurements, shared by the picture, the floating and the steering |
| `boat.ts` | Steering, keeping off beaches, the edge of the sea, floating, mooring, where you can step out |
| `sea-camera.ts` | The camera: built on `cameraPose`, so spec 07's rules come with it |
| `wake.ts` | The foam trail |
| `sail-store.ts` | What is shared each frame: aboard or not, the boat, the hop between beach and boat |
| `card.ts` | The paper shapes |
| `boat-layer.tsx` | The scene part: boat, swell, foam, and the frame loop that ties them together |
| `boat-prompt.tsx` | The one button |

## The sea camera

It is attached, as on land: its place is computed from the boat every frame, with no spring. It never rises, falls or tilts with a wave. It sits behind the boat and trails the bow by a fixed share of the turn (13 degrees at most), so it stops turning when the boat does.

One thing differs from land on purpose. On land the view stays where you leave it. At sea it holds while you look, and up on the stick sails to where you're looking. After 1.4 seconds of sailing without touching the view it goes back behind the boat, so one thumb is always enough. To have it stay put as on land, set `LOOK_HOLD` in `sea-camera.ts` to `Infinity`.

## Joining it

These are all the edits. They were applied to a copy of main (`f1e22e2`, Dec 28) and tried there. From the repo root:

```
sed -n '/^```diff$/,/^```$/p' HANDOVER.md | sed '1d;$d' | git apply
```

If the files have moved on by then, make the same lines by hand:

- `BoatLayer` goes before `Character`, so the explorer rides this frame's boat.
- In `Character`, walking stops while `sea.aboard`, and `carry(g)` comes right after the figure is placed.
- In `CameraRig`, the early return goes after its easing and before it touches the camera.
- `BoatPrompt` goes where the "Open" button goes, when no place is near, no card is open and no part of the windmill is being read. It loads with the island, not with the page.

```diff
diff --git a/src/components/play/island.tsx b/src/components/play/island.tsx
index 818e8f4..5ad510e 100644
--- a/src/components/play/island.tsx
+++ b/src/components/play/island.tsx
@@ -3,6 +3,7 @@
  * this page ahead of time, for the Play link, so whatever can wait for the island belongs here.
  */
 export { default as WorldScene } from "@/components/world/world-scene"
+export { BoatPrompt } from "@/components/world/boat/boat-prompt"
 export { DayClock } from "./day-clock"
 export { LensButton } from "./lens-button"
 export { Minimap } from "./minimap"
diff --git a/src/components/play/play-page.tsx b/src/components/play/play-page.tsx
index 3351e2a..e37b631 100644
--- a/src/components/play/play-page.tsx
+++ b/src/components/play/play-page.tsx
@@ -23,6 +23,7 @@ import { SoundButton } from "./sound-button"
 const WorldScene = dynamic(() => import("./island").then((m) => m.WorldScene), { ssr: false })
 const Minimap = dynamic(() => import("./island").then((m) => m.Minimap), { ssr: false })
 const LensButton = dynamic(() => import("./island").then((m) => m.LensButton), { ssr: false })
+const BoatPrompt = dynamic(() => import("./island").then((m) => m.BoatPrompt), { ssr: false })
 const DayClock = dynamic(() => import("./island").then((m) => m.DayClock), { ssr: false })
 const TouchControls = dynamic(() => import("./island").then((m) => m.TouchControls), { ssr: false })
 const Welcome = dynamic(() => import("./island").then((m) => m.Welcome), { ssr: false })
@@ -192,6 +193,7 @@ export function PlayPage() {
                 </kbd>
               </button>
             )}
+            {!near && !open && !snap.part && <BoatPrompt className={coarse ? BESIDE_STICK[side] : ""} />}
             {!snap.part && <PlacesRail places={places} current={near?.id ?? null} onPick={pick} />}
           </main>
         </>
diff --git a/src/components/world/character.tsx b/src/components/world/character.tsx
index e20ddae..482baad 100644
--- a/src/components/world/character.tsx
+++ b/src/components/world/character.tsx
@@ -29,6 +29,8 @@ import { WALK_RADIUS, type Place } from "@/lib/world"
 import { openDelay } from "@/lib/beats"
 import { beatEvent, groundUnder, say } from "@/lib/sound"
 import { footprints } from "./blockers"
+import { carry } from "./boat/boat-layer"
+import { sea } from "./boat/sail-store"
 import { arrive, openIfDue, world, worldStore } from "./store"
 import { beachAt, biomeWeights, heightAt, PALETTE, type Pad } from "./terrain"
 
@@ -156,7 +158,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
 
     let moving = false
     let want = 0
-    if (s.landed && !worldStore.get().open) {
+    if (s.landed && !sea.aboard && !worldStore.get().open) {
       // Keys win over the touch joystick; either one steers directly.
       const keys = inputVector(world.held)
       const useKeys = !!(keys[0] || keys[1])
@@ -177,7 +179,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
     // Speed eases up and down (spec 07): a quick start, a slightly quicker stop.
     world.speed = approachSpeed(world.speed, want, dt)
 
-    if (s.landed && !worldStore.get().open) {
+    if (s.landed && !sea.aboard && !worldStore.get().open) {
       const solid = obstacles.concat(world.props)
       const slide = (step: number) =>
         clampToIsland(resolveCollisions([world.pos[0] + s.dir[0] * step, world.pos[1] + s.dir[1] * step], solid), WALK_RADIUS)
@@ -262,6 +264,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
     const ground = heightAt(world.pos[0], world.pos[1], pads)
     g.position.set(world.pos[0], ground + s.y + idle.hop, world.pos[1])
     g.rotation.y = world.heading
+    carry(g)
     if (head.current) {
       head.current.rotation.y += (idle.look - head.current.rotation.y) * damp(6, dt)
       // Glance up at the card's landmark while waving.
@@ -314,6 +317,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
     }
 
     if (shadow.current) {
+      shadow.current.visible = !sea.aboard
       shadow.current.position.set(world.pos[0], ground + 0.03, world.pos[1])
       const k = 1 / (1 + s.y * 0.12)
       shadow.current.scale.setScalar(k)
diff --git a/src/components/world/world-scene.tsx b/src/components/world/world-scene.tsx
index e0d8156..65a1072 100644
--- a/src/components/world/world-scene.tsx
+++ b/src/components/world/world-scene.tsx
@@ -10,6 +10,7 @@ import { declutter, type LabelBox } from "@/lib/declutter"
 import { clampZoom, damp, dist, type Vec2 } from "@/lib/walk"
 import type { Place } from "@/lib/world"
 import { CLOCK, LABEL_HEIGHT, landmarkBlockers } from "./blockers"
+import { atSea, BoatLayer } from "./boat/boat-layer"
 import { Character } from "./character"
 import { Island } from "./island"
 import { labelEls } from "./labels"
@@ -102,6 +103,7 @@ function World({ places, touch }: { places: Place[]; touch: boolean }) {
       </Environment>
 
       <Island places={places} pads={pads} />
+      <BoatLayer places={places} pads={pads} />
       <Character places={places} pads={pads} reduced={false} />
       <CameraRig places={places} />
       <WheelZoom />
@@ -204,6 +206,8 @@ function CameraRig({ places }: { places: Place[] }) {
       frame: e.frame,
       blockers: world.tall.length ? landmarks.concat(world.tall) : landmarks,
     })
+    // The zoom and framing above keep easing, so the land camera is ready when you step ashore.
+    if (atSea()) return
     if (cam.fov !== pose.fov) {
       cam.fov = pose.fov
       cam.updateProjectionMatrix()
```

To try it without shipping anything: copy the repo to a folder outside it, apply the lines there, then `npm run build && npm run start` and open `/play`. That is the test page this piece was built on.

## Proven

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass on this branch. `npm run unused` reports the boat's files until they are joined, because nothing uses them yet.
- On the joined copy, in Chromium with real touch events (390 x 844) and real arrow keys: get in, sail, look round with the second finger while the first steers, open a card from the rail at sea, come back, step ashore.
- The site's own browser tests on the joined copy, android and desktop: 295 passed, 29 skipped, none failed. The iPhone project was not run here (no WebKit).
- Looked at on 390 x 844, 844 x 390 and 1440 x 900.

| `npm run budget`, production build | Limit | Main | Joined |
| --- | --- | --- | --- |
| Script for `/play`, KB | 560 | 515.2 | 522.6 |
| Draw calls at the landing spot | 201 | 187 | 189 |
| Triangles at the landing spot | 331,000 | 296,256 | 300,254 |

At sea with the island in view, counted on Dec 22 with a different script: 50 draw calls, 155,000 triangles.

## Not done, or not known

- **No real phone has run it.** There is no graphics card here. The sea near the boat is drawn twice (the flat sea, then the swell over it), which is the first thing to look at if a phone struggles.
- **Feel.** The numbers most likely to want a touch after Cameron tries it: `TOP_SPEED`, `TURN_MAX` and `RATE` in `boat.ts`, `SEA_PITCH` in `sea-camera.ts`, and the sizes in `WAVES` in `sea.ts`.
- **The corner map** shows only the island, so its arrow leaves the edge while you sail. It needs a wider sea chart, and the arrow should use the boat's heading: `world.heading` isn't changed at sea.
- **The hint** says "Move with the stick", which is true at sea too. Nothing says that a boat exists until you walk near it. A dock or a sign belongs to the islands' design.
- **More islands:** pass their coasts to `launch` (see `coastOf`). The swell, the beaches and landing already take a list. Each needs its own walkable ground before `stepAshore` makes sense there. `SEA_EDGE` keeps the boat 90 units from the middle, short of the far islands. The flat sea fades to haze from the main island's centre, so a longer voyage needs that fade measured from the camera.
- **The sea's shader is written twice.** The swell repeats the base colours of `parts/sea.tsx`, whose shader isn't exported, and reads the same sky uniforms, so it follows the clock. When joining, move that text to one shared constant.
- **The open home island:** its shore must have one distance per direction from its middle, as today's has. A cove that curls back on itself needs `Coast` to hold an outline instead. `SEA_EDGE` and the sea's fade have to grow with it.
- **Sound:** no hooks yet. `sea.boat.speed` and `sea.aboard` are enough to drive water and wind.
- **WORLD.md** has no words for this yet. Suggested: `(place boat :moored coast)`, `(sea swell :shelter beaches :paper-layers 2)`, `(camera sea :attached :level :behind-bow)`.
