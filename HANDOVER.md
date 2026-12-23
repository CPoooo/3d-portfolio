# Handover: piece 20, a sky that follows the visitor's clock

Branch `build/sky-time`, for after Version 1. New files only, nothing uses them yet. **Delete this file before you merge.**

**Outcome:** a visitor in the evening lands on the island at sunset, and at night under a moon and stars. From eight to five it looks exactly as it does today.

## What is here

| File | Holds |
| --- | --- |
| `src/lib/sky-time.ts` | Pure: the hour on the visitor's device, the four phases and the blends between them, colour mixing, contrast, and the small head script that marks `<html data-sky>` before anything paints |
| `src/components/world/sky/looks.ts` | The colours and lights of each phase, and `lookAt(hour)` for any hour. The day is built from `PALETTE` and `LIGHT`, so it can't drift from them. The other three phases are new colours, kept here because this branch may not edit `palette.ts`. Move them there when you join if you want one home for them |
| `src/components/world/sky/live.ts` | One shared copy of the current colours, like `wind.ts`. The sea, the clouds and the sun read it |
| `src/components/world/sky/local-sky.tsx` | `<LocalSky />`: the dome with sun and moon, the stars, the haze, the sky light and the rim light. It reads the clock every 20 seconds, and when the tab comes back |
| `src/components/world/sky/still-sky.ts` | The same four phases as a picture in CSS, for the loading screen and for reduced motion or no 3D. Nothing in it moves |

Hours on the visitor's own clock: night until 4:45, dawn 6:15 to 6:45, day 8:00 to 17:00, dusk 18:15 to 19:00, night from 20:15. In between, it blends. No location is asked for, so the hours are the same everywhere and in every season.

## How to join it

The diff at the end is the whole join. It was applied to main at `723c820`, built and tested. To apply it:

```sh
sed -n '/^```diff$/,/^```$/p' HANDOVER.md | sed '1d;$d' > /tmp/join.diff && git apply --3way /tmp/join.diff
```

If the island has been split into parts by then (spec 26), the same seven edits by hand:

1. **World:** `<LocalSky />` replaces `<fog>`, `<hemisphereLight>`, the rim `<directionalLight>` and `<Sky />`. Delete `Sky`.
2. **`Sun`:** take colour, intensity and offset from `skyLights.key` in its `useFrame`, not from `LIGHT`.
3. **`Sea`:** use the shared uniforms, and fade into `skyGlow(uHorizon, …)` instead of plain `uHorizon`. Without that, a hard line shows where the sea meets a sunset.
4. **Surf and `Clouds`:** use the shared uniforms. They are unlit, so they would glow white at night.
5. **`layout.tsx`:** `skyScript()` in the head, next to `arrivalScript()`.
6. **`play-page.tsx` and `arrival.tsx`:** `still-sky` replaces `world-sky`. Words that sit straight on the sky use `text-(--sky-ink)` and `text-(--sky-ink-soft)`.
7. **`globals.css`:** drop `.world-sky`, and add the three `html[data-arriving][data-sky=…]` colours.

The diff also adds `tests/e2e/sky.spec.ts` and `tests/unit/sky-join.test.ts`. Then add the `RULES.md` row, the `WORLD.md` forms (`(sky :by visitor-clock)`, `(light :moon)`), and take the line out of `BACKLOG.md`.

**Every picture and pixel test must now fix the clock.** Otherwise `npm run look` compares noon with midnight. In Playwright: `page.clock.setFixedTime(...)` with a `timezoneId`.

## Proven

- Unit, 34 tests: eight to five equals `PALETTE` and `LIGHT` at every minute. No colour, light or shadow jumps from one minute to the next. The head script agrees with `phaseAt` at all 1,440 minutes. A broken clock gives the day.
- Readable text: 4.5:1 or better for the white pills over anything, even pure black, and for both inks on every colour in all four still pictures. The still night's stars are left out of that: they are specks in the top 200 px, and on a short sideways phone a few can sit behind words.
- On the joined trial: at 13:00 the picture matches main (median and 90th percentile pixel difference are 0; the 2.7% that differs is moving water and wind).
- Same draw calls as main by day and by night. Three lights as before, the same one casting shadows. Opening a card at night doesn't change the light: drei's `Environment` puts the reflections back to full strength on each re-render, so `LocalSky` sets them every frame.
- Lint, types and the full unit suite pass. The full browser suite passes on the Android and desktop settings with the sky joined: 76 passed, 18 skipped by their own rules.
- One arrival test, "the arrival screen shows at once", sometimes times out on this slow machine. It isn't the sky: run 30 times each, it failed twice on plain main and three times on the trial.

