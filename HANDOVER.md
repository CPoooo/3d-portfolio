# Handover: the boat, its deck, the map and the way home

Branch `build/boat`. New files only: `src/components/world/boat/`, with `chart/`, `travel/` and `deck/` beside it, and `boat`, `chart`, `deck` and `livery` in `tests/unit/`. Nothing on main imports them yet, so merging this branch as it is changes nothing a visitor sees. Delete this file before merging.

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
| `boat-prompt.tsx`, `prompt-button.tsx` | The one button, and where the deck's own is loaded |
| `livery.ts`, `sail-cut.ts` | The visitor's colours and the sail they cut (`cp-boat` in localStorage) |

## The deck

Stop in open water and press "Drop anchor". The hull's sides fold down into a floor to walk on, and what was packed away stands up. The one button then follows what you stand by: spyglass, map table, fishing rod, music box, chair, or "Set sail" anywhere else. A tap on any of them walks there and uses it. It is all fetched once you are aboard, so the island never waits for it.

| File in `deck/` | Holds |
| --- | --- |
| `deck.ts` | The plan, walking, every fold and the shade, as pure numbers |
| `deck-state.ts` | The little the rest of the boat has to know before the deck is here |
| `deck-store.ts` | Being on the deck: walking and using things, frame by frame |
| `deck-card.ts`, `deck-layer.tsx` | The paper pieces, and the scene part |
| `deck-overlay.tsx` | The deck's button, the round of the spyglass, the card for a catch |
| `fishing.ts`, `tune.ts`, `music-box.ts`, `spyglass.ts` | The things to do. Eight kinds of fish; a new waltz each time, made from a seed; a paper whale to find |
| `workshop.tsx` | The paint table and the scissors |

"Paint" folds the deck away and turns the boat round slowly. Tap a part, pick a card. "Cut a sail" takes one line drawn with a finger. The same colours run on over the deck, the shade and the paper plane.

The music box plays when it is pressed, whatever the island's sound switch says, because pressing it is asking for it. To have it follow the switch, look in `operate` in `deck-store.ts`.

## The map

"Map" (or M, or zooming right out with a pinch or the wheel) lifts the view until the camera looks straight down. From there a flat sheet of paper lines up with the sea exactly, spreads out from the boat, and is the chart. Tap an island, then "Sail there" lays a ribbon on the water, or "Go now" flies.

| File in `chart/` | Holds |
| --- | --- |
| `isles.ts` | Where the islands lie, their coasts and docks. Placed clear of Sundial Island as its plan draws it |
| `route.ts` | The way by water round every beach |
| `chart-view.ts` | The rising camera, and how the paper matches it |
| `chart-store.ts` | Zoom, course, what you've sailed (`cp-chart` in localStorage) |
| `chart-overlay.tsx`, `gps-bar.tsx` | The paper, and the buttons |
| `ribbon.tsx`, `isles-layer.tsx` | The ribbon, and the three islands as cut-outs with a barrier at each dock until they are built |

## Home, without the boat

`travel/` knows nothing about boats or charts, so any island can use it alone. Four lines:

1. `<PaperPlane pads={pads} />` before `Character`, and `<FlightCamera />` after whatever moves the camera.
2. In `Character`: no walking while `flying()`, `world.wet` 0 while it, and `ride(g, pads)` after the figure is placed.
3. `<HomeButton />` wherever it should always be on screen (H works too), and one `<CloudWipe />` last on the page.
4. `setHome({ pos, heading })` once, from the island that owns the front door. Today it is the plaza.

`onGoingHome(fn)` runs behind the cloud, for whatever else has to come home: the boat uses it. It takes 2 seconds for any distance, any tap or key skips to the landing, and with reduced motion it is a short fade.

## The sea camera

It is attached, as on land: its place is computed from the boat every frame, with no spring. It never rises, falls or tilts with a wave. It sits behind the boat and trails the bow by a fixed share of the turn (13 degrees at most), so it stops turning when the boat does.

One thing differs from land on purpose. On land the view stays where you leave it. At sea it holds while you look, and up on the stick sails to where you're looking. After 1.4 seconds of sailing without touching the view it goes back behind the boat, so one thumb is always enough. To have it stay put as on land, set `LOOK_HOLD` in `sea-camera.ts` to `Infinity`.

