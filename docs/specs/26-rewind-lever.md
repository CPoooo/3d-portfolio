# 26 · The rewind lever

## Outcome

A big lever stands by the plaza. Pull it, and the island folds itself up through its real commits: the newest things go first, then the trees, the places, and the ground, until you're standing on the bare plaza in an empty sea. Drag forward and it builds itself back. At each stop you see the date, the real commit message, who wrote it, what Cameron decided, and a photo of what the site looked like that day, the rejected ballpark included.

It's the signature of Version 1 (D23) because it shows the one thing a finished site can't: that a person directed this, changed his mind, and threw things away.

## What the history really allows

The planning session checked the real history before designing this. Two facts shape everything:

1. **Old versions still run.** Five commits from October 10 to December 22 were checked out, built and photographed here, each in under a minute. That includes the first site (`038c4a9`), the ballpark (`e56953b`) and the first island (`3633d2f`).
2. **Most of the island arrived in one commit.** `3633d2f` added the ground, sea, sky, scenery, explorer and all eight places together: 22 files. The art pass, character feel, moments, joystick, minimap and arrival screen each came later in their own. So "every tree has its own commit" would be false, and the lever must not suggest it.

| Way to do it | True to history | On a phone | Cost | Verdict |
| --- | --- | --- | --- | --- |
| Load each old version for real, in a frame | completely | a second 3D world on top of the first, and old packages with known holes | keep every old build online | no |
| Ship the old scene code beside the new | completely | several copies of the world | old code that must keep compiling forever | no |
| Photos of each old version only | completely | tiny | a script | true, but it's a slideshow |
| Fold today's island up in the order its parts were made | true about order, not about how it looked | free, the parts are already there | name each part and its commit | alive, but only half the truth |
| **The last two together** | **both, and it says which is which** | **about 30 KB a stop, loaded when seen** | **the two above** | **this one** |

The caption under every photo keeps it honest: "The island shows today's parts, put back in the order they were made. The photo is how it looked that day, taken by building that commit again."

## Part A · The island in named parts

**Outcome:** the same picture, from data. Do this before the arcade, because every new building then becomes one new file.

- Split `landmarks.tsx` (742 lines) and `scenery.tsx` (698 lines) into one file per part in `src/components/world/parts/`. This also closes finding 6 of the engineering review.
- One plain list says what the island is made of. It has no React and no three.js in it, so a script and `src/lib` can read it. The scene maps each id to its component separately.

```ts
// src/content/parts.ts
export type Part = {
  id: PartId                       // the name of its file in parts/: "ground" | "sea" | "surf" | "clouds" | "trees" | "house" | …
  /** What proves when it arrived: the first commit in which this text appears in this file. The script finds the commit. */
  proof: { path: string; text: string }
  /** Order inside one commit, for the folding only. Not history, and the page never says it is. */
  layer: number
}
```

- Nobody types a commit hash for a part. A commit can't contain its own hash, and a rebase changes hashes, so `scripts/history.mjs` looks the commit up from the proof (`git log -S`). The proof's `path` is the file as it was **then**, such as the old `scenery.tsx`, not the new one in `parts/`.
- **Pin the map.** Adding or removing one project today re-spreads its whole biome (`layout()` in `world.ts`). And all the scenery shares one row of random numbers with the paths, so one new place moves nearly every tree: in a test, only 5 of 82 solid props stayed put. So:
  - Each place's position and landmark is written by hand in `src/content/map.ts`. The first seven places are the ones the scenery was planted around, so that list never changes, and the scenery is always worked out from it. A later place goes in a second list.
  - The scenery is not saved as data. Working it out from the first places gives the same island to the last digit, costs a phone a few hundredths of a second, and downloads nothing. The saved list was the first idea; it would add about 900 items to every visit.
  - A new place gets a position by hand and clears only the scenery in its own circle and on its own trail. Test that nothing else moves.
- **Shadows and path stones** are each one shared draw for everything. Each instance that belongs to a place names it as its owner, so a place that goes takes its trail and shadow with it. Don't split them into more draws.

## Part B · The history, from git

**Outcome:** a file of facts nobody typed.

```ts
// src/content/history.ts, written by hand: which commits are stops, and the words around them
export type StopNote = { commit: string; title: string; decision?: "D6" | "D10" | …; photo: boolean }

// src/content/history.generated.json, written by scripts/history.mjs from git. Never edited
type History = {
  newestStop: string; commitsUpToNewestStop: number
  stops: { commit: string; date: string; author: string; subject: string; added: number; removed: number; parts: PartId[] }[]
}
```

`subject` is the commit's first line only. Everything is counted up to the newest stop, so later commits don't change the file.

