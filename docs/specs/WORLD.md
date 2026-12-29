# WORLD.md · the world's growing language

> "I also want a dedicated markdown file that is specifically like Lisp in charge of making the language bigger every day. Make itself more creative every day. The specs for the 3-D world should get more creative and more polished every day, but also removing what's not necessary." (Cameron, Dec 22, 2026)

This file is the world's design language. Like Lisp, it starts with a few small primitives and grows by naming new forms built from old ones. Specs and code are written in these words, so a later session can say `(place house :breathe :door-swing)` and everyone knows what that means.

**How it grows.** A build session records the forms it added, changed or removed. A director session tends the language itself: it adds a form, polishes one, and cuts one into the Graveyard with a line on why (`docs/roles/director.md`).

Then keep `MASTER.md` and the sub-specs in step. Status tags: `live` (shipped and on screen), `built` (finished on a branch, waiting to join), `spec` (written, not built), `idea` (worth trying). Whoever joins a piece turns its `built` into `live`.

---

## 1 · Primitives

The atoms. Everything else is made of these.

```lisp
(shape  :capsule :sphere :rounded-box :cylinder :cone :ring)   ; live. Toy-like, no hard edges unless a rock wants them
(paint  :plastic :matte :glass :glow)                          ; live. plastic = clearcoat 0.6, roughness 0.42
(light  :sun :sky :rim :environment)                           ; live. warm sun front-right, cool hemisphere, cool rim from behind
(motion :bob :sway :breathe :spin :flutter :squash :drift)     ; live. every motion is a sine with a phase, or a damped spring
(wind   :clock :gust)                                          ; live. one clock for the whole island: a gust rolls across, not a hundred sines
(shade  :blob)                                                 ; live. soft contact shadow under anything that stands on the ground
(ground :height :biome-weight :pad)                            ; live. terrain.ts
(day    :turn 0..1 :noon 0 :sunset 0.25 :midnight 0.5 :sunrise 0.75)   ; live. time-of-day.ts: the one time of day. Sky, light, sea, lamps and both clocks read it
(text   :label :card :prompt :hint)                            ; live. always DOM, never canvas-only
```

## 2 · Palette

```lisp
(palette
  :sky-top "#2f8ff0" :sky-mid "#79c3fb" :sky-horizon "#d8f2ff" :sun-disc "#fff6dc"
  :sea-deep "#1683d8" :sea-shallow "#3fd6e3" :foam "#ffffff"
  :grass "#76cf45" :grass-light "#a8e766" :grass-deep "#4fae3a"
  :mesa "#e2703d" :mesa-light "#f4ad73" :mesa-dark "#b44c2b" :mesa-cap "#f6c48f"
  :sand "#f8e4ab" :wet-sand "#dcb878" :path "#f3e3bb"
  :suit "#f5f6f8" :visor "#1b2a44" :accent "#ff8a3d"
  :shade "#1f3350")                                            ; live. source: src/components/world/palette.ts

(finish :plastic :gloss :matte :ground :foliage :rock)         ; live. palette.ts FINISH: every material picks one
(grade  :neutral)                                              ; live. neutral tone mapping, so toy colours stay saturated
```

Rule: `(palette)` is noon. The other hours are tuned against it in `sky/looks.ts`, and night is moonlit, never dark: every place still has to be found.

Rule: shadows are a cool blue-grey (`:shade`), never black.

Rule: a place's own colour comes from its `accent` in `src/content`. The world never invents brand colours.

## 3 · Biomes

```lisp
(biome meadow   :ground grass  :props (tree-round flower tuft rock) :hills gentle)        ; live
(biome mesa     :ground mesa   :props (cactus-small rock-red mesa-column) :dunes ripple)  ; live. the "dropped on Mars" corner
(prop mesa-column :strata 6 :cap pale :outline wobble)                                     ; live. layered rock bands baked into the mesh
(prop tuft  :sway wind)  (prop flower :sway wind)  (prop frond :sway wind)                  ; live
(prop canopy :breathe)                                                                     ; live
(biome coast    :ground sand   :props (palm tuft) :edge surf)                              ; live
(surf :follows waterline :lip lapping :bands roll-in)                                      ; live. built along the real coastline, not a circle
(shore :radius-at angle)                                                                   ; live. terrain.ts shoreRadius: the one waterline the surf and the map share
(biome landing  :ground plaza  :props (signpost) :flat t)                                  ; live. where you drop in
(biome crater   :ground regolith :props (rock-glow vent) :gravity low)                     ; idea. a real Mars crater with floaty jumps
(biome reef     :ground water  :props (coral buoy) :walk shallow)                          ; idea. wade out to a project on a sandbar
```

