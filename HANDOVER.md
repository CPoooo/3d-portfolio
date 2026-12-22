# Handover: the arcade's frame, with tic-tac-toe in it

Spec 21, parts A and B, without the building. For the session that takes row 4a. Delete this file before merging.

## What works

| File | What it does |
| --- | --- |
| `src/arcade/contract.ts` | the types a game and the site agree on |
| `src/arcade/registry.ts` | the cabinets: tic-tac-toe in the frame, Undead Horizon as a link to its own tab |
| `src/arcade/run-game.ts` | loads a game and keeps pause, sound and closing right even while it is still downloading |
| `src/arcade/game-frame.tsx` | `GameFrame` runs a cabinet. `ArcadeFrame` is the empty cabinet (sign, lights, close button, one box), for anything that isn't a contract game, like the Todo API's panel |
| `src/arcade/games/tic-tac-toe/` | the built game, its types, and where it came from |
| `src/arcade/update-game.mjs` | takes a newer build in one command |
| `src/content/arcade.ts` | every word the arcade says |
| `tests/unit/arcade.test.ts` | registry, hash, size, and `runGame` |
| `tests/arcade/` | the frame in a real browser, on a test page that never ships |

**Take a newer tic-tac-toe:** `node src/arcade/update-game.mjs tic-tac-toe`. It builds the newest commit on the game's main, checks the size, copies the file, and records the commit and hash. Add a full commit hash to take that one instead. Run it once before you merge, in case the game was fixed since.

**Run the browser tests:** `npx playwright test -c tests/arcade/playwright.config.ts --project=android --project=desktop` (it builds and serves the test page itself).

## Lines to add when you connect it

1. **`src/components/play/place-card.tsx`**, for the arcade's card. The test page does exactly this, so these lines are proven:

   ```tsx
   const GameFrame = dynamic(() => import("@/arcade/game-frame").then((m) => m.GameFrame), { ssr: false })

   const [playing, setPlaying] = useState<ModuleCabinet | null>(null)
   const [everPlayed, setEverPlayed] = useState(false)
   const [sound, setSound] = useState(false)

   // List `cabinets`: a `module` one is a button that sets both, a `page` one is a link with target="_blank".
   {everPlayed && <GameFrame cabinet={playing} sound={sound} onSound={setSound} onClose={() => setPlaying(null)} />}
   ```

   - **Render `GameFrame` inside the card's `Popup`.** Beside it, a tap in the game counts as a tap outside the card and closes it. Inside, Escape closes the game first and the card second.
   - **Keep it `dynamic`.** `/play` has about 1 KB left under its script limit. This way neither the frame nor the game is in the first download.
2. **The world stops drawing behind a game:** call `worldStore.setMapOpen(true)` when a cabinet opens and `false` when it closes. `mapOpen` now means "something covers the world", so rename it. The explorer's keys already ignore everything while a card is open.
3. **`eslint.config.mjs`**, in `globalIgnores`: `"src/arcade/games/**/arcade.js",`. Without it lint passes with 81 warnings about built code.
4. **`package.json`** scripts, if you want the short form: `"game": "node src/arcade/update-game.mjs"`.
5. **The "Play it" button** on the Tic-Tac-Toe project opens `cabinets.find((c) => c.id === "tic-tac-toe")` the same way.
6. **`tests/arcade/`:** move the cases in `frame.spec.ts` to `tests/e2e/arcade.spec.ts`, change `openArcade` to walk to the building, then delete the folder. GitHub doesn't run them where they are now.
7. **Row 9 (sound):** replace the `sound` state with the island's own, and keep passing it in.
8. **RULES:** add a row for the frame: closing returns you to where you were, and nothing of a game downloads before its cabinet opens.

## Proven here

Chromium, as an Android phone and as a desktop, 16 tests on each:

- a whole game by touch, by mouse, and by keyboard alone, with focus back on the button you came from
- squares and results have names a screen reader can read, and the result is in a live region
- opening and closing five times leaves no worker, no frame and nothing in the console
- the game's file downloads only when its cabinet opens, and everything that opening fetches is under 40 KB (the game is 26.6 KB)
- with that file blocked, "This cabinet is out of order" shows, and the cabinet works again once the file is back
- a hidden tab stops the game, no audio exists before the sound button, saved settings stay under the game's own prefix
- fits 320 x 568, 390 x 844, 844 x 390, 768 x 1024 and 1440 x 900

The build gives the same hash as the one pinned in the spec. I looked at all four opponents in the frame at phone and desktop size, before a game, after beating you, and after failing to. Their faces all draw. Sleeping was checked for Spike only.

## Not checked

- **Safari.** Its engine can't be installed here. Your push runs it.
- **A real phone:** the notch and home bar, and the sound with the ring switch.
- **A listening pass with a real screen reader.** Only names, roles and focus were tested.
- **The world pausing and one canvas after five opens.** There is no world on the test page.
- **A second pair of eyes.** No separate reviewer read this diff. Do that step of `docs/roles/build.md` before merging.

## Worth knowing

- The game's repo now publishes the game on its own live page. When `projects.ts` gets that address as the project's `live` link, the "out of order" sign points there by itself. Until then it goes to the project's page.
- One of Biscuit's lines in the game says "résumé" with accents. The site writes it without. It is one word in `web/src/opponents.ts` in the game's repo, then the update command above.
- The game keeps its own blue. The site's lighter blues are too pale behind white text.
- Pressing Tab on the last control returns to the first on the next drawn frame. A test that presses Tab faster than that sees focus slip out for a moment. People can't.