## Know before you merge

- It adds about 4 KB (gzipped) of script. `/play` was at 559 of its 560 KB, so it needs the room that specs 31 and 20 make.
- The line under the name in the no-3D view gets slightly darker by day (0.40 to 0.30 lightness), because 0.40 falls short of 4.5:1 near the top of that picture.
- Not checked: a real phone, and Safari. The night look on a dim phone outdoors is worth a glance.
- At night the dark "Website mode" button is close to the colour of the sky. Its text reads well (white on dark), but a thin light ring would help it stand out.
- The windows and the lighthouse don't light up at night by themselves. That is an idea for the backlog, not part of this piece.

## The join

```diff
diff --git a/src/app/globals.css b/src/app/globals.css
index 5ff71af..e1880c9 100644
--- a/src/app/globals.css
+++ b/src/app/globals.css
@@ -226,11 +226,6 @@ html.lenis body {
 }
 
 /* The world (/play) */
-.world-sky {
-  background:
-    radial-gradient(60% 40% at 70% 12%, oklch(0.99 0.03 95 / 0.9), transparent 70%),
-    linear-gradient(180deg, oklch(0.68 0.14 245) 0%, oklch(0.8 0.09 230) 48%, oklch(0.93 0.04 210) 72%, oklch(0.72 0.12 225) 100%);
-}
 .no-scrollbar {
   scrollbar-width: none;
 }
@@ -262,6 +257,16 @@ html.lenis body {
 html[data-arriving] {
   background: oklch(0.8 0.09 230);
 }
+/* The same moment later in the day: the middle of each still sky (sky/still-sky.ts). */
+html[data-arriving][data-sky="dawn"] {
+  background: oklch(0.83 0.08 350);
+}
+html[data-arriving][data-sky="dusk"] {
+  background: oklch(0.36 0.13 320);
+}
+html[data-arriving][data-sky="night"] {
+  background: oklch(0.25 0.08 266);
+}
 html[data-arriving] body {
   visibility: hidden;
 }
diff --git a/src/app/layout.tsx b/src/app/layout.tsx
index 9d84518..cf10213 100644
--- a/src/app/layout.tsx
+++ b/src/app/layout.tsx
@@ -9,6 +9,7 @@ import { SceneDirector } from "@/components/three/scene-director"
 import { site } from "@/content/site"
 import { arrivalScript } from "@/lib/arrival"
 import { socialLinks } from "@/lib/links"
+import { skyScript } from "@/lib/sky-time"
 import "./globals.css"
 
 const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
@@ -63,6 +64,8 @@ export default function RootLayout({ children }: LayoutProps<"/">) {
       <head>
         {/* Spec 11: send a first-time player from "/" to the world before anything paints. */}
         <script dangerouslySetInnerHTML={{ __html: arrivalScript() }} />
+        {/* The visitor's part of the day, so a loading screen at night never starts as a white flash. */}
+        <script dangerouslySetInnerHTML={{ __html: skyScript() }} />
       </head>
       <body id="top" className="grain min-h-svh">
         <script
diff --git a/src/components/play/arrival.tsx b/src/components/play/arrival.tsx
index da410ef..b57728f 100644
--- a/src/components/play/arrival.tsx
+++ b/src/components/play/arrival.tsx
@@ -48,15 +48,15 @@ export function Arrival({ stage }: { stage: ArrivalStage }) {
       role="status"
       aria-live="polite"
       aria-busy={!ready}
-      className={`world-sky absolute inset-0 z-[60] flex flex-col items-center justify-center gap-8 px-5 pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-opacity duration-500 ${ready ? "pointer-events-none opacity-0" : "opacity-100"}`}
+      className={`still-sky absolute inset-0 z-[60] flex flex-col items-center justify-center gap-8 px-5 pt-[env(safe-area-inset-top)] pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-opacity duration-500 ${ready ? "pointer-events-none opacity-0" : "opacity-100"}`}
     >
       <div className="flex flex-col items-center gap-5">
         <Explorer />
-        <p className="text-center text-sm font-semibold tracking-wide text-[oklch(0.32_0.05_250)] uppercase">
+        <p className="text-center text-sm font-semibold tracking-wide text-(--sky-ink-soft) uppercase">
           {site.name} · {site.role}
         </p>
         {/* All lines are in the HTML; CSS takes turns showing them. Screen readers get the first. */}
-        <div className="relative h-14 w-[min(22rem,100%)] text-center text-lg leading-snug font-semibold text-balance text-[oklch(0.22_0.04_255)]">
+        <div className="relative h-14 w-[min(22rem,100%)] text-center text-lg leading-snug font-semibold text-balance text-(--sky-ink)">
           {LINES.map((line, i) => (
             <p
               key={line}
diff --git a/src/components/play/play-page.tsx b/src/components/play/play-page.tsx
index 4246069..be17e12 100644
--- a/src/components/play/play-page.tsx
+++ b/src/components/play/play-page.tsx
@@ -11,6 +11,7 @@ import { otherSide, readStickSide, storeStickSide, type StickSide } from "@/lib/
 import { approachPoint } from "@/lib/walk"
 import { buildPlaces, placeName, type Place } from "@/lib/world"
 import { WorldLabels } from "@/components/world/labels"
+import { stillSkyCss } from "@/components/world/sky/still-sky"
 import { arrive, walkTo, world, worldStore } from "@/components/world/store"
 import { Arrival } from "./arrival"
 import { Minimap } from "./minimap"
@@ -22,6 +23,7 @@ import { TouchControls } from "./touch-controls"
 const WorldScene = dynamic(() => import("@/components/world/world-scene"), { ssr: false })
 
 const places = buildPlaces()
+const STILL_SKY = stillSkyCss()
 
 /** On narrow phones the Open button shares its row with the joystick, so it keeps to the other side and wraps. */
 const BESIDE_STICK: Record<StickSide, string> = {
@@ -94,8 +96,9 @@ export function PlayPage() {
 
   return (
     <div className="world-page relative h-dvh overflow-hidden text-[oklch(0.25_0.04_250)]">
+      <style>{STILL_SKY}</style>
       {/* Sky backdrop: the loading state, and the whole view when the 3D world can't run. */}
-      <div aria-hidden className="world-sky pointer-events-none absolute inset-0" />
+      <div aria-hidden className="still-sky pointer-events-none absolute inset-0" />
 
       {live && (
         <SceneBoundary onError={() => setSceneFailed(true)}>
@@ -194,8 +197,8 @@ function StillWorld({ onPick, ready }: { onPick: (p: Place) => void; ready: bool
       id="main"
       className="relative z-10 mx-auto flex h-dvh max-w-xl flex-col justify-end overflow-y-auto px-4 pt-24 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
     >
-      <h1 className="text-[clamp(2rem,8vw,3rem)] leading-tight font-semibold tracking-[-0.04em] text-balance">{site.name}</h1>
-      <p className="mt-1 text-lg text-[oklch(0.4_0.04_250)]">{site.role}</p>
+      <h1 className="text-[clamp(2rem,8vw,3rem)] leading-tight font-semibold tracking-[-0.04em] text-balance text-(--sky-ink)">{site.name}</h1>
+      <p className="mt-1 text-lg text-(--sky-ink-soft)">{site.role}</p>
       <div className={`mt-6 transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}>
         <PlacesRail places={places} current={null} onPick={onPick} layout="grid" />
       </div>