## 4 · Places

A place = a landmark + a card + a ring + a label + a **notice** + a **beat**. Content comes only from `src/content`.

```lisp
(notice :attention 0..1 :up fast :down slow)            ; live. eases up while you're near or its card is open
(beat   :t 0..1 :envelope hump :max 1.2s :then card     ; live. plays on arrival; a tap skips straight to the card
        :skip (tap ground place label open-button)
        :cancel (walk-away keys))
(hump   :rise quick :settle slow)                       ; live. the one envelope every beat shares (beats.ts)
```

```lisp
(place pole       :card about    :rest (flutter note)
                  :notice (lift note toward-you) :beat (peel note up) (flutter big))   ; live
(place printer    :card resume   :rest (peek sheet) (blink led)
                  :notice (blink fast) (shuttle head)
                  :beat (feed sheet up-like-toast) (pop) (tip toward-you) :hold while-near) ; live
(place mailbox    :card contact  :notice (flag-up)
                  :beat (drop lid) (letter out hop spin back))                                   ; live
(place house      :card project  :notice (swing door) (glow windows room-light)
                  :beat (fling door) (squash house))                                    ; live
(place tree       :card project  :notice (sway more) :beat (shake crown) (drop leaves 7))  ; live. fruit in the project's accent
(place cactus     :card project  :rest (bud) :notice (open bloom) :beat (pop twirl))    ; live
(place windmill   :card project  :notice (wind-up rotor) :beat (burst rotor))           ; live. a desert wind pump, eased speed
(place lighthouse :card project  :notice (brighten beam) :beat (flash lamp))            ; live
(place arcade     :card cabinets :rest (sign dim) :notice (light sign) (door ajar)
                  :beat (slide door wide) :hold while-open)                             ; live. a games cabinet as big as a house (spec 21)
```

The website is the same map in cut paper (spec 31, `components/site/paper/`), so a new landmark needs its paper cutout too: `cutouts.tsx`, and a type error says so.

```lisp
(paper  :sheets (sea sand grass mesa) :stands-up landmark :edge card-white :shadow flat)    ; live. CSS perspective, server-drawn SVG, no 3D engine
(turn   :once t :edge-on halfway)                                                           ; live. a flat piece when pointed at or pressed
(lean   :max 5deg :with mouse)                                                              ; live. the paper stage only
```

```lisp
(code-lens windmill :off nothing-changes :on (dotted-edge) :tap (climb code) (panel lines one-short-line) ; live. spec 40, components/world/lens/
           :numbers (change the real thing) :close (view explorer numbers as-they-were))
```

A piece's `name` in its part file is what ties it to its lines (`src/content/lens.ts`).

Where each place stands, and which landmark it has, is written by hand in `src/content/map.ts`. A new place goes in `LATER_PLACES`: it clears its own circle and trail, and moves nothing else. The lighthouse stands ready for the next project.

```lisp
(island :parts src/content/parts.ts :one-file-each parts/ :proof first-commit)              ; live. spec 26 part A
(toy-kit (fuse pieces) -> one-draw-call)                                                    ; live. parts/toy-kit.ts, for any building of many shapes
(toy beach-ball :kick t :bounce-on (3 5) :floats t :comes-back t)                           ; live. ball.ts, parts/beach-ball.tsx
(toys :list src/content/toys.ts :one-file-each toys/ :loads (after landing, within 30) :clear circle :walk-round footprint) ; live. scatter.ts and blockers.ts read the list
(toy butterfly :comes (still 10 s) :from nearest-flower :colour its-flower :lands helmet :leaves (first step)) ; live. butterfly.ts
(toy soft-serve :rope (buckles by itself) :lever (hold slide raise) :lens leans-in :cone (stands 120 s) melts)  ; live. soft-serve.ts
(stall :counter t :awning (pink sea sun violet) :fuse with-your-machine)                    ; live. toys/stall.ts, for every stall to come
(cabinet :frame (sign bulbs close sound?) :game shadow-root :loads when-opened)             ; live. src/arcade/
```