## Joining it

These are all the edits. They were applied to a copy of main (`3842abf`, Dec 28) and tried there. From the repo root:

```
sed -n '/^```diff$/,/^```$/p' HANDOVER.md | sed '1d;$d' | git apply
```

If the files have moved on by then, make the same lines by hand:

- `BoatLayer` goes before `Character`, so the explorer rides this frame's boat.
- In `Character`, walking stops while `sea.aboard`, and `carry(g)` comes right after the figure is placed.
- In `CameraRig`, the early return goes after its easing and before it touches the camera.
- `PaperPlane` goes before `BoatLayer`, `FlightCamera` after `CameraRig`, `ride(g, pads)` after `carry(g)`, and `busy()` stops walking while the map is up or the plane has you.
- `DeckOverlay` goes under `ChartOverlay`. On the deck a footstep is a knock with no dust.
- `world.wet` is 0 while `carried()`, so nobody swims in the boat or under the plane.
- Pinch and wheel call `zoomBy` instead of setting `world.zoom`, so zooming right out becomes the map.
- `parts/sea.tsx` takes its shallows from `shoreGlow` (every coast's real shape) and fades from `seaEye`, which is the plaza on land and the boat at sea. The sky, clouds and far hills sit in `AtEye` for the same reason. On land all of it draws as before.
- `BoatPrompt` goes where the "Open" button goes, when no place is near, no card is open and no part of the windmill is being read. It loads with the island, not with the page.

```diff
diff --git a/src/components/play/island.tsx b/src/components/play/island.tsx
index 818e8f4..819767a 100644
--- a/src/components/play/island.tsx
+++ b/src/components/play/island.tsx
@@ -3,6 +3,10 @@
  * this page ahead of time, for the Play link, so whatever can wait for the island belongs here.
  */
 export { default as WorldScene } from "@/components/world/world-scene"
+export { BoatPrompt, DeckOverlay } from "@/components/world/boat/boat-prompt"
+export { ChartOverlay } from "@/components/world/chart/chart-overlay"
+export { GpsBar } from "@/components/world/chart/gps-bar"
+export { CloudWipe } from "@/components/world/travel/home-button"
 export { DayClock } from "./day-clock"
 export { LensButton } from "./lens-button"
 export { Minimap } from "./minimap"
diff --git a/src/components/play/play-page.tsx b/src/components/play/play-page.tsx
index 1db1e86..2df2812 100644
--- a/src/components/play/play-page.tsx
+++ b/src/components/play/play-page.tsx
@@ -23,6 +23,11 @@ import { SoundButton } from "./sound-button"
 const WorldScene = dynamic(() => import("./island").then((m) => m.WorldScene), { ssr: false })
 const Minimap = dynamic(() => import("./island").then((m) => m.Minimap), { ssr: false })
 const LensButton = dynamic(() => import("./island").then((m) => m.LensButton), { ssr: false })
+const BoatPrompt = dynamic(() => import("./island").then((m) => m.BoatPrompt), { ssr: false })
+const DeckOverlay = dynamic(() => import("./island").then((m) => m.DeckOverlay), { ssr: false })
+const ChartOverlay = dynamic(() => import("./island").then((m) => m.ChartOverlay), { ssr: false })
+const GpsBar = dynamic(() => import("./island").then((m) => m.GpsBar), { ssr: false })
+const CloudWipe = dynamic(() => import("./island").then((m) => m.CloudWipe), { ssr: false })
 const DayClock = dynamic(() => import("./island").then((m) => m.DayClock), { ssr: false })
 const TouchControls = dynamic(() => import("./island").then((m) => m.TouchControls), { ssr: false })
 const Welcome = dynamic(() => import("./island").then((m) => m.Welcome), { ssr: false })
@@ -163,6 +168,10 @@ export function PlayPage() {
           {welcoming && snap.landed && <Welcome exit={exit} coarse={coarse} onDone={closeWelcome} />}
           <TouchControls surface={surface} stick={coarse && snap.landed && !reading} side={side} onFlip={flipStick} />
           {snap.landed && <DayClock touch={coarse} side={side} hidden={reading} raised={!!near} welcoming={welcoming} />}
+          {snap.landed && !open && <GpsBar tight className="absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+3.75rem)] left-3 z-[46] max-w-52 sm:left-6 sm:max-w-none" />}
+          <DeckOverlay />
+          <ChartOverlay />
+          <CloudWipe />
           {snap.landed && <Minimap places={places} onPick={pick} hidden={reading} />}
           {/* Under the button that moves the stick, beside the map. */}
           {snap.landed && (
@@ -192,6 +201,7 @@ export function PlayPage() {
                 </kbd>
               </button>
             )}
+            {!near && !open && !snap.part && <BoatPrompt className={coarse ? BESIDE_STICK[side] : ""} />}
             {!snap.part && <PlacesRail places={places} current={near?.id ?? null} onPick={pick} />}
           </main>
         </>
diff --git a/src/components/play/touch-controls.tsx b/src/components/play/touch-controls.tsx
index 8773e88..8d5e3b4 100644
--- a/src/components/play/touch-controls.tsx
+++ b/src/components/play/touch-controls.tsx
@@ -7,7 +7,7 @@ import { shotFor, turnView } from "@/lib/camera"
 import { readStick, STICK_RANGE } from "@/lib/joystick"
 import { otherSide, type StickSide } from "@/lib/stick-side"
 import { createTouchGestures, type Gesture } from "@/lib/touch-gestures"
-import { clampZoom } from "@/lib/walk"
+import { zoomBy } from "@/components/world/chart/chart-store"
 import { now, world } from "@/components/world/store"
 
 const KNOB = 48
@@ -54,7 +54,7 @@ export function TouchControls({
       }
       world.dragAt = now()
       if (g.kind === "look") world.view = turnView(world.view, g.dx, g.dy, shotFor(window.innerWidth, window.innerHeight))
-      else world.zoom = clampZoom(world.zoom * g.scale)
+      else zoomBy(g.scale)
     }
 
     const down = (e: PointerEvent) => {
diff --git a/src/components/world/character.tsx b/src/components/world/character.tsx
index 366d872..212be24 100644
--- a/src/components/world/character.tsx
+++ b/src/components/world/character.tsx
@@ -32,6 +32,10 @@ import { openDelay } from "@/lib/beats"
 import { beatEvent, groundUnder, say } from "@/lib/sound"
 import { againstCurrent, feetAt, SWIM_FROM, SWIM_RADIUS, waterPace, wetness } from "@/lib/water"
 import { footprints } from "./blockers"
+import { carried, carry } from "./boat/boat-layer"
+import { sea } from "./boat/sail-store"
+import { busy } from "./chart/chart-store"
+import { ride } from "./travel/paper-plane"
 import { arrive, askToJump, openIfDue, world, worldStore } from "./store"
 import { beachAt, biomeWeights, heightAt, PALETTE, SEA_LEVEL, type Pad } from "./terrain"
 import { Wake } from "./wake"
@@ -176,7 +180,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
 
     let moving = false
     let want = 0
-    if (s.landed && !worldStore.get().open) {
+    if (s.landed && !sea.aboard && !busy() && !worldStore.get().open) {
       // Keys win over the touch joystick; either one steers directly.
       const keys = inputVector(world.held)
       const useKeys = !!(keys[0] || keys[1])
@@ -197,7 +201,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
     // Speed eases up and down (spec 07): a quick start, a slightly quicker stop.
     world.speed = approachSpeed(world.speed, want, dt)
 
-    if (s.landed && !worldStore.get().open) {
+    if (s.landed && !sea.aboard && !busy() && !worldStore.get().open) {
       const solid = obstacles.concat(world.props)
       // Water slows them down, unless they are jumping over it.
       const pace = world.speed * (inAir ? 1 : waterPace(world.wet))
@@ -285,13 +289,15 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
     const bottom = heightAt(world.pos[0], world.pos[1], pads)
     const ground = feetAt(bottom, SEA_LEVEL)
     world.feet = ground
-    world.wet = wetness(bottom, SEA_LEVEL)
+    world.wet = carried() ? 0 : wetness(bottom, SEA_LEVEL)
     const inWater = world.wet > WADING && !inAir
     s.swim += ((world.wet > SWIM_FROM && !inAir ? 1 : 0) - s.swim) * damp(7, dt)
     s.waves += dt
     const float = s.swim * (0.1 + Math.sin(s.waves * 1.9) * 0.07)
     g.position.set(world.pos[0], ground + s.y + idle.hop * (1 - s.swim) + float, world.pos[1])
     g.rotation.y = world.heading
+    carry(g)
+    ride(g, pads)
     if (head.current) {
       head.current.rotation.y += (idle.look - head.current.rotation.y) * damp(6, dt)
       // Glance up at the card's landmark while waving.
@@ -338,7 +344,10 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
       const side = s.stepSide ? 0.18 : -0.18
       const x = world.pos[0] + Math.cos(world.heading) * side - Math.sin(world.heading) * 0.15
       const z = world.pos[1] - Math.sin(world.heading) * side - Math.cos(world.heading) * 0.15
-      if (inWater) {
+      if (carried()) {
+        // On the deck of the boat: a knock, and no dust.
+        say("step", "rock")
+      } else if (inWater) {
         puffAt(x, SEA_LEVEL, z, DUST.water, 0.7, Math.sin(world.heading) * 0.8, Math.cos(world.heading) * 0.8)
         // A stroke takes two kicks.
         if (s.swim < 0.5 || s.stepSide) say("step", "water")
@@ -367,6 +376,7 @@ export function Character({ places, pads, reduced }: { places: Place[]; pads: Pa
     }
 
     if (shadow.current) {
+      shadow.current.visible = !sea.aboard
       shadow.current.position.set(world.pos[0], ground + 0.03, world.pos[1])
       const k = 1 / (1 + s.y * 0.12)
       shadow.current.scale.setScalar(k)
diff --git a/src/components/world/island.tsx b/src/components/world/island.tsx
index 42cb6a3..afb5165 100644
--- a/src/components/world/island.tsx
+++ b/src/components/world/island.tsx
@@ -4,6 +4,7 @@ import { useLayoutEffect, useMemo } from "react"
 import { useFrame } from "@react-three/fiber"
 
 import { BIOMES, type Place } from "@/lib/world"
+import { AtEye } from "./boat/sea-eye"
 import { PALETTE } from "./palette"
 import { BeachBall } from "./parts/beach-ball"
 import { Clock } from "./parts/clock"
@@ -57,8 +58,12 @@ export function Island({ places, pads }: { places: Place[]; pads: Pad[] }) {
   return (
     <>
       <Sky />
-      <Clouds />
-      <FarIslands />
+      <AtEye>
+        <Clouds />
+      </AtEye>
+      <AtEye spread>
+        <FarIslands />
+      </AtEye>
       <Sea />
       <Surf pads={pads} />
       <Ground pads={pads} />
diff --git a/src/components/world/parts/sea.tsx b/src/components/world/parts/sea.tsx
index 90368c7..03699e6 100644
--- a/src/components/world/parts/sea.tsx
+++ b/src/components/world/parts/sea.tsx
@@ -4,11 +4,12 @@
 // which is idiomatic R3F, so the compiler purity rules are off for this file.
 /* eslint-disable react-hooks/immutability */
 
-import { useMemo } from "react"
+import { useMemo, useRef } from "react"
 import { useFrame } from "@react-three/fiber"
 import * as THREE from "three"
 
-import { ISLAND_RADIUS } from "@/lib/world"
+import { seaEye } from "../boat/sea-eye"
+import { COASTS, SHORES_GLSL, shoreUniforms } from "../boat/shores"
 import { SKY_GLOW, skyGlowUniforms, skyUniforms } from "../sky/live"
 import { SEA_LEVEL } from "../terrain"
 import { useGroundTap } from "./use-ground-tap"
@@ -26,22 +27,24 @@ const seaFragment = /* glsl */ `
   uniform vec3 uDeep;
   uniform vec3 uShallow;
   uniform vec3 uHorizon;
-  uniform float uIsland;
+  uniform vec3 uCoasts[${COASTS}];
+  uniform vec2 uEye;
+  uniform float uReach;
   uniform float uGlint;
   ${SKY_GLOW}
+  ${SHORES_GLSL}
   varying vec3 vWorld;
   void main() {
-    float r = length(vWorld.xz);
-    float shore = smoothstep(uIsland + 9.0, uIsland - 1.0, r);
+    float shore = shoreGlow(vWorld.xz);
     vec3 col = mix(uDeep, uShallow, shore);
     // Soft moving caustic sparkles.
     vec2 p = vWorld.xz * 0.35;
     float w = sin(p.x * 1.7 + uTime * 0.9) * sin(p.y * 1.9 - uTime * 0.7) + sin((p.x + p.y) * 2.3 + uTime * 1.3) * 0.5;
     col += smoothstep(1.05, 1.4, w) * uGlint * (0.4 + shore);
     // Fade into the sky at the horizon.
-    float far = smoothstep(40.0, 190.0, r);
+    float far = smoothstep(40.0, 190.0, distance(vWorld.xz, uEye) / uReach);
     // Most of the water on screen is near, and has no use for the sums below.
-    if (far > 0.0) col = mix(col, skyGlow(uHorizon, normalize(vec3(vWorld.x, 0.0, vWorld.z))), far);
+    if (far > 0.0) col = mix(col, skyGlow(uHorizon, normalize(vec3(vWorld.x - uEye.x, 0.0, vWorld.z - uEye.y))), far);
     gl_FragColor = vec4(col, 1.0);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
@@ -61,18 +64,23 @@ export function Sea() {
           uHorizon: skyUniforms.horizon,
           uGlint: skyUniforms.glint,
           ...skyGlowUniforms,
-          uIsland: { value: ISLAND_RADIUS },
+          ...shoreUniforms,
+          ...seaEye,
         },
       }),
     []
   )