diff --git a/src/components/world/scenery.tsx b/src/components/world/scenery.tsx
index 066370d..055b906 100644
--- a/src/components/world/scenery.tsx
+++ b/src/components/world/scenery.tsx
@@ -11,7 +11,8 @@ import * as THREE from "three"
 import { approachPoint, clampToIsland, FOOTPRINT, type Vec2 } from "@/lib/walk"
 import { ISLAND_RADIUS, WALK_RADIUS, type Place } from "@/lib/world"
 import { tapAllowed, walkToPoint, world } from "./store"
-import { FINISH, LIGHT } from "./palette"
+import { FINISH } from "./palette"
+import { SKY_GLOW, skyGlowUniforms, skyUniforms } from "./sky/live"
 import { beachAt, biomeWeights, heightAt, PALETTE, rng, SEA_LEVEL, shoreRadius, type Pad } from "./terrain"
 import { blobTexture, breathe, sway, wind } from "./wind"
 
@@ -125,6 +126,8 @@ const seaFragment = /* glsl */ `
   uniform vec3 uShallow;
   uniform vec3 uHorizon;
   uniform float uIsland;
+  uniform float uGlint;
+  ${SKY_GLOW}
   varying vec3 vWorld;
   void main() {
     float r = length(vWorld.xz);
@@ -133,10 +136,10 @@ const seaFragment = /* glsl */ `
     // Soft moving caustic sparkles.
     vec2 p = vWorld.xz * 0.35;
     float w = sin(p.x * 1.7 + uTime * 0.9) * sin(p.y * 1.9 - uTime * 0.7) + sin((p.x + p.y) * 2.3 + uTime * 1.3) * 0.5;