## 5 · The explorer

```lisp
(explorer :suit white :visor dark :backpack t :faceless t
  :arrive (drop :from 16 :squash t :dust-ring t)                       ; live
  :walk   (bob swing-hands step-feet lean dust-puffs)                  ; live. puffs go red on the mesa
  :speed  (ease-in ease-out coast)                                     ; live. approachSpeed/arrivalSpeed in walk.ts
  :start  (stretch)  :stop (squash)                                    ; live
  :idle   (breathe look-around hop)                                    ; live. after 3 s still
  :jump   ((space button-on-phones) :up 1.4 :stretch t :squash t :dust t) ; live. jump.ts
  :swim   (wade float stroke rings drops :arms front-crawl :current 4-to-9-off-the-shore)       ; live. water.ts. no wall
  :arrive-at-place (face wave :with beat)                             ; live. the wave starts with the beat, not the card
  :run    ((stick-edge shift) quick-steps lean)                        ; live. 1.35 times a walk
  :next   (footprints))                                                ; spec 07
```

## 6 · Camera

```lisp
(camera follow :attached no-spring :back 15% :horizon in-shot :portrait higher)  ; live. locked to the explorer, never trails
(camera establish :wide-to-close 2.6s)                                      ; live. plays once, during the drop
(camera look :drag (finger anywhere-off-the-stick) (mouse held) :pitch 6..65 :then-up 8) ; live
(camera base :on the-explorers-ground :not-with jumps)                      ; live
(camera zoom :pinch :wheel :range 0.6..3)                                   ; live
(camera lift :over tall-things :when at-the-lens)                           ; live
(camera frame-place :only when-asked-or-card-open)                          ; live
(label :declutter nearest-wins)                                             ; live
(camera keep-clear :fade-tall-props)                                        ; spec 07
```

## 7 · Ease (the rules that keep it simple)

```lisp
(ease always-visible (places-rail website-mode-button))      ; live
(ease thumbstick :rest bottom-right :low t :fixed t :flip left :up away-from-camera :edge run)  ; live. phones only, spec 17
(prompt open :beside thumbstick :on phones)  ; live. the Open button sits across from the stick
(ease one-tap (walk :around things :always-arrives t) (open-place) (leave-to-website))         ; live. route.ts
(arrive :from "/" :before-paint t :screen (bob cloud) (lines funny honest) (bar real-steps)
        :exits (website resume github email) :slow 6s -> (grow website))   ; live. spec 11
(ease welcome :first-visit once :says (controls way-out) :points loop-arrow -> website-mode-button :by paper-explorer :closes one-press)  ; live. spec 39
(ease hint :returning t :until first-move "Move with the stick. Drag to look around. Tap a place to open it.")  ; live. desktop has its own line
(ease fallback :reduced-motion :no-webgl :slow-device -> still-world)  ; live
(map :corner top-right :north-up t :coast real :ground biome-blend    ; live. spec 18
     :pins accent :you arrow-heading :tap -> big-map)
(map big :tap-pin walk-and-open :tap-ground walk :list buttons)       ; live
```

## 8 · Sound (all synthesized, off until one tap)

```lisp
(sound footstep :surface (grass sand rock water))        ; live. spec 09
(sound ambience (waves birds wind))                      ; live
(sound ui (pop open close)) (sound printer (whirr))      ; live
(music slow-boat :parts (guitar bass hand-drums steel-pan) :follows (place hour) :ducks for-games)   ; live. spec 33
(voice islander :blips t :words never)                   ; built. a few notes each, in their own register
```

## 9 · Sundial Island

The home island as it grows (specs 41 to 47). Where each piece stands is in MASTER.

