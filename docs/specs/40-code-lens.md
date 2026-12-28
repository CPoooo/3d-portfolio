# 40 · The code lens

Cameron, Dec 24, 2026 (D40): touch something on the island and it turns into the code that draws it, with a good reason why it is written that way. "Don't make it annoying and get the way". After trying a test page on his phone: "I would like to see more of the windmill when doing so on the phone while flipping through parts. Not much explanation at all really please".

## What a visitor sees

1. A small `</>` button beside the map. Until it is pressed, nothing on the island is different.
2. Pressed: a dotted edge round the windmill, and "See the windmill's code", which goes there from anywhere.
3. A tap on the windmill opens the part under the finger. The code climbs the tower, the camera comes over, and a panel shows that part's real lines, one short sentence, and a slider for each number in them.
4. Flipping through the parts lights each one up. On an upright phone the whole windmill stays in view above the panel. On a wide screen, or a phone held sideways, the camera moves in, with the panel beside it.
5. The cross, Escape, or a tap anywhere else puts back the view and the numbers. The explorer hasn't moved, unless the visitor pressed "Walk near", and then it stops where it is.

## How it works

- `src/content/lens.ts` has the words, which stretches of the file each part shows, and which numbers can change.
- `parts/windmill.tsx?raw` is that file's own text (`next.config.ts`). `src/lib/code-lens.ts` cuts the lines out of it, and a unit test stops the build when one is gone.
- Each piece's `name` in the part file is its part in `lens.ts`. That is how a tap finds its lines.
- `components/world/lens/` is the scene's half: a coat over each piece with its code printed on, and two clipping planes that trade the piece for its coat as they climb. Its frame runs after the camera rig's, so the rig knows nothing of it.
- `useTuned` gives the windmill a visitor's numbers while the lens is open.
- Visitors with reduced motion have no 3D, so none of this.

To add another place: name its pieces, give its numbers to `useTuned`, and turn the windmill's list in `lens.ts` into one list per place.

## Checks

- [x] Off, it downloads nothing and changes nothing.
- [x] Every line shown is a line of the file, and holds the name of the piece it is shown for.
- [x] The whole windmill is in view for every part at 390 × 844 and 320 × 568.
- [x] Closing gives back the camera to six decimals, the explorer's spot, and all eight blades.
- [x] Works by touch, mouse and keyboard. After a click, the walking keys work at once. A keyboard lands in the panel, and back on the button.
- [x] The tap that closes it does nothing else, even on a place with ground behind it.
- [ ] Smooth on Cameron's iPhone.

Tests: `tests/unit/code-lens.test.ts`, `tests/e2e/code-lens.spec.ts`.

Look changes: `buttons` has the new button. `code` is new. No other view changes.