-    col += smoothstep(1.05, 1.4, w) * 0.22 * (0.4 + shore);
+    col += smoothstep(1.05, 1.4, w) * uGlint * (0.4 + shore);
     // Fade into the sky at the horizon.
     float far = smoothstep(40.0, 190.0, r);
-    col = mix(col, uHorizon, far);
+    col = mix(col, skyGlow(uHorizon, normalize(vWorld * vec3(1.0, 0.0, 1.0))), far);
     gl_FragColor = vec4(col, 1.0);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
@@ -145,6 +148,7 @@ const seaFragment = /* glsl */ `
 
 const foamFragment = /* glsl */ `
   uniform float uTime;
+  uniform vec3 uFoam;
   varying vec2 vUv;
   void main() {
     // vUv.y runs across the surf band: 0 a little up the beach, ~0.21 the waterline, 1 out at sea.
@@ -158,7 +162,7 @@ const foamFragment = /* glsl */ `
     float roll = smoothstep(0.0, 0.18, band) * (1.0 - smoothstep(0.26, 0.5, band));
     roll *= smoothstep(lap, lap + 0.15, t) * (1.0 - smoothstep(0.55, 1.0, t)) * 0.6;
     float a = max(lip, roll);
-    gl_FragColor = vec4(vec3(1.0), a * 0.92);
+    gl_FragColor = vec4(uFoam, a * 0.92);
     #include <colorspace_fragment>
   }
 `
@@ -171,9 +175,11 @@ export function Sea({ pads }: { pads: Pad[] }) {
         fragmentShader: seaFragment,
         uniforms: {
           uTime: { value: 0 },
-          uDeep: { value: new THREE.Color(PALETTE.seaDeep) },
-          uShallow: { value: new THREE.Color(PALETTE.seaShallow) },
-          uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
+          uDeep: skyUniforms.seaDeep,
+          uShallow: skyUniforms.seaShallow,
+          uHorizon: skyUniforms.horizon,
+          uGlint: skyUniforms.glint,
+          ...skyGlowUniforms,
           uIsland: { value: ISLAND_RADIUS },
         },
       }),