+  const mesh = useRef<THREE.Mesh>(null)
   useFrame((_, dt) => {
     sea.uniforms.uTime.value += dt
+    const { uEye, uReach } = seaEye
+    mesh.current?.position.set(uEye.value.x, SEA_LEVEL, uEye.value.y)
+    mesh.current?.scale.setScalar(uReach.value)
   })
   const tap = useGroundTap()
 
   return (
-    <mesh rotation-x={-Math.PI / 2} position-y={SEA_LEVEL} material={sea} {...tap}>
+    <mesh ref={mesh} rotation-x={-Math.PI / 2} position-y={SEA_LEVEL} material={sea} {...tap}>
       <circleGeometry args={[260, 96]} />
     </mesh>
   )
diff --git a/src/components/world/parts/sky.tsx b/src/components/world/parts/sky.tsx
index a79bd39..3de64d4 100644
--- a/src/components/world/parts/sky.tsx
+++ b/src/components/world/parts/sky.tsx
@@ -8,6 +8,7 @@ import { useEffect, useMemo, useRef } from "react"
 import { useFrame, useThree } from "@react-three/fiber"
 import * as THREE from "three"
 
+import { AtEye } from "../boat/sea-eye"
 import { catchUp, nearestTurn, timeOfDay } from "@/lib/time-of-day"
 import { rng } from "../terrain"
 import { wind } from "../wind"
