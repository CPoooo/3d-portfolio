# WORLD.md · the world's growing language

> "I also want a dedicated markdown file that is specifically like Lisp in charge of making the language bigger every day. Make itself more creative every day. The specs for the 3-D world should get more creative and more polished every day, but also removing what's not necessary." (Cameron, Dec 22, 2026)

This file is the world's design language. Like Lisp, it starts with a few small primitives and grows by naming new forms built from old ones. Specs and code are written in these words, so a later session can say `(place house :breathe :door-swing)` and everyone knows what that means.

**The ritual (every session, no exceptions):**

1. **Add** at least one new form, or sharpen one so it does more.
2. **Polish** one existing form: better motion, material, sound or feel, and say what changed.
3. **Cut** one thing that isn't earning its place. Move it to the Graveyard with one line on why.

Then keep `MASTER.md` and the sub-specs in step. Status tags: `live` (shipped and on screen), `spec` (written, not built), `idea` (worth trying).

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
(biome landing  :ground plaza  :props (signpost) :flat t)                                  ; live. where you drop in
(biome crater   :ground regolith :props (rock-glow vent) :gravity low)                     ; idea. a real Mars crater with floaty jumps
(biome reef     :ground water  :props (coral buoy) :walk shallow)                          ; idea. wade out to a project on a sandbar
```

## 4 · Places

A place = a landmark + a card + a ring + a label. Content comes only from `src/content`.

```lisp
(place pole       :card about    :motion (flutter note))              ; live
(place printer    :card resume   :motion (blink led) (feed paper))    ; live. spec 08: prints a sheet on arrival
(place mailbox    :card contact  :motion (flag-up when-near))         ; live
(place house      :card project  :motion (glow windows))              ; live. spec 08: door swings open
(place tree       :card project  :motion (breathe crown))             ; live. fruit in the project's accent
(place cactus     :card project  :motion (spin bloom))                ; live
(place windmill   :card project  :motion (spin rotor))                ; live. a desert wind pump
(place lighthouse :card project  :motion (sweep beam))                ; live
```

Landmarks are handed to projects in order: house, cactus, tree, windmill, lighthouse. A sixth project starts the cycle again.

## 5 · The explorer

```lisp
(explorer :suit white :visor dark :backpack t :faceless t
  :arrive (drop :from 16 :squash t :dust-ring t)                       ; live
  :walk   (bob swing-hands step-feet lean dust-puffs)                  ; live. puffs go red on the mesa
  :speed  (ease-in ease-out coast)                                     ; live. approachSpeed/arrivalSpeed in walk.ts
  :start  (stretch)  :stop (squash)                                    ; live
  :idle   (breathe look-around hop)                                    ; live. after 3 s still
  :arrive-at-place (face wave)                                         ; live
  :next   (footprints))                                                ; spec 07
```

## 6 · Camera

```lisp
(camera follow :view low-third-person :horizon in-shot :portrait higher)   ; live. a game, not a map
(camera establish :wide-to-close 2.6s)                                      ; live. plays during the drop
(camera lean-in :when card-open :amount 0.8)                                ; live
(camera frame-place :ease-toward approaching-landmark :max half-way)       ; live. frameAim in walk.ts
(camera zoom :pinch :wheel :range 0.7..1.45)                                ; live
(camera keep-clear :fade-tall-props)                                        ; spec 07
```

## 7 · Ease (the rules that keep it simple)

```lisp
(ease always-visible (places-rail website-mode-button))      ; live
(ease one-tap (walk) (open-place) (leave-to-website))         ; live
(ease hint :until first-move "Tap to walk. Tap a place to open it.")  ; live
(ease fallback :reduced-motion :no-webgl :slow-device -> still-world)  ; live
```

## 8 · Sound (all synthesized, muted by default)

```lisp
(sound footstep :surface (grass sand rock))   ; spec 09
(sound ambience (waves birds wind))           ; spec 09
(sound ui (pop open close))                   ; spec 09
(sound printer (whirr))                       ; spec 09
```

## 9 · Ideas waiting their turn

- `(place telescope :card ...)` at the top of a mesa, looking at the far islands. Needs a real reason to exist first.
- Day cycle tied to the visitor's local time (morning light at 8 a.m., golden hour at 6 p.m.).
- Weather: a soft rain shower that drifts across the island now and then.
- A hidden arcade cabinet that runs the real Tic-Tac-Toe minimax (spec 14).
- `(wind :gust visible)`: once in a while a gust you can *see* crosses the meadow, a bright ripple travelling through the grass ahead of a few blown petals. The wind clock already exists; the gust just needs a moving front.
- `(sky :weather-by-hour)`: the sun disc and palette shift with the visitor's own clock, so a 6 p.m. visit is golden hour.

## 10 · Graveyard

Cut things, one line each, so nobody brings them back by accident.

- **Baseball ballpark ("Night Game").** Session 1's concept; Cameron rejected it: no baseball and nothing personal in the world.
- **Pitch physics and the lineup card.** Went with the ballpark.
- **Text on the signpost arms.** Too small to read at any camera distance; the arms now point at each biome in its own colour instead.
- **Map camera.** The steep three-quarter view looked down at the island like a map and hid the sky. Replaced by a low third-person camera.
- **Eleven small cloud clusters.** Read as noise; replaced by eight big flat-bottomed ones.
- **Flat-shaded mesa cylinders.** Looked like stock primitives; replaced by smooth strata columns.

---

## Changelog

- **Dec 22, 2026 · session 3.** Added: `wind`, `shade :blob`, `finish`, `grade`, `surf`, the explorer's speed, start, stop, idle and arrival forms, camera `frame-place` and `zoom`. Polished: palette, light (rim, sun front-right), sky, mesas, camera. Cut: the map camera, small clouds, flat mesas (see Graveyard).
- **Dec 22, 2026 · session 2.** Language founded. Added the primitives, palette, three biomes plus the landing, eight places, the explorer and camera forms. Polished: path stones shrunk and a round landing plaza added so trails start from one place. Cut: signpost text (see Graveyard).