@@ -213,7 +219,7 @@ export function Sea({ pads }: { pads: Pad[] }) {
     const m = new THREE.ShaderMaterial({
       vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
       fragmentShader: foamFragment,
-      uniforms: { uTime: { value: 0 } },
+      uniforms: { uTime: { value: 0 }, uFoam: skyUniforms.foam },
       transparent: true,
       depthWrite: false,
       side: THREE.DoubleSide,
@@ -240,46 +246,6 @@ export function Sea({ pads }: { pads: Pad[] }) {
 
 /* ---------------------------------------------------------------- sky */
 
-export function Sky() {
-  const material = useMemo(
-    () =>
-      new THREE.ShaderMaterial({
-        side: THREE.BackSide,
-        depthWrite: false,
-        uniforms: {
-          uTop: { value: new THREE.Color(PALETTE.skyTop) },
-          uMid: { value: new THREE.Color(PALETTE.skyMid) },
-          uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
-          uDisc: { value: new THREE.Color(PALETTE.sunDisc) },
-          uSun: { value: new THREE.Vector3(...LIGHT.sunOffset).normalize() },
-        },
-        vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
-        fragmentShader: /* glsl */ `
-          uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uDisc; uniform vec3 uSun; varying vec3 vDir;
-          void main(){
-            vec3 d = normalize(vDir);
-            float h = clamp(d.y, 0.0, 1.0);
-            vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
-            col = mix(col, uTop, smoothstep(0.18, 0.75, h));
-            float s = max(dot(d, uSun), 0.0);
-            // A clean round sun with a soft rim, a warm halo and a wide glow.
-            float disc = smoothstep(0.9988, 0.9993, s);
-            col = mix(col, uDisc * 1.25, disc);
-            col += vec3(1.0, 0.9, 0.7) * (pow(s, 90.0) * 0.45 + pow(s, 10.0) * 0.16);
-            gl_FragColor = vec4(col, 1.0);
-            #include <tonemapping_fragment>
-            #include <colorspace_fragment>
-          }`,
-      }),
-    []
-  )
-  return (
-    <mesh material={material} renderOrder={-1}>
-      <sphereGeometry args={[400, 32, 16]} />
-    </mesh>
-  )
-}
-
 export function Clouds() {
   const group = useRef<THREE.Group>(null)
   const puffs = useMemo(() => {
@@ -317,7 +283,7 @@ export function Clouds() {
     () =>
       new THREE.ShaderMaterial({
         fog: false,
-        uniforms: { uTop: { value: new THREE.Color(PALETTE.cloud) }, uBottom: { value: new THREE.Color(PALETTE.cloudShade) } },
+        uniforms: { uTop: skyUniforms.cloudTop, uBottom: skyUniforms.cloudBelly, uLit: skyUniforms.cloudSun, uSun: skyUniforms.sun },
         vertexShader: /* glsl */ `
           varying float vUp; varying vec3 vN;
           void main(){
@@ -326,12 +292,12 @@ export function Clouds() {
             gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
           }`,
         fragmentShader: /* glsl */ `
-          uniform vec3 uTop; uniform vec3 uBottom; varying float vUp; varying vec3 vN;
+          uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSun; uniform float uLit; varying float vUp; varying vec3 vN;
           void main(){
             // Bright tops, a cool shaded belly, a hint of sun on the sunny side.
             float t = smoothstep(-0.6, 0.7, vUp);
             vec3 col = mix(uBottom, uTop, t);
-            col += vec3(1.0, 0.95, 0.85) * max(dot(vN, normalize(vec3(${LIGHT.sunOffset.join(".0, ")}.0))), 0.0) * 0.08;
+            col += vec3(1.0, 0.95, 0.85) * max(dot(vN, uSun), 0.0) * uLit;
             gl_FragColor = vec4(col, 1.0);
             #include <colorspace_fragment>
           }`,
diff --git a/src/components/world/world-scene.tsx b/src/components/world/world-scene.tsx
index 0bb829c..2de3c31 100644
--- a/src/components/world/world-scene.tsx
+++ b/src/components/world/world-scene.tsx
@@ -14,7 +14,9 @@ import { Character } from "./character"
 import { LABEL_HEIGHT, Places, Signpost } from "./landmarks"
 import { labelEls } from "./labels"
 import { heightAt as groundAt } from "./terrain"
-import { Clouds, FarIslands, Island, padsFor, Scatter, Sea, Sky } from "./scenery"
+import { Clouds, FarIslands, Island, padsFor, Scatter, Sea } from "./scenery"
+import { skyLights } from "./sky/live"
+import { LocalSky } from "./sky/local-sky"
 import { world, worldStore } from "./store"
 import { PALETTE } from "./terrain"
 import { LIGHT } from "./palette"
@@ -62,11 +64,8 @@ function World({ places, touch }: { places: Place[]; touch: boolean }) {
   )
   return (
     <>
-      <fog attach="fog" args={[PALETTE.skyHorizon, 70, 240]} />
-      <hemisphereLight args={[LIGHT.skyColor, LIGHT.groundColor, LIGHT.hemiIntensity]} />
+      <LocalSky />
       <Sun touch={touch} />
-      {/* Cool rim from behind the island: lifts edges off the background, like studio lighting. */}
-      <directionalLight color={LIGHT.rimColor} intensity={LIGHT.rimIntensity} position={[-18, 14, -26]} />
       <Environment resolution={64} frames={1}>
         <Lightformer form="rect" intensity={1.6} position={[0, 6, -10]} scale={[14, 6, 1]} color="#ffffff" />
         <Lightformer form="rect" intensity={0.9} position={[-10, 3, 4]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} color="#bfe4ff" />
@@ -74,7 +73,6 @@ function World({ places, touch }: { places: Place[]; touch: boolean }) {
         <Lightformer form="ring" intensity={1.2} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={6} color="#ffffff" />
       </Environment>
 
-      <Sky />
       <Clouds />
       <FarIslands />
       <Sea pads={pads} />
@@ -90,7 +88,7 @@ function World({ places, touch }: { places: Place[]; touch: boolean }) {
   )
 }
 
-/** Warm key light that follows the character so its shadow map stays sharp where it matters. */
+/** The key light, sun or moon (sky/live.ts). It follows the character so its shadow map stays sharp where it matters. */
 function Sun({ touch }: { touch: boolean }) {
   const light = useRef<THREE.DirectionalLight>(null)
   const target = useMemo(() => new THREE.Object3D(), [])
@@ -103,7 +101,10 @@ function Sun({ touch }: { touch: boolean }) {
     const l = light.current
     if (!l) return
     const [x, z] = world.pos
-    l.position.set(x + LIGHT.sunOffset[0], LIGHT.sunOffset[1], z + LIGHT.sunOffset[2])
+    const { color, intensity, offset } = skyLights.key
+    l.color.copy(color)
+    l.intensity = intensity
+    l.position.set(x + offset.x, offset.y, z + offset.z)
     target.position.set(x, 0, z)
     l.target = target
   })
@@ -111,8 +112,6 @@ function Sun({ touch }: { touch: boolean }) {
   return (
     <directionalLight
       ref={light}
-      color={LIGHT.sunColor}
-      intensity={LIGHT.sunIntensity}
       castShadow
       shadow-mapSize={[size, size]}
       shadow-bias={-0.0004}
diff --git a/tests/e2e/sky.spec.ts b/tests/e2e/sky.spec.ts
new file mode 100644
index 0000000..b21efb4
--- /dev/null
+++ b/tests/e2e/sky.spec.ts
@@ -0,0 +1,33 @@
+import { expect, test } from "@playwright/test"
+
+/** The visitor's clock, somewhere that isn't this machine's time zone. Only the date is set: timers keep running. */
+test.use({ timezoneId: "Asia/Tokyo" })
+const at = (hour: string) => new Date(`2026-06-15T${hour}:00+09:00`)
+
+for (const [hour, phase] of [["06:30", "dawn"], ["12:00", null], ["18:30", "dusk"], ["23:00", "night"]] as const) {
+  test(`at ${hour} on the visitor's clock the still sky is ${phase ?? "the day"}`, async ({ page }) => {
+    await page.clock.setFixedTime(at(hour))
+    await page.emulateMedia({ reducedMotion: "reduce" })
+    await page.goto("/play")
+    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
+    expect(await page.locator("html").getAttribute("data-sky")).toBe(phase)
+    // The words take the picture's own ink: pale on the dark skies, dark on the bright ones.
+    const lightness = await page.getByRole("heading", { level: 1 }).evaluate((el) => Number(getComputedStyle(el).color.match(/[\d.]+/)![0]))
+    expect(lightness > 0.5).toBe(phase === "dusk" || phase === "night")
+    // Still means still.
+    expect(await page.locator(".still-sky").first().evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
+  })
+}
+
+test("the world never asks where the visitor is", async ({ page }) => {
+  await page.addInitScript(() => {
+    const w = window as unknown as { asked: number }
+    w.asked = 0
+    navigator.geolocation.getCurrentPosition = () => void w.asked++
+    navigator.geolocation.watchPosition = () => ++w.asked
+  })
+  await page.clock.setFixedTime(at("23:00"))
+  await page.goto("/play")
+  await expect(page.locator("canvas")).toBeVisible({ timeout: 15_000 })
+  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0)
+})
diff --git a/tests/unit/sky-join.test.ts b/tests/unit/sky-join.test.ts
new file mode 100644
index 0000000..5753f4b
--- /dev/null
+++ b/tests/unit/sky-join.test.ts
@@ -0,0 +1,12 @@
+import { readFileSync } from "node:fs"
+import { expect, it } from "vitest"
+
+import { STILLS } from "@/components/world/sky/still-sky"
+
+it("the flash of colour on the way to the world matches the middle of each still sky", () => {
+  const css = readFileSync("src/app/globals.css", "utf8")
+  for (const phase of ["dawn", "dusk", "night"] as const) {
+    const [l, c, h] = STILLS[phase].stops[1][0]
+    expect(css).toContain(`html[data-arriving][data-sky="${phase}"] {\n  background: oklch(${l} ${c} ${h});`)
+  }
+})
```