@@ -64,8 +65,10 @@ export function Sky() {
       <hemisphereLight ref={hemi} />
       {/* From behind the island: lifts edges off the background, like studio lighting. */}
       <directionalLight ref={rim} position={[-18, 14, -26]} />
-      <Dome />
-      <Stars points={stars} />
+      <AtEye>
+        <Dome />
+        <Stars points={stars} />
+      </AtEye>
     </>
   )
 }
diff --git a/src/components/world/world-scene.tsx b/src/components/world/world-scene.tsx
index f7129b2..e8ace22 100644
--- a/src/components/world/world-scene.tsx
+++ b/src/components/world/world-scene.tsx
@@ -10,7 +10,10 @@ import { declutter, type LabelBox } from "@/lib/declutter"
 import { clampZoom, damp, dist, type Vec2 } from "@/lib/walk"
 import type { Place } from "@/lib/world"
 import { CLOCK, LABEL_HEIGHT, landmarkBlockers } from "./blockers"
+import { atSea, BoatLayer } from "./boat/boat-layer"
+import { zoomBy } from "./chart/chart-store"
 import { Character } from "./character"
+import { FlightCamera, PaperPlane } from "./travel/paper-plane"
 import { Island } from "./island"
 import { labelEls } from "./labels"
 import { LensBoundary } from "./lens/lens-boundary"