- `scripts/history.mjs` reads git for each stop and writes the facts. A unit test runs it again and compares. The checkout in `check.yml` needs `fetch-depth: 0` for that.
- The same test finds each part's commit from its proof. A part newer than the newest stop is allowed to have none yet.
- **Hashes go in last.** Rebase, push the work, and then run the script and push its result as its own small commit.
- `scripts/photos.mjs` checks out each stop into a temporary folder, builds it, opens it at 1280 × 800, waits for it to settle, and saves an AVIF of 40 KB or less to `public/history/`. Look at each one before keeping it.
- **First stops:** `038c4a9` first site · `e56953b` the ballpark · `3633d2f` the island · `35d286e` art pass · `2913653` character and camera · `cd40c48` places react · `202ae1c` joystick · `129f66b` minimap · `7f41c6e` landing in the world. Then today's pieces as they land: the camera, the arcade, the lever itself.
- It is a selection, so the page says so, in the form "12 of 45 commits", counted from git.
- Leave out commits whose message or photo shows something personal: `985c5be`, `406023a` and `e1525b8`.
- **Decisions are told, not quoted.** "Cameron turned the ballpark down and asked for a world with simple places." The only words of his at the lever are the three lines in "His words" below.

**From now on, commit messages are read by visitors.** One part, one commit, one plain sentence that says what appeared and why.

## Part C · The lever

**Outcome:** the thing people show each other.

- **Presence, first.** Each part is wrapped in a group whose height scale follows `presence`, from 0 to 1. At 1 it costs nothing. At 0 it isn't drawn and can't be bumped into or tapped. Stones and shadows follow their owner's. `presence` lives in the world's store, moves in the frame loop, and never causes a React render. (Moved here from part A: before the lever, nothing would use it and no check could prove it.)

- **The place:** a lever about as tall as the explorer, at `[0, -6.5]`, straight ahead of where visitors land. It is a real place of kind `lever`, in the list and on the map, with its own part. It opens its own panel, not the shared card. `world.test.ts` lists every place and only allows website links to `/#` and `/projects/`. Add the lever and `/history` there in a commit that names D23. Walk up and it hums forward a little. Its label says "Rewind". Tapping it plays the beat, and then rewind mode starts.
- **Rewind mode:** the camera rises to see the whole island. The rail gives way to a slider with one notch per stop, previous and next buttons, and a card with the facts. The website button stays where it is. Walking, the joystick and the map rest until you leave.
- **Going back:** parts fold down into the ground, highest layer first, about 60 ms apart, 1.5 s at most for one stop. The explorer, the plaza and the lever always stay, so there's somewhere to stand.
- **The big stop:** at `3633d2f` everything left folds in one long wave, and the card says so: "All of this arrived in one commit." Before it the sea is empty, and the ballpark and the first site are photos on a board by the lever.
- **Leaving:** a "Back to today" button, Escape, or the last notch. The island rebuilds in one sweep of 2 s at most, and everything works as before.
- **The rules are pure**, in `src/lib/history.ts`: `partsAt(stop)`, `presenceTarget(part, stop)`, `foldDelay(part, stop)`, `stopFromSlider(x)`. The scene only follows them.
- **Without 3D:** `/history` is a plain server-rendered page with the same stops, photos and facts, linked from the website's footer and the lever's panel. It wears the paper look from spec 31. It uses the same data, so it can't disagree.

Experiment first, one sixth of the session: fold and unfold every part at once at phone size, and count draw calls and dropped frames with the probe. If folding instanced trees by scaling their group looks wrong on slopes, sink them instead. If one stop costs over 8 ms of script on this machine, stagger them more.

## Must stay true

- With the lever never pulled, draw calls and script size grow only by the lever's own parts.
- Leaving rewind mode puts back the exact position, camera, near place and open buttons.
- Nothing on a stop is typed by hand except the title and the paraphrased decision.

Look changes, part A: none. Part B: none. Part C: landing spot, and the lever's own view.

## Checks

- [ ] A: `npm run look` shows no change. Every part has a proof, and a test finds its commit in git. No file in `parts/` is over 200 lines.
- [ ] A: adding a pretend place, or removing a project, moves no other place, and no scenery outside its own circle and trail.
- [ ] B: running the script twice gives the same file. Changing one letter of a message in it fails the test. Every photo is 40 KB or less.
- [ ] C: unit tests for the four rules, including the first and last stop.
- [ ] C: with the probe, go to the first stop and count what is drawn: sea, sky, plaza, explorer, lever. Come back, and `read()` gives the same answer as before.
- [ ] C: the whole thing works by touch, mouse and keyboard, and a screen reader hears each stop's date and title.
- [ ] C: the three lines appear in their places, word for word, and `/history` shows the same three. A unit test holds the exact text.
- [ ] C: Escape, "Back to today" and the website button work at every stop, also in the middle of folding.
- [ ] `/history` shows every stop with JavaScript off, and isn't wider than a 390 px screen.
- [ ] A fresh subagent picks three stops and confirms by git that every fact on them is right.

## His words (D31)

Exactly these, letter for letter, from `src/content/history.ts`. No other quotes of his go on the site.

| Where | Words |
| --- | --- |
| The bare ground, when everything has folded away | "Minecraft survival island, day 1" |
| The island rebuilt, when you come back to today | "Kinda cool, isn't it?" |
| Beside the link to the specs, on the lever's panel and on `/history` | "It's not vibe coding if it's cool enough." |

The link goes to `docs/specs/MASTER.md` in the public repo. The first line is only words: nothing on the island may look like that game (D11).

## Out of scope

Rewinding other repos, showing code differences, and replaying how old versions moved.