```lisp
(land big :height one-for-each-spot :home (unchanged within 20) :parts (meadow woods hills canyon cove islet)) ; built. land.ts
(needle :walkway (turns 2.75) :top ring :each-turn inside-the-one-below)              ; built. the climb
(needle :shadow tells-the-real-hour :stones 12 :lamp night)                          ; spec
(glider :open jump-in-the-air :steer stick :fold jump-again :gold all-sparks)        ; built
(spring-pad :count 8) (stream :carries downhill) (spark :count 24 :kept on-device)    ; built
(footing :wall slide-along :ledge fall-from-there :hurts never)                       ; built
(tree :between lens-and-explorer -> fine-sieve)                                       ; built. see-through.ts
(islander :wants one-thing :notices what-you-did :says (two short lines) :repeats never)   ; built. talk.ts
(islander pim :is hermit-crab :in teacup :wants shade)                                ; built
(islander mags :is pelican :wants (never admit not-flying))                           ; built
(islander otto :is snail :climbs one-stair-a-day :wants (nobody mentions stairs))     ; built
(boat :paper t :deck folds-out :sail cut-by-hand :plane folds-into -> home)           ; built. spec 46
(chart :rises-from sea :sheet paper :ribbon to-where-you-go)                          ; built
(way edges :arrows one-for-each-place :button hides-them) (way compass :glass t :aboard) ; spec
```

Rule: an islander is "they", and never explains a joke.

## 10 · Ideas

They live in [`../BACKLOG.md`](../BACKLOG.md). A form with the tag `idea` above may be used by a spec, and then becomes `spec`.

## 11 · Graveyard

Cut things, one line each, so nobody brings them back by accident.

- **Baseball ballpark ("Night Game").** Session 1's concept; Cameron rejected it: no baseball and nothing personal in the world.
- **Pitch physics and the lineup card.** Went with the ballpark.
- **Text on the signpost arms.** Too small to read at any camera distance; the arms now point at each biome in its own colour instead.
- **Map camera.** The steep three-quarter view looked down at the island like a map and hid the sky. Replaced by a low third-person camera.
- **Eleven small cloud clusters.** Read as noise; replaced by eight big flat-bottomed ones.
- **Flat-shaded mesa cylinders.** Looked like stock primitives; replaced by smooth strata columns.
- **The printer's looping paper.** The sheet slid in and out forever on a sine, which read as a jam. Now it rests with a peek and prints only for you.
- **The telescope on the mesa.** Waited three sessions for a reason to exist; the minimap now does the "see everything" job.
- **The always-spinning cactus flower.** Spun at full size all the time; now it's a closed bud that opens when you come near.
- **The floating stick.** It fought the camera for the same touch. The stick now has a fixed home, and every other touch moves the camera.
- **The chasing camera.** It trailed the explorer by 2 to 3 units and slid on after every stop.

---

## Changelog

- **Dec 28, 2026 · the code lens.** Added: `(code-lens windmill)`. No new kind of shader: a plain material, a canvas of text and two clipping planes.

- **Dec 24, 2026 · the clock.** Added: `(day :turn)` with four looks and everything between them (sky, sun, moon, stars, sea, clouds, light), the clock in the square and its twin in the corner (one drawing, `clock-face.ts`), and lamps that come on after dark: the windows, the arcade's sign and the lighthouse.

- **Dec 22, 2026 · session 5.** Added: `arrive` (spec 11), `map` (corner and big), `shore :radius-at`; the explorer's drop now waits for the arrival screen to clear; ideas `(place arcade)` and `(dock :boat)` from Cameron's live review. Polished: `surf` now finds the shore with the shared `shoreRadius` instead of its own copy. Cut: the telescope idea (see Graveyard).

- **Dec 22, 2026 · session 4.** Added: `notice`, `beat`, `hump`, and a notice + beat for every place (spec 08); `(ease thumbstick)` and the explorer's `:run` (spec 17). Ideas: `(trail :next-unvisited)`, `(beat :sound)`. Polished: the printer (prints like toast, holds the sheet while you're there), the explorer's wave (starts with the beat), the camera lean-in (during the beat too). Cut: the printer's looping paper, the always-spinning cactus flower (see Graveyard).
- **Dec 22, 2026 · session 3.** Added: `wind`, `shade :blob`, `finish`, `grade`, `surf`, the explorer's speed, start, stop, idle and arrival forms, camera `frame-place` and `zoom`. Polished: palette, light (rim, sun front-right), sky, mesas, camera. Cut: the map camera, small clouds, flat mesas (see Graveyard).
- **Dec 22, 2026 · session 2.** Language founded. Added the primitives, palette, three biomes plus the landing, eight places, the explorer and camera forms. Polished: path stones shrunk and a round landing plaza added so trails start from one place. Cut: signpost text (see Graveyard).