@@ -102,8 +105,11 @@ function World({ places, touch }: { places: Place[]; touch: boolean }) {
       </Environment>
 
       <Island places={places} pads={pads} />
+      <PaperPlane pads={pads} />
+      <BoatLayer places={places} pads={pads} />
       <Character places={places} pads={pads} reduced={false} />
       <CameraRig places={places} />
+      <FlightCamera />
       <WheelZoom />
       <LabelProjector places={places} pads={pads} />
     </>
@@ -208,6 +214,8 @@ function CameraRig({ places }: { places: Place[] }) {
       blockers: world.tall.length ? landmarks.concat(world.tall) : landmarks,
       base: world.base,
     })
+    // The zoom and framing above keep easing, so the land camera is ready when you step ashore.
+    if (atSea()) return
     if (cam.fov !== pose.fov) {
       cam.fov = pose.fov
       cam.updateProjectionMatrix()
@@ -228,7 +236,7 @@ function WheelZoom() {
   useEffect(() => {
     const wheel = (e: WheelEvent) => {
       e.preventDefault()
-      world.zoom = clampZoom(world.zoom * Math.exp(e.deltaY * WHEEL_ZOOM))
+      zoomBy(Math.exp(e.deltaY * WHEEL_ZOOM))
     }
     el.addEventListener("wheel", wheel, { passive: false })
     return () => el.removeEventListener("wheel", wheel)
```

To try it without shipping anything: copy the repo to a folder outside it, apply the lines there, then `npm run build && npm run start` and open `/play`. That is the test page this piece was built on.

## Proven

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass on this branch. `npm run unused` reports the boat's files until they are joined, because nothing uses them yet.
- On the joined copy, in Chromium with real touch events (390 x 844) and real arrow keys: get in, sail, look round with the second finger while the first steers, open a card from the rail at sea, come back, step ashore.
- The map stage by real pinches, taps, wheel and keys: open, close, fly to an island, set a course, home.
- The deck by real touch and by keys and mouse: anchor, walk, open the map at the table, land a fish, play and stop the music, sit and get up, turn the spyglass, set a course through it, paint a part by tapping it, cut a sail by drawing it, and fly home from the deck.
- The site's own browser tests on the joined copy, android and desktop: 305 passed, 33 skipped, none failed. The iPhone project was not run here (no WebKit).
- Looked at on 390 x 844, 844 x 390 and 1440 x 900.

| `npm run budget`, production build | Limit | Main at `f1e22e2`, before the open sea | Joined, at `3842abf` |
| --- | --- | --- | --- |
| Script for `/play`, KB | 560 | 515.2 | 546.5 |
| Draw calls at the landing spot | 201 | 187 | 191 |
| Triangles at the landing spot | 331,000 | 296,256 | 303,630 |

At sea with the island in view, counted on Dec 22 with a different script: 50 draw calls, 155,000 triangles.

## Not done, or not known

- **No real phone has run it.** There is no graphics card here. The sea near the boat is drawn twice (the flat sea, then the swell over it), which is the first thing to look at if a phone struggles.
- **Feel.** The numbers most likely to want a touch after Cameron tries it: `TOP_SPEED`, `TURN_MAX` and `RATE` in `boat.ts`, `SEA_PITCH` in `sea-camera.ts`, and the sizes in `WAVES` in `sea.ts`.
- **The corner map** still shows only the home island. With the chart in, it could open it.
- **The hint** says "Move with the stick", which is true at sea too. Nothing says that a boat exists until you walk near it. A dock or a sign belongs to the islands' design.
- **Real islands:** each replaces its cut-out in `isles-layer.tsx` and its outline in `isles.ts`. Only the first coast can be stepped onto (`landable` in `sail-store.ts`) until another has ground to walk on.
- **The sea's shader is written twice.** The swell repeats the base colours of `parts/sea.tsx`, whose shader isn't exported, and reads the same sky uniforms, so it follows the clock. When joining, move that text to one shared constant.
- **The open home island:** its shore must have one distance per direction from its middle, as today's has. A cove that curls back on itself needs `Coast` to hold an outline instead. `coastOf(0, -58, …)` and a new `MOORING_ANGLE` are the only changes the boat and the routes need; the tests already sail round its shape.
- **Sound:** no hooks yet. `sea.boat.speed` and `sea.aboard` are enough to drive water and wind.
- **WORLD.md** has no words for this yet. Suggested: `(place boat :moored coast)`, `(sea swell :shelter beaches :paper-layers 2)`, `(camera sea :attached :level :behind-bow)`.
